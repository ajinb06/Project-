from datetime import datetime, timezone

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session
from starlette.websockets import WebSocketDisconnect

from app.models.telemetry import AgentRecord, NetworkEdge, NetworkNode
from tests.conftest import make_user_and_headers


def test_full_soc_api_contract_and_workflows(
    client: TestClient,
    db_session: Session,
) -> None:
    admin_headers = make_user_and_headers(db_session, "soc_admin", "admin")
    analyst_headers = make_user_and_headers(db_session, "soc_analyst", "analyst")

    now = datetime.now(timezone.utc)
    db_session.add(
        AgentRecord(
            id="agent-det-01",
            name="Detection Engine",
            code_name="SENTINEL-DET-01",
            role="Rule evaluation",
            status="active",
            current_task="Monitoring Wazuh stream",
            throughput_per_min=120,
            avg_latency_ms=14,
            confidence_score=96.5,
            last_heartbeat=now,
        )
    )
    db_session.add_all([
        NetworkNode(
            id="node-a",
            hostname="prod-auth-gw-01",
            ip="10.24.18.42",
            segment="VLAN-18",
            role="SSO Gateway",
            asset_type="gateway",
            state="at_risk",
            active_connections=12,
            suspicious_flows=3,
        ),
        NetworkNode(
            id="node-b",
            hostname="dc-core-02",
            ip="10.24.10.12",
            segment="VLAN-10",
            role="Domain Controller",
            asset_type="server",
            state="healthy",
            active_connections=40,
            suspicious_flows=0,
        ),
    ])
    db_session.add(
        NetworkEdge(
            id="edge-ab",
            source_node_id="node-a",
            target_node_id="node-b",
            protocol="TCP",
            suspicious=True,
        )
    )
    db_session.commit()

    # Ingest a critical Wazuh event using recent UTC timestamp so 24H window matches
    event_ts = now.isoformat().replace("+00:00", "Z")
    ingest = client.post(
        "/api/v1/ingestion/wazuh/events",
        headers=admin_headers,
        json={
            "events": [
                {
                    "id": "wz-e2e-1",
                    "timestamp": event_ts,
                    "rule": {"id": "99001", "level": 14, "description": "C2 Beaconing Detected"},
                    "agent": {"name": "prod-auth-gw-01", "ip": "10.24.18.42"},
                    "data": {
                        "srcip": "185.220.101.47",
                        "dstip": "10.24.18.42",
                        "dstport": 443,
                        "protocol": "https",
                    },
                }
            ]
        },
    )
    assert ingest.status_code == 200

    # 1. Analytics overview
    overview = client.get("/api/v1/analytics/overview?time_range=24H", headers=analyst_headers)
    assert overview.status_code == 200
    ov_json = overview.json()
    assert ov_json["provenance"] == "verified_telemetry"
    assert len(ov_json["kpis"]) == 4
    assert ov_json["kpis"][0]["value"] == 1

    # 2. Alerts filtering & pagination
    alerts_resp = client.get(
        "/api/v1/alerts?severity=critical&search=185.220.101.47&page=1&page_size=10",
        headers=analyst_headers,
    )
    assert alerts_resp.status_code == 200
    assert alerts_resp.json()["total"] == 1
    assert alerts_resp.json()["items"][0]["protocol"] == "HTTPS"

    # 3. Incidents + Investigation + Authorized transition
    incidents_resp = client.get("/api/v1/incidents", headers=analyst_headers)
    assert incidents_resp.status_code == 200
    incident_id = incidents_resp.json()["items"][0]["id"]

    inv_resp = client.get(f"/api/v1/incidents/{incident_id}/investigation", headers=analyst_headers)
    assert inv_resp.status_code == 200
    assert inv_resp.json()["analystApprovalRequired"] is True
    assert len(inv_resp.json()["steps"]) == 3

    patch_resp = client.patch(
        f"/api/v1/incidents/{incident_id}/status",
        headers=analyst_headers,
        json={
            "status": "containment_active",
            "analystAuthorized": True,
            "reason": "Verified C2 beacon containment approved by analyst",
        },
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "containment_active"

    # 4. Agents & Network
    agents_resp = client.get("/api/v1/agents", headers=analyst_headers)
    assert agents_resp.status_code == 200
    assert agents_resp.json()["items"][0]["codeName"] == "SENTINEL-DET-01"

    net_summary = client.get("/api/v1/network/summary", headers=analyst_headers)
    assert net_summary.status_code == 200
    assert net_summary.json()["monitoredAssets"] == 2
    assert net_summary.json()["affectedNodeCount"] == 1
    assert net_summary.json()["blockedConnections24h"] == 0

    net_topo = client.get("/api/v1/network/topology", headers=analyst_headers)
    assert net_topo.status_code == 200
    assert net_topo.json()["isInteractiveReady"] is True
    assert len(net_topo.json()["edges"]) == 1

    # 5. Notifications, Audit Logs, Reports, Global Search
    notifs = client.get("/api/v1/notifications", headers=analyst_headers)
    assert notifs.status_code == 200
    notif_id = notifs.json()["items"][0]["id"]
    assert client.patch(f"/api/v1/notifications/{notif_id}/read", headers=analyst_headers).status_code == 204
    assert client.post("/api/v1/notifications/read-all", headers=analyst_headers).status_code == 204

    audit = client.get("/api/v1/audit-logs?actor_type=analyst", headers=analyst_headers)
    assert audit.status_code == 200
    assert audit.json()["total"] >= 1

    templates = client.get("/api/v1/reports/templates", headers=analyst_headers)
    assert templates.status_code == 200
    assert len(templates.json()) == 3

    gen_report = client.post(
        "/api/v1/reports/generate",
        headers=analyst_headers,
        json={"templateId": "rpt-exec-daily"},
    )
    assert gen_report.status_code == 200
    assert gen_report.json()["status"] == "completed"

    reports_list = client.get("/api/v1/reports", headers=analyst_headers)
    assert reports_list.status_code == 200
    assert len(reports_list.json()) == 1

    search = client.get("/api/v1/search?q=prod-auth-gw-01", headers=analyst_headers)
    assert search.status_code == 200
    assert len(search.json()) >= 1


def test_websocket_requires_jwt_and_supports_ping_pong(
    client: TestClient,
    db_session: Session,
) -> None:
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/ws/telemetry"):
            pass

    headers = make_user_and_headers(db_session, "ws_viewer", "viewer")
    token = headers["Authorization"].split(" ", 1)[1]

    with client.websocket_connect(f"/api/v1/ws/telemetry?token={token}") as ws:
        hello = ws.receive_json()
        assert hello["type"] == "connection.established"
        ws.send_text("ping")
        pong = ws.receive_json()
        assert pong["type"] == "pong"
