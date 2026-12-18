from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.rbac import Permissions, resolve_permissions_for_roles
from app.core.security import decode_access_token
from app.db.session import get_db
from app.repositories import auth_repo
from app.websocket import ws_manager

router = APIRouter(prefix="/ws", tags=["WebSockets"])


@router.websocket("/telemetry")
async def telemetry_websocket(
    websocket: WebSocket,
    token: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> None:
    if not token:
        await websocket.close(code=4401, reason="Authentication token required")
        return

    try:
        payload = decode_access_token(token)
        username = str(payload["sub"])
        user = auth_repo.get_user_by_username(db, username)
        if user is None or not user.is_active:
            await websocket.close(code=4401, reason="User inactive or not found")
            return
        role_names = [r.name for r in user.roles]
        db_perms = [p.code for r in user.roles for p in r.permissions]
        perms = resolve_permissions_for_roles(role_names, db_perms)
        if Permissions.TELEMETRY_READ not in perms and Permissions.ADMIN_MANAGE not in perms:
            await websocket.close(code=4403, reason="Forbidden")
            return
    except AppError:
        await websocket.close(code=4401, reason="Invalid or expired token")
        return

    await ws_manager.connect(websocket)
    try:
        await websocket.send_json(
            {"type": "connection.established", "payload": {"status": "connected"}}
        )
        while True:
            message = await websocket.receive_text()
            if message == "ping":
                await websocket.send_json({"type": "pong", "payload": {}})
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
