import type { IncidentInvestigationRecord, ReportTemplate } from "@/types";

export const MOCK_INVESTIGATIONS_BY_INCIDENT: Record<
  string,
  IncidentInvestigationRecord
> = {
  "INC-2026-0412": {
    incidentId: "INC-2026-0412",
    provenance: "demo_mock",
    summary:
      "Demo kill-chain reconstruction for periodic outbound HTTPS beacons from prod-auth-gw-01.",
    analystApprovalRequired: true,
    containmentStatus: "pending_analyst_approval",
    evidenceRefs: ["ALT-9842", "PCAP-EDGE-20261203-1448", "JA3-CS-443"],
    steps: [
      {
        id: "step-0412-1",
        order: 1,
        title: "1. Initial Anomaly Detection",
        stage: "detection",
        agentName: "Detection Agent",
        confidence: 94,
        provenance: "demo_mock",
        summary:
          "Detection Agent flagged periodic 60s HTTPS beacons from 10.24.18.42 to external Tor/C2 exit 185.220.101.47:443.",
      },
      {
        id: "step-0412-2",
        order: 2,
        title: "2. Graph Correlation & Enrichment",
        stage: "correlation",
        agentName: "Threat Intelligence Agent",
        confidence: 97,
        provenance: "ai_hypothesis",
        summary:
          "Threat Intelligence Agent matched JA3 TLS fingerprint against known Cobalt Strike profiles (confidence 97%).",
      },
      {
        id: "step-0412-3",
        order: 3,
        title: "3. Recommended Containment",
        stage: "containment",
        agentName: "Investigation Agent",
        provenance: "ai_hypothesis",
        requiresAnalystApproval: true,
        summary:
          "Investigation Agent proposed isolating VLAN-18 egress socket and preserving volatile memory snapshot pending explicit analyst sign-off.",
      },
    ],
  },
  "INC-2026-0411": {
    incidentId: "INC-2026-0411",
    provenance: "demo_mock",
    summary:
      "Demo correlation chain covering east-west SMB enumeration targeting Core AD.",
    analystApprovalRequired: true,
    containmentStatus: "pending_analyst_approval",
    evidenceRefs: ["ALT-9841", "ALT-9840", "KERB-TGS-AUDIT-88"],
    steps: [
      {
        id: "step-0411-1",
        order: 1,
        title: "1. Initial Anomaly Detection",
        stage: "detection",
        agentName: "Detection Agent",
        confidence: 91,
        provenance: "demo_mock",
        summary:
          "EDR-WinDC-02 and AD-Identity-Guard recorded elevated SMB port 445 sweeps paired with TGS requests toward 10.24.10.12.",
      },
      {
        id: "step-0411-2",
        order: 2,
        title: "2. Graph Correlation & Enrichment",
        stage: "correlation",
        agentName: "Correlation Agent",
        confidence: 94,
        provenance: "ai_hypothesis",
        summary:
          "Correlation Agent linked 9 lateral movement and Kerberoasting alerts into a shared session graph.",
      },
      {
        id: "step-0411-3",
        order: 3,
        title: "3. Recommended Containment",
        stage: "containment",
        agentName: "Investigation Agent",
        provenance: "ai_hypothesis",
        requiresAnalystApproval: true,
        summary:
          "Recommended temporary Kerberos ticket revocation and SMB segment restriction on 10.24.31.114 after Tier-3 analyst review.",
      },
    ],
  },
};

export const MOCK_REPORT_TEMPLATES: ReportTemplate[] = [
  {
    id: "rpt-exec-daily",
    title: "24h Executive Threat Summary",
    description:
      "High-level KPI posture, incident containment status, and agent performance overview",
    format: "PDF",
    scope: "executive",
    operational: false,
  },
  {
    id: "rpt-audit-export",
    title: "Analyst & Agent Audit Export",
    description:
      "Structured export of recorded audit trail entries for compliance verification",
    format: "CSV",
    scope: "audit",
    operational: false,
  },
  {
    id: "rpt-incident-dossier",
    title: "Correlated Incident Forensic Dossier",
    description:
      "JSON bundle of correlated alert metadata, MITRE ATT&CK mappings, and analyst sign-offs",
    format: "JSON",
    scope: "incidents",
    operational: false,
  },
];
