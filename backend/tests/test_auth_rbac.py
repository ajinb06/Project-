from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.telemetry import Incident
from app.repositories import auth_repo
from tests.conftest import make_user_and_headers


def test_password_hashing_and_verification() -> None:
    hashed = hash_password("StrongSocPass#2026")
    assert hashed != "StrongSocPass#2026"
    assert verify_password("StrongSocPass#2026", hashed) is True
    assert verify_password("wrong-pass", hashed) is False
    assert verify_password("x" * 100, hashed) is False


def test_production_config_rejects_default_secrets() -> None:
    import pytest
    from app.core.config import Settings

    prod = Settings(app_env="production")
    with pytest.raises(RuntimeError):
        prod.validate_production_security()


def test_login_and_me_flow(client: TestClient, db_session: Session) -> None:
    auth_repo.create_user(
        db_session,
        username="analyst1",
        email="analyst1@resilinet.test",
        full_name="Analyst One",
        hashed_password=hash_password("AnalystSecret!99"),
        role_names=["analyst"],
    )

    bad_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "analyst1", "password": "wrong"},
    )
    assert bad_resp.status_code == 401

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "analyst1", "password": "AnalystSecret!99"},
    )
    assert login_resp.status_code == 200
    body = login_resp.json()
    assert body["tokenType"] == "bearer"
    assert body["user"]["username"] == "analyst1"
    assert "analyst" in body["user"]["roles"]

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['accessToken']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "analyst1@resilinet.test"


def test_expired_and_missing_tokens_rejected(client: TestClient, db_session: Session) -> None:
    assert client.get("/api/v1/alerts").status_code == 401

    auth_repo.create_user(
        db_session,
        username="viewer1",
        email="viewer1@resilinet.test",
        full_name="Viewer One",
        hashed_password=hash_password("ViewerPass!1"),
        role_names=["viewer"],
    )
    expired = create_access_token(
        subject="viewer1",
        roles=["viewer"],
        permissions=["telemetry:read"],
        expires_delta=timedelta(minutes=-5),
    )
    resp = client.get(
        "/api/v1/alerts",
        headers={"Authorization": f"Bearer {expired}"},
    )
    assert resp.status_code == 401
    assert resp.json()["code"] == "TOKEN_EXPIRED"


def test_rbac_blocks_unauthorized_sensitive_operations(
    client: TestClient,
    db_session: Session,
) -> None:
    viewer_headers = make_user_and_headers(db_session, "viewer_ops", "viewer")
    analyst_headers = make_user_and_headers(db_session, "analyst_ops", "analyst")

    incident = Incident(
        id="INC-2026-9001",
        title="Test Escalated Incident",
        severity="high",
        affected_asset="edge-gw-01",
        asset_ip="10.10.1.5",
        status="investigating",
        assigned_agent="Detection Engine",
        mitre_tactic="TA0011 · Command & Control",
        correlated_alerts=2,
        provenance="verified_telemetry",
    )
    db_session.add(incident)
    db_session.commit()

    # Viewer can read telemetry
    assert client.get("/api/v1/incidents", headers=viewer_headers).status_code == 200

    # Viewer cannot mutate incident status or generate reports or ingest
    assert (
        client.patch(
            "/api/v1/incidents/INC-2026-9001/status",
            json={"status": "containment_active", "analystAuthorized": True},
            headers=viewer_headers,
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/reports/generate",
            json={"templateId": "rpt-exec-daily"},
            headers=viewer_headers,
        ).status_code
        == 403
    )
    admin_headers = make_user_and_headers(db_session, "admin_ops", "admin")
    assert (
        client.post(
            "/api/v1/ingestion/wazuh/events",
            json={"events": []},
            headers=admin_headers,
        ).status_code
        == 422
    )

    # Analyst without ingestion:write cannot ingest events
    valid_wazuh = {
        "id": "wz-unauth-1",
        "timestamp": "2026-12-05T10:00:00Z",
        "rule": {"id": "5710", "level": 10, "description": "SSH brute force"},
        "agent": {"name": "fw-01", "ip": "10.0.0.1"},
    }
    assert (
        client.post(
            "/api/v1/ingestion/wazuh/events",
            json={"events": [valid_wazuh]},
            headers=analyst_headers,
        ).status_code
        == 403
    )

    # Analyst cannot transition incident without explicit analystAuthorized=True
    no_auth_flag = client.patch(
        "/api/v1/incidents/INC-2026-9001/status",
        json={"status": "containment_active", "analystAuthorized": False},
        headers=analyst_headers,
    )
    assert no_auth_flag.status_code == 403
    assert no_auth_flag.json()["code"] == "ANALYST_AUTHORIZATION_REQUIRED"
