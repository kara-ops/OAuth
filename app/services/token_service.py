from app.database.redis import get_redis
import json
from pathlib import Path
import asyncio
import uuid
from uuid import uuid4
from weakref import WeakKeyDictionary


# forgot password, for user_id    
async def forgot_pass_key(token:str,user_id:int,code:str):
    redis = get_redis()
    ttl = 60*8
    key = f"reset:{token}:{code}"
    await redis.setex(key,ttl,user_id)

async def get_forgot_pass_key(token:str,code:str):
    redis = get_redis()
    key = f"reset:{token}:{code}"
    return await redis.get(key)

async def del_forgot_pass_key(token:str,code:str):
    redis = get_redis()
    key = f"reset:{token}:{code}"
    await redis.delete(key)

# Concurrent refresh token race condition

REFRESH_LOCK_TTL_S = 5
REFRESH_GRACE_LOCK_TTL_S = 10
REFRESH_WAIT_TIMEOUT_S = 5

def _refresh_lock_key(jti:str)->str:
    return f"refresh:lock:{jti}"

def _refresh_grace_lock_key(jti:str)->str:
    return f"refresh:grace:{jti}"

def _refresh_channel_key(jti:str)->str:
    return f"refresh:channel:{jti}"

_SCRIPT_PATH = (Path(__file__).resolve().parent.parent / 'ratelimiter' / 'app' / 'scripts' / 'release_lock.lua').read_text(encoding="utf-8")
_RELEASE_SCRIPT: WeakKeyDictionary=WeakKeyDictionary()


 def _get_release_script(redis):
    try:
        script = _RELEASE_SCRIPT.get(redis)
        if script is None:
            script = redis.register_script(_SCRIPT_PATH)
            _RELEASE_SCRIPT[redis] = script
            return script
        return script 
    except TypeError:
        redis.register_script(_SCRIPT_PATH)

async def aquire_refresh_token_lock(jti:str, ttl=REFRESH_LOCK_TTL_S)->str|None:
    owner_id = str(uuid4())
    redis = get_redis()
    call = await redis.set(_refresh_lock_key(jti), owner_id, ex=ttl, nx=True)
    if call:
        return owner_id
    return None

async def release_refresh_lock(jti:str, owner_id:str)-> bool:
    redis = get_redis()
    script = _get_release_script(redis)
    released_lock = await script(keys=[_refresh_lock_key(jti)], args=[owner_id])
    return bool(released_lock)

async def is_refresh_lock_active(jti:str)->bool:
    redis = get_redis()
    return bool(await redis.exists(_refresh_lock_key(jti)))

async def set_refresh_grace(jti:str, access_token:str, refresh_token:str, sub:str, ttl: int=REFRESH_GRACE_LOCK_TTL_S)->None:
    redis = get_redis()
    payload = {
        "access":access_token,
        "refresh":refresh_token,
        "sub":str(sub)
    }
    await redis.setex(_refresh_grace_lock_key(jti), ttl, json.dumps(payload))

async def get_refresh_grace(jti: str)->dict|None:
    redis = get_redis()
    data = await redis.get(_refresh_grace_lock_key(jti))
    if data:
        return json.loads(data)
    return None

async def publish_refresh_event(jti:str,event:str)->None:
    redis = get_redis()
    await redis.publish(_refresh_channel_key(jti),event)

def _decode_pubsub_data(data)->str:
    if isinstance(data, bytes):
        return data.decode("utf-8")
    return str(data)



async def wait_for_refresh_event(jti:str, timeout:float=REFRESH_WAIT_TIMEOUT_S)->tuple[str, dict|None]:
    redis = get_redis()
    channel = _refresh_channel_key(jti)
    pubsub = redis.pubsub()
    await pubsub.subscribe(channel)

    loop = asyncio.get_running_loop() 
    deadline = loop.time() + timeout

    try:
        while True:
            remaining = deadline - loop.time()
            if remaining <= 0:
                break
                
            msg = await pubsub.get_message(ignore_subscribe_message=False,
                                        timeout=remaining,)
            if msg is None:
                continue

            msg_type = msg.get("type")
            if msg_type == "subscribe":

                grace = await get_refresh_grace(jti)
            
                if grace is not None:
                    return ("done",grace)

                if not await is_refresh_lock_active(jti):
                    grace = await get_refresh_grace(jti)
                    if grace is not None:
                        return ("done", grace)
                    return ("missing", None)
                continue
            
            if msg_type == "message":
                event = _decode_pubsub_data(msg.get("data"))
                if event == "done":
                    grace = await get_refresh_grace(jti)
                    if grace is not None:
                        return ("done",grace)
                    else:
                        return ("missing",None)
                if event in ("invalid","error"):
                    return (event,None)

        grace = await get_refresh_grace(jti)
        if grace is not None:
                return ("done",grace)
        return ("timeout",None)
    finally:
        try:
            await pubsub.unsubscribe(channel)
        finally:
            await pubsub.aclose()

# Caching User Profile
async def get_user(user_id:int):
    key = f"get_my_profile:{user_id}"
    redis = get_redis()
    data = await redis.get(key)
    if data:
        return data
    return None

async def cache_my_user(user_id:int,user_data:str):
    redis = get_redis()
    key = f"get_my_profile:{user_id}"
    ttl = 60*60
    await redis.setex(key,ttl,user_data.model_dump_json())


# Caching User Login session
async def get_user_session(user_id:int,session_id:int):
    redis = get_redis()
    key = f"get_my_session:{user_id}:{session_id}"
    data = await redis.get(key)
    if data:
        return json.loads(data)
    return None

async def cache_user_session(user_id:int,session_id:str,session_data:str):
    redis = get_redis()
    key = f"get_my_session:{user_id}:{session_id}"
    ttl = 60*60
    await redis.setex(key,ttl,json.dumps(session_data,default=str))

async def delete_user_session(user_id:int,session_id:str):
    redis = get_redis()
    key = f"get_my_session:{user_id}:{session_id}"
    await redis.delete(key)

# Onboarding temporary payload storage
async def set_oauth_payload_onboarding(payload,key):
    redis = get_redis()
    key = f"my_oauth_payload_onboarding:{key}"
    ttl = 60*15
    await redis.setex(key,ttl,json.dumps(payload))

async def get_oauth_payload_onboarding(key)->dict|None:
    redis = get_redis()
    key = f"my_oauth_payload_onboarding:{key}"
    data = await redis.get(key)
    if data:
        return json.loads(data)
    return None

async def get_auth_payload(hash_key:str,hash_code:str)->dict|None:
    redis = get_redis()
    key = f"my_auth_payload_onboarding:{hash_key}:{hash_code}"
    data = await redis.get(key)
    if data:
        return json.loads(data)
    return None

async def set_auth_payload(hash_key:str,hash_code:str,payload:dict)->None:
    redis = get_redis()
    key = f"my_auth_payload_onboarding:{hash_key}:{hash_code}"
    ttl = 60*15
    await redis.setex(key,ttl,json.dumps(payload))

    

# async def store_refresh_token(user_id:int, refresh_token:str)->None:
#     redis = get_redis()
#     key = f"refresh:{user_id}"
#     ttl = 60*60*24*7
#     await redis.setex(key, ttl, refresh_token)
    
# async def verify_refresh_token(user_id:int, refresh_token:str)->bool:
#     key = f"refresh:{user_id}"
#     redis = get_redis()
#     check_value = redis.get(key)
#     return await check_value==refresh_token

# async def delete_refresh_token(user_id:int)->None:
#     redis = get_redis()
#     key = f"refresh:{user_id}"
#     await redis.delete(key)

# async def blacklist_token(jti:str, ttl:int)->None:
#     redis = get_redis()
#     key = f"blacklist:{jti}"
#     await redis.setex(key, ttl, "1")

# async def is_blacklisted(jti:str)->bool:
#     redis = get_redis()
#     key = f"blacklist:{jti}"
#     return await redis.exists(key)==1

# async def rate_limiter(ip:str)->bool:
    # redis = get_redis()
    # ttl = 60
    # key = f"login attempts:{ip}"
    # attemps = await redis.incr(key)
    # if attemps == 1:
    #     await redis.expire(key, ttl)

    # if attemps >= 5:
    #     return False
    # else:
    #     return True




