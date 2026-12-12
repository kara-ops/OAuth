from sqlalchemy import Uuid,Column, String, Integer, DateTime, Boolean, func, ForeignKey, UniqueConstraint, UUID
from sqlalchemy.orm import relationship,joinedload
from app.database.postgres import Base
from datetime import datetime, timezone
import uuid
from app.utils.code_gen import get_uuid



class User(Base):
    __tablename__ = "users"
    ID = Column(Uuid,primary_key=True,default=get_uuid,unique=True,nullable=False)
    EMAIL = Column(String, nullable = False, unique = True)
    USERNAME = Column(String, nullable = False)
    DESCRIMINATOR_CODE = Column(String, nullable = False, unique = True)
    PROVIDER_USER_NAME = Column(String, nullable = True)
    IS_ACTIVE = Column(Boolean,default=True,nullable=False)
    CREATED_AT = Column(DateTime,server_default=func.now(),nullable=False)
    PROVIDER_AVATAR_URL = Column(String,nullable=True)

    auth = relationship("UserAuth",back_populates="user",cascade="all, delete")
    session = relationship("UserSession",back_populates="user",cascade="all, delete")

    __table_args__ = (
        UniqueConstraint("USERNAME","DESCRIMINATOR_CODE", name="uq_USERNAME_DESCRIMINATOR_CODE"),
    )

class UserAuth(Base):
    __tablename__ = "user_auth"
    ID = Column(Uuid,primary_key=True,default=get_uuid,unique=True,nullable=False)
    USER_ID = Column(Uuid,ForeignKey("users.ID"),nullable=False)
    HASHED_PASSWORD = Column(String,nullable=True)
    PROVIDER = Column(String,nullable=False,)#[local,google,etc]
    PROVIDER_ID = Column(String, nullable=True)
    CREATED_AT = Column(DateTime,server_default=func.now(),nullable=False)

    __table_args__ = (
        UniqueConstraint("PROVIDER","PROVIDER_ID", name="uq_PROVIDER_PROVIDER_ID"),
    )

    user = relationship("User",back_populates="auth")


class UserSession(Base):
    __tablename__ = "user_session"
    ID = Column(Uuid,primary_key=True,default=get_uuid,unique=True,nullable=False)
    SESSION_ID = Column(Uuid,primary_key=True,default=get_uuid,unique=True,nullable=False)
    USER_ID = Column(Uuid,ForeignKey("users.ID"),nullable=False,index=True)

    REFRESH_TOKEN_HASH = Column(String(64),nullable=False)
    REVOKED_AT = Column(DateTime,nullable=True)

    DEVICE_TYPE = Column(String)
    DEVICE_NAME = Column(String) 
    BROWSER = Column(String) 
    OPERATING_SYSTEM = Column(String)

    IP_ADDRESS = Column(String,nullable=False)
    USER_AGENT = Column(String)

    CREATED_AT = Column(DateTime,server_default=func.now(),nullable=False)
    EXPIRES_AT = Column(DateTime(timezone=True),nullable=False,index=True)
    LAST_SEEN = Column(DateTime(timezone=True),server_default=func.now(),nullable=False)

    user = relationship("User",back_populates="session")