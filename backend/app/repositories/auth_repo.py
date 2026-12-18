from typing import Iterable, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.rbac import ROLE_PERMISSION_MAP
from app.models.auth import Permission, Role, User


def get_user_by_username(db: Session, username: str) -> Optional[User]:
    return db.scalar(select(User).where(User.username == username))


def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
    return db.scalar(select(User).where(User.id == user_id))


def ensure_default_roles_and_permissions(db: Session) -> None:
    """Idempotently ensures RBAC roles and permissions exist in PostgreSQL."""
    perm_cache: dict[str, Permission] = {}

    for role_name, perm_codes in ROLE_PERMISSION_MAP.items():
        for code in perm_codes:
            if code not in perm_cache:
                perm = db.scalar(select(Permission).where(Permission.code == code))
                if perm is None:
                    perm = Permission(code=code, description=f"Permission {code}")
                    db.add(perm)
                    db.flush()
                perm_cache[code] = perm

        role = db.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            role = Role(name=role_name, description=f"SOC {role_name} role")
            db.add(role)
            db.flush()

        existing_codes = {p.code for p in role.permissions}
        for code in perm_codes:
            if code not in existing_codes:
                role.permissions.append(perm_cache[code])

    db.flush()


def create_user(
    db: Session,
    username: str,
    email: str,
    full_name: str,
    hashed_password: str,
    role_names: Iterable[str],
    is_active: bool = True,
) -> User:
    ensure_default_roles_and_permissions(db)
    user = User(
        username=username,
        email=email,
        full_name=full_name,
        hashed_password=hashed_password,
        is_active=is_active,
    )
    for role_name in role_names:
        role = db.scalar(select(Role).where(Role.name == role_name))
        if role is not None:
            user.roles.append(role)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
