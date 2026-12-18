from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rbac import resolve_permissions_for_roles
from app.core.security import create_access_token, verify_password
from app.repositories import auth_repo
from app.schemas.auth import TokenResponseSchema, UserProfileSchema
from sqlalchemy.orm import Session


def authenticate_user(db: Session, username: str, password: str) -> TokenResponseSchema:
    user = auth_repo.get_user_by_username(db, username.strip())
    if user is None or not verify_password(password, user.hashed_password):
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Invalid username or password.",
            status_code=401,
        )
    if not user.is_active:
        raise AppError(
            code="INACTIVE_USER",
            message="User account is disabled.",
            status_code=403,
        )

    role_names = sorted({r.name for r in user.roles})
    db_perms = [p.code for r in user.roles for p in r.permissions]
    permissions = sorted(resolve_permissions_for_roles(role_names, db_perms))

    settings = get_settings()
    token = create_access_token(
        subject=user.username,
        roles=role_names,
        permissions=permissions,
    )

    profile = UserProfileSchema(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        roles=role_names,
        permissions=permissions,
        is_active=user.is_active,
    )
    return TokenResponseSchema(
        access_token=token,
        token_type="bearer",
        expires_in=settings.jwt_access_token_expire_minutes * 60,
        user=profile,
    )
