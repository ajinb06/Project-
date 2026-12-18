from collections.abc import Generator
import os

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.repositories import auth_repo

TEST_DB_URL = os.environ.get("TEST_DATABASE_URL", "sqlite+pysqlite:///:memory:")


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    connect_args = {"check_same_thread": False} if TEST_DB_URL.startswith("sqlite") else {}
    engine_kwargs = {"poolclass": StaticPool} if TEST_DB_URL.startswith("sqlite") else {}

    engine = create_engine(TEST_DB_URL, connect_args=connect_args, **engine_kwargs)
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    session = TestingSessionLocal()
    try:
        auth_repo.ensure_default_roles_and_permissions(session)
        session.commit()
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


def make_user_and_headers(
    db: Session,
    username: str,
    role: str,
    password: str = "TestPassword!123",
) -> dict[str, str]:
    user = auth_repo.create_user(
        db,
        username=username,
        email=f"{username}@resilinet.test",
        full_name=f"{username.title()} User",
        hashed_password=hash_password(password),
        role_names=[role],
    )
    roles = [r.name for r in user.roles]
    perms = [p.code for r in user.roles for p in r.permissions]
    token = create_access_token(subject=user.username, roles=roles, permissions=perms)
    return {"Authorization": f"Bearer {token}"}
