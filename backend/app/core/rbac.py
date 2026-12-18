from dataclasses import dataclass
from typing import Dict, FrozenSet, Iterable, Set


class Permissions:
    TELEMETRY_READ = "telemetry:read"
    ALERTS_TRIAGE = "alerts:triage"
    INCIDENTS_UPDATE = "incidents:update"
    INCIDENTS_AUTHORIZE_CONTAINMENT = "incidents:authorize_containment"
    INGESTION_WRITE = "ingestion:write"
    REPORTS_GENERATE = "reports:generate"
    ADMIN_MANAGE = "admin:manage"


ROLE_PERMISSION_MAP: Dict[str, FrozenSet[str]] = {
    "viewer": frozenset({
        Permissions.TELEMETRY_READ,
    }),
    "analyst": frozenset({
        Permissions.TELEMETRY_READ,
        Permissions.ALERTS_TRIAGE,
        Permissions.INCIDENTS_UPDATE,
        Permissions.INCIDENTS_AUTHORIZE_CONTAINMENT,
        Permissions.REPORTS_GENERATE,
    }),
    "admin": frozenset({
        Permissions.TELEMETRY_READ,
        Permissions.ALERTS_TRIAGE,
        Permissions.INCIDENTS_UPDATE,
        Permissions.INCIDENTS_AUTHORIZE_CONTAINMENT,
        Permissions.INGESTION_WRITE,
        Permissions.REPORTS_GENERATE,
        Permissions.ADMIN_MANAGE,
    }),
}


@dataclass(frozen=True)
class AuthenticatedPrincipal:
    user_id: int
    username: str
    email: str
    full_name: str
    roles: FrozenSet[str]
    permissions: FrozenSet[str]

    def has_permission(self, permission: str) -> bool:
        return (
            Permissions.ADMIN_MANAGE in self.permissions
            or permission in self.permissions
        )

    def has_any_role(self, required_roles: Iterable[str]) -> bool:
        return bool(self.roles.intersection(set(required_roles)))


def resolve_permissions_for_roles(roles: Iterable[str], db_permissions: Iterable[str] = ()) -> Set[str]:
    """Computes effective permissions from assigned roles and explicit DB permissions."""
    effective: Set[str] = set(db_permissions)
    for role in roles:
        effective.update(ROLE_PERMISSION_MAP.get(role, frozenset()))
    return effective
