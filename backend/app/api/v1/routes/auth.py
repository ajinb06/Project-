from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_principal
from app.core.rbac import AuthenticatedPrincipal
from app.db.session import get_db
from app.schemas.auth import LoginRequestSchema, TokenResponseSchema, UserProfileSchema
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponseSchema)
def login(
    payload: LoginRequestSchema,
    db: Session = Depends(get_db),
) -> TokenResponseSchema:
    return auth_service.authenticate_user(db, payload.username, payload.password)


@router.get("/me", response_model=UserProfileSchema)
def read_current_user(
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
) -> UserProfileSchema:
    return UserProfileSchema(
        id=principal.user_id,
        username=principal.username,
        email=principal.email,
        full_name=principal.full_name,
        roles=sorted(principal.roles),
        permissions=sorted(principal.permissions),
        is_active=True,
    )
