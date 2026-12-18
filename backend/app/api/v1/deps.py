import hmac
from typing import Optional

from fastapi import Depends, Header, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rbac import (
    AuthenticatedPrincipal,
    Permissions,
    resolve_permissions_for_roles,
)
from app.core.security import decode_access_token
from app.db.session import get_db
from app.repositories import auth_repo

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_principal(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthenticatedPrincipal:
    if credentials is None or not credentials.credentials:
        raise AppError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication credentials were not provided.",
            status_code=401,
        )

    payload = decode_access_token(credentials.credentials)
    username = str(payload["sub"])
    user = auth_repo.get_user_by_username(db, username)
    if user is None:
        raise AppError(
            code="USER_NOT_FOUND",
            message="Authenticated user no longer exists.",
            status_code=401,
        )
    if not user.is_active:
        raise AppError(
            code="INACTIVE_USER",
            message="User account is disabled.",
            status_code=403,
        )

    role_names = frozenset(r.name for r in user.roles)
    db_perms = [p.code for r in user.roles for p in r.permissions]
    permissions = frozenset(resolve_permissions_for_roles(role_names, db_perms))

    return AuthenticatedPrincipal(
        user_id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        roles=role_names,
        permissions=permissions,
    )


def require_permission(permission: str):
    """Dependency factory enforcing RBAC permission checks on endpoints."""

    def _checker(
        principal: AuthenticatedPrincipal = Depends(get_current_principal),
    ) -> AuthenticatedPrincipal:
        if not principal.has_permission(permission):
            raise AppError(
                code="FORBIDDEN",
                message=f"Missing required permission: {permission}",
                status_code=403,
            )
        return principal

    return _checker


def verify_ingestion_access(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(bearer_scheme),
    x_ingestion_key: Optional[str] = Header(default=None, alias="X-Ingestion-Key"),
    db: Session = Depends(get_db),
) -> str:
    """
    Authorizes Wazuh ingestion via either an explicit X-Ingestion-Key header
    (when configured) or a Bearer JWT with ingestion:write permission.
    """
    settings = get_settings()
    if (
        settings.ingestion_api_key
        and x_ingestion_key
        and hmac.compare_digest(x_ingestion_key, settings.ingestion_api_key)
    ):
        return "ingestion-api-key"

    principal = get_current_principal(credentials=credentials, db=db)
    if not principal.has_permission(Permissions.INGESTION_WRITE):
        raise AppError(
            code="FORBIDDEN",
            message=f"Missing required permission: {Permissions.INGESTION_WRITE}",
            status_code=403,
        )
    return principal.username
