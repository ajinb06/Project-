from typing import List

from pydantic import Field

from app.schemas.common import CamelModel


class LoginRequestSchema(CamelModel):
    username: str = Field(..., min_length=2, max_length=80)
    password: str = Field(..., min_length=4, max_length=200)


class UserProfileSchema(CamelModel):
    id: int
    username: str
    email: str
    full_name: str
    roles: List[str]
    permissions: List[str]
    is_active: bool


class TokenResponseSchema(CamelModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfileSchema
