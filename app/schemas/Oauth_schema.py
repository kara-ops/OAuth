from typing import Optional, Annotated, Literal
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from datetime import datetime
from uuid import UUID

password_format = Annotated[str,Field(min_length=8,max_length=128)]
OTP_code = Annotated[str,Field(min_length=6,max_length=6,pattern=r"^[A-Z0-9]{6}$")]
name = Annotated[str,Field(min_length=1,max_length=15)]
code_format = Annotated[str,Field(min_length=5,max_length=5,pattern=r"^#[a-z0-9]{4}$")]

class TokenResponse(BaseModel):
    access_token : str
    token_type  : str

class RefreshRequest(BaseModel):
    refresh_token : str

class OnboardingSetupOauth(BaseModel):
    username : name
    code : code_format
class OnboardingSetupLocalAuth(BaseModel):
    username : name
    code : code_format
    otp : OTP_code

class UserSignUpRequest(BaseModel):
    email : EmailStr
    password : password_format

class UserOauthSignup(BaseModel):
    username : name
    code : code_format

class UserLoginRequest(BaseModel):
    email : EmailStr
    password : password_format

class UserPublicResponse(BaseModel):
    ID : UUID
    EMAIL : EmailStr
    USERNAME : name
    DESCRIMINATOR_CODE : code_format
    PROVIDER_USER_NAME : Optional[str] = None
    IS_ACTIVE : Optional[bool] = None
    PROVIDER_AVATAR_URL : Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class UserAuthModel(BaseModel):
    ID : UUID
    USER_ID : UUID
    PROVIDER : str
    PROVIDER_ID : str | None
    HASHED_PASSWORD : str | None
    CREATED_AT : datetime

    model_config = ConfigDict(from_attributes=True)


class UserSessionModel(BaseModel):
    ID : UUID
    USER_ID : UUID
    SESSION_ID : UUID

    REFRESH_TOKEN_HASH : str
    REVOKED_AT : datetime | None

    DEVICE_NAME : str | None
    DEVICE_TYPE : str | None
    BROWSER : str | None
    OPERATING_SYSTEM : str | None

    IP_ADDRESS : str
    USER_AGENT : str | None

    CREATED_AT : datetime
    EXPIRES_AT : datetime
    LAST_SEEN : datetime

    model_config = ConfigDict(from_attributes=True)


class UserBaseModel(BaseModel):
    ID : UUID
    EMAIL : EmailStr
    USERNAME : name
    DESCRIMINATOR_CODE : code_format
    PROVIDER_USER_NAME : str | None = None
    IS_ACTIVE : bool
    CREATED_AT : datetime
    PROVIDER_AVATAR_URL : str | None = None

    model_config = ConfigDict(from_attributes=True)


class UserAndAuthModel(UserBaseModel):
    auth : list[UserAuthModel] | None = None


class UserModel(UserAndAuthModel):
    session : list[UserSessionModel] | None = None


UserAuthModel.model_rebuild()
UserSessionModel.model_rebuild()
UserModel.model_rebuild()







class ResetPassword(BaseModel):
    current_password : password_format
    new_password : password_format

class ForgotPass(BaseModel):
    email : EmailStr

class SetPassword(BaseModel):
    code : OTP_code
    new_password : password_format

class AddPassword(BaseModel):
    new_password : password_format

class GetSession(BaseModel):
    LAST_SEEN : list[datetime] | None
    DEVICE_TYPE : list[str] | None
    DEVICE_NAME : list[str] | None




