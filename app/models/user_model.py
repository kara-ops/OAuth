from sqlalchemy import Uuid, Column, CheckConstraint, String, Integer, DateTime, Boolean, func, ForeignKey, UniqueConstraint, UUID
from sqlalchemy.orm import relationship,joinedload
from app.database.postgres import Base
from datetime import datetime, timezone
import uuid
from app.utils.code_gen import get_uuid



class User(Base):
    __tablename__ = "users"
    ID = Column(Uuid,primary_key=True,default=get_uuid)
    EMAIL = Column(String, nullable = False, unique = True)
    USERNAME = Column(String(15), nullable = False)
    DESCRIMINATOR_CODE = Column(String(5), nullable = False)
    PROVIDER_USER_NAME = Column(String, nullable = True)
    IS_ACTIVE = Column(Boolean,default=True,nullable=False)
    CREATED_AT = Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    PROVIDER_AVATAR_URL = Column(String,nullable=True)

    auth = relationship("UserAuth",back_populates="user",cascade="all, delete")
    session = relationship("UserSession",back_populates="user",cascade="all, delete")

    __table_args__ = (
        UniqueConstraint("USERNAME","DESCRIMINATOR_CODE", name="uq_USERNAME_DESCRIMINATOR_CODE"),
        CheckConstraint('"DESCRIMINATOR_CODE" ~ \'^#[a-z0-9]{4}$\'',
        name = "ck_users_descriminator_code_format",
        ),

    )

class UserAuth(Base):
    __tablename__ = "user_auth"
    ID = Column(Uuid,primary_key=True,default=get_uuid)
    USER_ID = Column(Uuid,ForeignKey("users.ID"),nullable=False,index=True)
    HASHED_PASSWORD = Column(String(128),nullable=True)
    PROVIDER = Column(String,nullable=False,)#[local,google,etc]
    PROVIDER_ID = Column(String, nullable=True)
    CREATED_AT = Column(DateTime(timezone=True),server_default=func.now(),nullable=False)

    __table_args__ = (
        UniqueConstraint("PROVIDER","PROVIDER_ID", name="uq_PROVIDER_PROVIDER_ID"),
        UniqueConstraint("USER_ID","PROVIDER", name="uq_USER_ID_PROVIDER"),
    )

    user = relationship("User",back_populates="auth")


class UserSession(Base):
    __tablename__ = "user_session"
    ID = Column(Uuid,primary_key=True,default=get_uuid)
    SESSION_ID = Column(Uuid,default=get_uuid,unique=True,nullable=False)
    USER_ID = Column(Uuid,ForeignKey("users.ID"),nullable=False,index=True)

    REFRESH_TOKEN_HASH = Column(String,nullable=False)
    REVOKED_AT = Column(DateTime,nullable=True)

    DEVICE_TYPE = Column(String(20))
    DEVICE_NAME = Column(String) 
    BROWSER = Column(String) 
    OPERATING_SYSTEM = Column(String)

    IP_ADDRESS = Column(String(75),nullable=False)
    USER_AGENT = Column(String)

    CREATED_AT = Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    EXPIRES_AT = Column(DateTime(timezone=True),nullable=False,index=True)
    LAST_SEEN = Column(DateTime(timezone=True),server_default=func.now(),nullable=False)

    user = relationship("User",back_populates="session")