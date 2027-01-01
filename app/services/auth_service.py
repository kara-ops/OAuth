from fastapi import Request,HTTPException

from app.models.user_model import User,UserAuth,UserSession
from sqlalchemy.ext.asyncio import AsyncSession as Session
from sqlalchemy import select,update
from sqlalchemy.orm import joinedload
import asyncio

from uuid import UUID
from datetime import datetime, timezone

from app.database.postgres import AsyncSessionlocal

from app.core.config import settings

from app.schemas.Oauth_schema import UserPublicResponse, UserSignUpRequest, UserAuthModel,UserSessionModel,UserBaseModel,GetSession,UserAndAuthModel

from app.utils.hashing import hash_password,verify_password
from app.utils.code_gen import gen_code,gen_url_token,get_uuid,user_agent_parse,sha_hash
from app.utils.email_service import forgot_pass_mail
from app.utils.time_calc import c_plus_d,current_time
from app.utils import code_gen

from app.services.token_service import forgot_pass_key,get_forgot_pass_key,del_forgot_pass_key,concurrent_r_token,concurrent_first_request,get_concurrent_r_token,get_user_session,cache_user_session,delete_user_session
from app.services import token_service

from app.core.security import create_access_token,create_refresh_token,decode_token,decode_refresh_token_jwt

from starlette.concurrency import run_in_threadpool

from time import perf_counter

import logging

logger = logging.getLogger(__name__)

_inflight_refreshes: dict[str, asyncio.Task[dict]] = {}

def _on_refresh_task_done(jti:str,task:asyncio.Task[dict])-> None:
    if _inflight_refreshes.get(jti) is task:
        _inflight_refreshes.pop(jti,None)
    if not task.cancelled():
        task.exception()

async def _safe_publish(jti:str, event:str)-> None:
    try:
        await token_service.publish_refresh_event(jti,event)
    except Exception:
        logger.exception("Failed publishing refresh event=%s for jti=%s", event, jti)

async def _safe_release_lock(jti:str, owner_id:str)-> None:
    try:
        token_service.release_refresh_lock(jti,owner_id)
    except Exception:
        logger.exception("Failed releasing refresh lock for jti=%s", jti)
        
async def _rotate_with_session(r_token:str, token:dict, db:Session)-> tuple(dict,bool):
    sid_uuid = UUID(str(token["sid"]))
    jti = str(token["jti"])
    now = current_time()
    new_exp = c_plus_d(7)
    new_r = create_refresh_token(token["sub"],token["sid"])
    new_r_hash = sha_hash(new_r)
    new_a = create_access_token(token["sub"],token["sid"])
    old_hash = sha_hash(r_token)

    query = db.execute(update(Usersession).where(UserSession.SESSION_ID==sid_uuid,UserSession.REFRESH_TOKEN_HASH==old_hash,UserSession.EXPIRES_AT > now,UserSession.REVOKED_AT.is_(None),).values(REFRESH_TOKEN_HASH=new_r_hash,EXPIRES_AT=new_exp,LAST_SEEN=now,).returning(UserSession.ID))

    check = query.scalar_one_or_none()

    if check is not None:
        try:
            await db.commit()
        except Exception:
            await db.rollback()
            raise
        return {"access":new_a,
                "refresh":new_r,}
                "sub": str(token["sub"])
    
    await db.rollback()

    grace = token_service.get_refresh_grace(jti)
    if grace is not None:
        return grace, False
     
    row_res = await db.execute(select(UserSession.REVOKED_AT,UserSession.EXPIRES_AT,UserSession.LAST_SEEN).where(UserSession.SESSION_ID==sid_uuid))

    res = row_res.one_or_none()

    if res is None or res.REVOKED_AT is not None:
        raise HTTPException(status_code=401,detail="Invalid or Expired Token")




    











async def get_or_create_user(db:Session, google_user:dict,ip:str,user_agent:str)->dict:
    query = await db.execute(select(User).options(joinedload(User.auth),joinedload(User.session)).where(User.EMAIL==google_user["email"]))
    email = query.unique().scalar_one_or_none()
    if email:
        fixed_db_result = (UserPublicResponse.model_validate(email))

        provider = None
        for auth in email.auth:
            if auth.PROVIDER == "google":
                provider = "google"

        if provider == "google":

            uuid_code = get_uuid()
            expire = c_plus_d(7)
            create_r = create_refresh_token(email.ID,uuid_code)
            hash_r = sha_hash(create_r)
            ua_parse = user_agent_parse(user_agent)
            create_a = create_access_token(email.ID,uuid_code)

            add_s = UserSession(
                SESSION_ID = uuid_code,
                USER_ID = email.ID,

                REFRESH_TOKEN_HASH = hash_r,

                DEVICE_TYPE = ua_parse["device_type"],
                DEVICE_NAME = ua_parse["device"],
                BROWSER = ua_parse["browser"],
                OPERATING_SYSTEM = ua_parse["os"],

                IP_ADDRESS = ip,
                USER_AGENT = user_agent,

                EXPIRES_AT = expire
            )
            try:
               db.add(add_s)
               await db.commit()
               await db.refresh(add_s)
            except:
                await db.rollback()
                raise
            return {"user":fixed_db_result,
                    "refresh":create_r,
                    "access":create_a
                    }
        else:
            create_user = UserAuth(
                USER_ID = email.ID,
                PROVIDER = "google",
                PROVIDER_ID = google_user["id"]
            )
            email.PROVIDER_AVATAR_URL = google_user["picture"]
            email.PROVIDER_USER_NAME = google_user["name"]
            
            uuid_code = get_uuid()
            expire = c_plus_d(7)
            create_r = create_refresh_token(email.ID,uuid_code)
            create_a = create_access_token(email.ID,uuid_code)
            hash_r = sha_hash(create_r)
            ua_parse = user_agent_parse(user_agent)

            add_s = UserSession(
                SESSION_ID = uuid_code,
                USER_ID = email.ID,

                REFRESH_TOKEN_HASH = hash_r,

                DEVICE_TYPE = ua_parse["device_type"],
                DEVICE_NAME = ua_parse["device"],
                BROWSER = ua_parse["browser"],
                OPERATING_SYSTEM = ua_parse["os"],

                IP_ADDRESS = ip,
                USER_AGENT = user_agent,

                EXPIRES_AT = expire
            )
            try:
               db.add(create_user)
               db.add(add_s)
               await db.commit()
               await db.refresh(create_user)
            except:
                await db.rollback()
                raise
            return {"user":fixed_db_result,
                    "refresh":create_r,
                    "access": create_a
                    }
    else:
        return None

async def create_l_user(email_id:str,password:str,db:Session)->dict:

    query = await db.execute(select(User).where(User.EMAIL==email_id))  #db search for user exist or not

    email = query.scalar_one_or_none()

    if email:
        raise HTTPException(status_code=400,detail="Email already registered")
    hash_pass = await run_in_threadpool(hash_password,password)
    auth_payload = {"email":email_id,
                    "password": hash_pass
    }

    url_secret = code_gen.gen_url_token()   
    otp_code = gen_code()
    await token_service.set_auth_payload(code_gen.sha_hash(url_secret),code_gen.sha_hash(otp_code),auth_payload)
    return {"url_secret":url_secret,
            "otp":otp_code}

async def login_l_user(ip:str,user_agent:str,email_id:str,password:str,db:Session):
    query = await db.execute(select(User).where(User.EMAIL==email_id).options(joinedload(User.auth),joinedload(User.session)))
    store = query.unique().scalar_one_or_none()
    if not store:
        logger.warning(f"User with email:{email_id}:ip:{ip}:user_agent:{user_agent} not found")
        raise HTTPException(status_code=400,detail="Wrong credentials")

    email = UserAndAuthModel.model_validate(store)

    for auth in email.auth:
        provider = None
        hashed_password = auth.HASHED_PASSWORD
        if auth.PROVIDER == "local":
            provider = "local"
            break
    if not provider:
        logger.warning(f"User with email:{email_id}:ip:{ip}:user_agent:{user_agent}:user_id:{email.ID} no Local auth")
        raise HTTPException(status_code=400,detail="Wrong credentials")
    
    if not await run_in_threadpool(verify_password,password,hashed_password):
        logger.warning(f"User with email:{email_id}:ip:{ip}:user_agent:{user_agent}:user_id:{email.ID} no matched password")
        raise HTTPException(status_code=400,detail="Wrong credentials")
    

    uuid_code = get_uuid()
    create_refresh = create_refresh_token(email.ID,uuid_code)
    refresh_hash = sha_hash(create_refresh)
    ua_parse = user_agent_parse(user_agent)
    expire = c_plus_d(7)
    
    auth_s = UserSession(
        SESSION_ID = uuid_code,
        USER_ID = email.ID,

        REFRESH_TOKEN_HASH = refresh_hash,

        DEVICE_TYPE = ua_parse["device_type"],
        DEVICE_NAME = ua_parse["device"],
        BROWSER = ua_parse["browser"],
        OPERATING_SYSTEM = ua_parse["os"],

        IP_ADDRESS = ip,
        USER_AGENT = user_agent,
        
        EXPIRES_AT = expire
        
    )
    try:
        db.add(auth_s)
        await delete_user_session(email.ID,uuid_code)
        create_access = create_access_token(email.ID,uuid_code)      
        await db.commit()
    except:
        logger.error(f"Session/login not created of user email:{email_id}:ip:{ip}:user_agent:{user_agent}:user_id:{email.ID}")
        await db.rollback()
        raise
    
    return {"user":email,
            "access":create_access,
            "refresh":create_refresh}

#change a password
async def reset_pass(user_id:int,new_password:str,current_password:str,db:Session):
    if current_password == new_password:
        raise HTTPException(status_code=400,detail="new password cannot be same as current one")

    
    query = await db.execute(select(UserAuth).where(UserAuth.USER_ID==user_id,UserAuth.PROVIDER=="local"))
    auth_check = query.scalar_one_or_none()


    if not auth_check:
        raise HTTPException(status_code=400,detail="login with email password first")
        
    store= UserAuthModel.model_validate(auth_check) 
    new_pass = await run_in_threadpool(hash_password,new_password)

    if not verify_password(current_password,auth_check.HASHED_PASSWORD):
        raise HTTPException(status_code=400,detail="incorrect current password")
    
    try:
       auth_check.HASHED_PASSWORD = new_pass

       await db.commit()
    except:
        await db.rollback()
        raise

    return {"successfully changed"}

# password forgotten service currently off
async def forgot_password(email:str,db:Session):
    query = await db.execute(select(UserAuth).join(User).where(User.EMAIL==email,UserAuth.PROVIDER=="local"))
    check = query.scalar_one_or_none()
    if not check:
        return {"If an account exists, we've sent you instructions"}
    
    code = gen_code()  #generate a unique code
    url_token = gen_url_token()  #generate token for the url

    set_code = forgot_pass_key(url_token,check.USER_ID,code)  #code is joint with

    mail = forgot_pass_mail(code,f"http://127.0.0.1:8000/auth/set_password?token={url_token}")

    return {"If an account exists, we've sent you instructions"}

async def new_password(code:str,password:str,db:Session,token:str):
    user_id = get_forgot_pass_key(token,code)
    if user_id is None:
        raise HTTPException(status_code=400,detail="Invalid or expired code")

    new_pass = hash_password(password)

    
    query = await db.execute(select(UserAuth).where(UserAuth.USER_ID==user_id,UserAuth.PROVIDER=="local"))
    check = query.scalar_one_or_none()
    try:

        check.HASHED_PASSWORD = new_pass

        await db.commit()

        redis_call = del_forgot_pass_key(token,code)
    except:
        await db.rollback()
        raise
    
    return {"Password changed successfully"}

# add password to existing google email
async def add_password(user_id:int,password:str,db:Session):

    query = await db.execute(select(UserAuth).where(UserAuth.USER_ID==user_id,UserAuth.PROVIDER=="local"))
    check = query.scalar_one_or_none()

    if check is not None:
        raise HTTPException(status_code=400,detail="This email has a password, to change password use forgot-password or reset password")
    
    hash_pass = await run_in_threadpool(hash_password,password)

    add_auth = UserAuth(
        USER_ID = user_id,
        PROVIDER = "local",
        HASHED_PASSWORD = hash_pass
    )
    try:
        db.add(add_auth)
        await db.commit()
    except:
        await db.rollback()
        raise
    return {"Password added successfully"}

async def get_session(user_id:int,session_id:str,db:Session):

    get_session = await get_user_session(user_id,session_id)
    if get_session:
        return get_session

    query = await db.execute(select(UserSession.LAST_SEEN,UserSession.DEVICE_TYPE,UserSession.DEVICE_NAME).where(UserSession.USER_ID==user_id))
    store = query.all()
    if not store:
        raise HTTPException(status_code=400,detail="No session's found")

    session = [{"last_seen": row.LAST_SEEN,
               "device_type": row.DEVICE_TYPE,
               "device_name": row.DEVICE_NAME
               } for row in store
               ]
    await cache_user_session(user_id,session_id,session)
    return session

async def oauth_onboarding(username:str,code:str,oauth_payload:dict,user_agent:str,ip:str,db:Session):
    if oauth_payload==None:
        raise HTTPException(status_code=400,detail="Session expired try again!")

    query = await db.execute(select(User).where(User.USERNAME==username,User.DESCRIMINATOR_CODE==code))
    check = query.scalar_one_or_none()

    if check:
        raise HTTPException(status_code=400,detail="Username already exists!")

    user = User(
        EMAIL = oauth_payload["email"],
        USERNAME = username,
        DESCRIMINATOR_CODE = code,
        PROVIDER_USER_NAME = oauth_payload["name"],
        PROVIDER_AVATAR_URL = oauth_payload["picture"]
    )
    db.add(user)
    await db.flush()

    create_user = UserAuth(
        USER_ID = user.ID,
        PROVIDER = "google",
        PROVIDER_ID = oauth_payload["id"]
        )
            
    uuid_code = get_uuid()
    expire = c_plus_d(7)
    create_r = create_refresh_token(user.ID,uuid_code)
    create_a = create_access_token(user.ID,uuid_code)
    hash_r = sha_hash(create_r)
    ua_parse = user_agent_parse(user_agent)

    add_s = UserSession(

        SESSION_ID = uuid_code,
        USER_ID = user.ID,

        REFRESH_TOKEN_HASH = hash_r,

        DEVICE_TYPE = ua_parse["device_type"],
        DEVICE_NAME = ua_parse["device"],
        BROWSER = ua_parse["browser"],
        OPERATING_SYSTEM = ua_parse["os"],

        IP_ADDRESS = ip,
        USER_AGENT = user_agent,

        EXPIRES_AT = expire
        )
    try:
        db.add(create_user)
        db.add(add_s)
        await db.commit()
        await db.refresh(user)
        fixed_db_result = UserPublicResponse.model_validate(user)
    except:
        await db.rollback()
        raise
    return {"user":fixed_db_result,
            "refresh":create_r,
            "access": create_a
        }

async def local_signup_onboarding(username:str,code:str,auth_payload:dict,user_agent:str,ip:str,db:Session):
    if auth_payload == None:
        raise HTTPException(status_code=400,detail="Session expired try again!!")
    
    query = await db.execute(select(User).where(User.DESCRIMINATOR_CODE==code,User.USERNAME==username))
    check = query.scalar_one_or_none()
    if check:
        raise HTTPException(status_code=400,detail="Username already exists")
    
    user = User(
        EMAIL = auth_payload["email"],
        USERNAME = username,
        DESCRIMINATOR_CODE = code
    )

    db.add(user)
    await db.flush()

    hash_pass = auth_payload["password"]

    user_auth = UserAuth(
        HASHED_PASSWORD = hash_pass,
        PROVIDER = "local",
        USER_ID = user.ID
    )

    expiry = c_plus_d(7) # current time + given days

    ua_parsed = user_agent_parse(user_agent)
    
    uuid_code = get_uuid()

    # create auth  tokens
    access = create_access_token(user.ID,uuid_code)
    refresh = create_refresh_token(user.ID,uuid_code)

    hash_r = sha_hash(refresh)

    add_s = UserSession(

        SESSION_ID = uuid_code,
        USER_ID = user.ID,

        REFRESH_TOKEN_HASH = hash_r,

        DEVICE_TYPE = ua_parsed["device_type"],
        DEVICE_NAME = ua_parsed["device"],
        BROWSER = ua_parsed["browser"],
        OPERATING_SYSTEM = ua_parsed["os"],

        IP_ADDRESS = ip,
        USER_AGENT = user_agent,
        
        EXPIRES_AT = expiry
        
        )
    
    db.add(add_s)
    db.add(user_auth)
    try:
        await db.commit()
        await db.refresh(user)
        fixed_db = UserPublicResponse.model_validate(user)
    except:
        await db.rollback()
        raise

    return {"user":fixed_db,
            "access":access,
            "refresh":refresh}






    



