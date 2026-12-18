from dataclasses import dataclass
from typing import FrozenSet, Optional, Tuple


@dataclass(frozen=True)
class IocMatchResult:
    matched: bool
    indicator: Optional[str]
    reason: Optional[str]


# Configurable deterministic IOC indicators (extendable via DB/feed in later phases)
KNOWN_MALICIOUS_IPS: FrozenSet[str] = frozenset({
    "185.220.101.47",
    "45.142.212.61",
    "91.215.85.142",
    "103.75.190.12",
})

HIGH_RISK_PORTS: FrozenSet[int] = frozenset({22, 88, 445, 3389, 5985})


def match_iocs(
    source_ip: str,
    destination_ip: str,
    destination_port: int,
    threat_type: str,
) -> IocMatchResult:
    """Evaluates deterministic IP, port, and signature IOC rules."""
    if source_ip in KNOWN_MALICIOUS_IPS:
        return IocMatchResult(
            matched=True,
            indicator=source_ip,
            reason=f"Source IP {source_ip} matched known threat-intel watchlist",
        )
    if destination_ip in KNOWN_MALICIOUS_IPS:
        return IocMatchResult(
            matched=True,
            indicator=destination_ip,
            reason=f"Destination IP {destination_ip} matched known C2/exit watchlist",
        )
    lowered = threat_type.lower()
    if any(kw in lowered for kw in ("c2", "cobalt", "kerberoast", "exfiltration", "lateral", "brute force")):
        return IocMatchResult(
            matched=True,
            indicator=threat_type,
            reason=f"Threat signature '{threat_type}' matched high-priority rule pattern",
        )
    if destination_port in HIGH_RISK_PORTS and ("scan" in lowered or "enum" in lowered or "failed" in lowered):
        return IocMatchResult(
            matched=True,
            indicator=f"port:{destination_port}",
            reason=f"Suspicious activity targeting sensitive port {destination_port}",
        )
    return IocMatchResult(matched=False, indicator=None, reason=None)


def classify_severity(
    rule_level: int,
    threat_type: str,
    ioc_match: IocMatchResult,
) -> Tuple[str, int]:
    """
    Deterministic severity classification & confidence score (0-100).
    Maps Wazuh rule levels (0-15) and IOC hits to ThreatSeverity.
    """
    lowered = threat_type.lower()
    if rule_level >= 12 or "c2" in lowered or "exfiltration" in lowered:
        return "critical", min(99, max(88, 75 + rule_level))
    if rule_level >= 9 or ioc_match.matched:
        return "high", min(96, max(80, 70 + rule_level))
    if rule_level >= 6:
        return "medium", min(89, max(68, 60 + rule_level * 2))
    return "low", min(85, max(55, 50 + rule_level * 4))


def map_mitre_tactic(threat_type: str, destination_port: int) -> str:
    """Maps alert threat family to standard MITRE ATT&CK tactic labels."""
    lowered = threat_type.lower()
    if "c2" in lowered or "beacon" in lowered:
        return "TA0011 · Command & Control"
    if "lateral" in lowered or "smb" in lowered or destination_port == 445:
        return "TA0008 · Lateral Movement"
    if "exfiltration" in lowered or "tunnel" in lowered:
        return "TA0010 · Exfiltration"
    if "kerberoast" in lowered or "credential" in lowered or destination_port == 88:
        return "TA0006 · Credential Access"
    if "brute" in lowered or "ssh" in lowered or destination_port == 22:
        return "TA0001 · Initial Access"
    return "TA0043 · Reconnaissance"


def should_create_alert(rule_level: int, is_suspicious: bool, ioc_match: IocMatchResult) -> bool:
    """Determines whether a normalized security event generates a SecurityAlert."""
    return is_suspicious or ioc_match.matched or rule_level >= 5


def build_correlation_key(destination_ip: str, mitre_tactic: str) -> str:
    """Produces a deterministic correlation bucket key for alert grouping."""
    tactic_code = mitre_tactic.split("·")[0].strip()
    return f"{destination_ip}::{tactic_code}"
