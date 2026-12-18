"""CLI utility to initialize RBAC roles/permissions and create an operator user.
Reads credentials from environment variables (SOC_BOOTSTRAP_USER, SOC_BOOTSTRAP_EMAIL,
SOC_BOOTSTRAP_PASSWORD, SOC_BOOTSTRAP_ROLE) — never hardcodes credentials.
"""

import os
import sys

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.repositories import auth_repo


def main() -> int:
    username = os.environ.get("SOC_BOOTSTRAP_USER", "").strip()
    email = os.environ.get("SOC_BOOTSTRAP_EMAIL", "").strip()
    password = os.environ.get("SOC_BOOTSTRAP_PASSWORD", "")
    role = os.environ.get("SOC_BOOTSTRAP_ROLE", "admin").strip()

    db = SessionLocal()
    try:
        auth_repo.ensure_default_roles_and_permissions(db)
        db.commit()

        if not username or not email or not password:
            print("Default RBAC roles/permissions initialized. Set SOC_BOOTSTRAP_USER, SOC_BOOTSTRAP_EMAIL, and SOC_BOOTSTRAP_PASSWORD to create a user.")
            return 0

        existing = auth_repo.get_user_by_username(db, username)
        if existing is not None:
            print(f"User '{username}' already exists.")
            return 0

        auth_repo.create_user(
            db,
            username=username,
            email=email,
            full_name=username,
            hashed_password=hash_password(password),
            role_names=[role],
        )
        print(f"Created user '{username}' with role '{role}'.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())
