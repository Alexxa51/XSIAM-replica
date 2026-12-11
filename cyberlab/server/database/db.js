import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create or open the database file
const db = new Database(
  path.join(__dirname, "cyberlab.db")
);

// Enable foreign key support
db.pragma("foreign_keys = ON");

// Create database tables
db.exec(`
  CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    host TEXT NOT NULL,
    username TEXT NOT NULL,
    severity TEXT NOT NULL,
    status TEXT NOT NULL,
    time TEXT NOT NULL,
    technique TEXT NOT NULL,
    assigned_analyst TEXT DEFAULT 'Unassigned',
    verdict TEXT,
    verdict_reason TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS investigation_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    incident_id TEXT NOT NULL,
    analyst TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (incident_id)
      REFERENCES incidents(id)
      ON DELETE CASCADE
  );
  
  CREATE TABLE IF NOT EXISTS evidence_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    incident_id TEXT NOT NULL,
    evidence_id TEXT NOT NULL,
    reviewed INTEGER NOT NULL DEFAULT 0,
    reviewed_by TEXT,
    reviewed_at TEXT,

    FOREIGN KEY (incident_id)
        REFERENCES incidents(id)
        ON DELETE CASCADE,

    UNIQUE (incident_id, evidence_id)
);
CREATE TABLE IF NOT EXISTS endpoints (
    id TEXT PRIMARY KEY,
    hostname TEXT NOT NULL UNIQUE,
    ip_address TEXT NOT NULL,
    operating_system TEXT NOT NULL,
    logged_in_user TEXT,
    status TEXT NOT NULL DEFAULT 'Online'
      CHECK (status IN ('Online', 'Offline', 'Isolated')),
    risk_level TEXT NOT NULL DEFAULT 'Low'
      CHECK (risk_level IN ('Low', 'Medium', 'High', 'Critical')),
    last_seen TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );


CREATE TABLE IF NOT EXISTS telemetry_events (
id INTEGER PRIMARY KEY AUTOINCREMENT,
endpoint_id TEXT,
event_type TEXT NOT NULL,
category TEXT NOT NULL,
severity TEXT NOT NULL DEFAULT 'Informational',
source TEXT NOT NULL DEFAULT 'CyberLab Simulator',
event_time TEXT NOT NULL,
event_data TEXT NOT NULL DEFAULT '{}',
created_at TEXT DEFAULT CURRENT_TIMESTAMP,

FOREIGN KEY (endpoint_id)
REFERENCES endpoints(id)
ON DELETE SET NULL
);


CREATE TABLE IF NOT EXISTS network_connections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    endpoint_id TEXT,

    source_ip TEXT NOT NULL,
    source_port INTEGER,

    destination_ip TEXT NOT NULL,
    destination_port INTEGER,

    protocol TEXT NOT NULL
        CHECK (protocol IN ('TCP', 'UDP', 'ICMP', 'DNS', 'HTTP', 'HTTPS')),

    direction TEXT NOT NULL DEFAULT 'Outbound'
        CHECK (direction IN ('Inbound', 'Outbound', 'Internal')),

    action TEXT NOT NULL DEFAULT 'Allowed'
        CHECK (action IN ('Allowed', 'Blocked')),

    severity TEXT NOT NULL DEFAULT 'Informational'
        CHECK (severity IN ('Critical', 'High', 'Medium', 'Low', 'Informational')),

    bytes_sent INTEGER DEFAULT 0,
    bytes_received INTEGER DEFAULT 0,

    process_name TEXT,
    domain TEXT,

    event_time TEXT NOT NULL,

    source TEXT DEFAULT 'CyberLab Simulator',

    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (endpoint_id)
        REFERENCES endpoints(id)
        ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_network_event_time
ON network_connections(event_time);

CREATE INDEX IF NOT EXISTS idx_network_endpoint
ON network_connections(endpoint_id);

CREATE INDEX IF NOT EXISTS idx_network_protocol
ON network_connections(protocol);

CREATE INDEX IF NOT EXISTS idx_network_action
ON network_connections(action);

CREATE TABLE IF NOT EXISTS alerts (

    id TEXT PRIMARY KEY,

    title TEXT NOT NULL,

    description TEXT,

    category TEXT NOT NULL,

    severity TEXT NOT NULL
    CHECK (severity IN ('Critical', 'High', 'Medium', 'Low', 'Informational')),

    status TEXT NOT NULL DEFAULT 'New'
    CHECK (status IN ('New', 'In Progress', 'Resolved')),

    source TEXT NOT NULL DEFAULT 'CyberLab Detection Engine',

    endpoint_id TEXT,

    telemetry_event_id INTEGER,

    technique TEXT,

    assigned_analyst TEXT DEFAULT 'Unassigned',

    detected_at TEXT NOT NULL,

    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

    resolved_at TEXT,

    FOREIGN KEY (endpoint_id)
    REFERENCES endpoints(id)
    ON DELETE SET NULL,

    FOREIGN KEY (telemetry_event_id)
    REFERENCES telemetry_events(id)
    ON DELETE SET NULL

);

CREATE INDEX IF NOT EXISTS idx_alerts_severity
ON alerts(severity);

CREATE INDEX IF NOT EXISTS idx_alerts_status
ON alerts(status);

CREATE INDEX IF NOT EXISTS idx_alerts_detected_at
ON alerts(detected_at);

CREATE INDEX IF NOT EXISTS idx_telemetry_endpoint
ON telemetry_events(endpoint_id);

CREATE INDEX IF NOT EXISTS idx_telemetry_event_time
ON telemetry_events(event_time);

CREATE INDEX IF NOT EXISTS idx_telemetry_category
ON telemetry_events(category);


CREATE TABLE IF NOT EXISTS playbooks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    trigger_type TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS playbook_steps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playbook_id TEXT NOT NULL,
    step_order INTEGER NOT NULL,
    name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    description TEXT,
    config TEXT DEFAULT '{}',

    FOREIGN KEY (playbook_id)
        REFERENCES playbooks(id)
        ON DELETE CASCADE,

    UNIQUE (playbook_id, step_order)
);

CREATE TABLE IF NOT EXISTS playbook_test_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    endpoint_id TEXT,
    description TEXT,
    event_data TEXT DEFAULT '{}',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS playbook_executions (
    id TEXT PRIMARY KEY,
    playbook_id TEXT NOT NULL,
    trigger_source TEXT NOT NULL,
    trigger_reference TEXT,
    status TEXT NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending', 'Running', 'Completed', 'Failed')),
    initiated_by TEXT DEFAULT 'Security Analyst',
    summary TEXT,
    started_at TEXT,
    completed_at TEXT,
    duration_ms INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (playbook_id)
        REFERENCES playbooks(id)
);

CREATE TABLE IF NOT EXISTS playbook_execution_steps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    execution_id TEXT NOT NULL,
    step_order INTEGER NOT NULL,
    step_name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    status TEXT NOT NULL
        CHECK (status IN ('Pending', 'Running', 'Completed', 'Failed', 'Skipped')),
    result TEXT,
    started_at TEXT,
    completed_at TEXT,
    duration_ms INTEGER,

    FOREIGN KEY (execution_id)
        REFERENCES playbook_executions(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_playbook_steps_playbook
ON playbook_steps(playbook_id);

CREATE INDEX IF NOT EXISTS idx_playbook_executions_playbook
ON playbook_executions(playbook_id);

CREATE INDEX IF NOT EXISTS idx_playbook_executions_created
ON playbook_executions(created_at);

CREATE INDEX IF NOT EXISTS idx_playbook_execution_steps_execution
ON playbook_execution_steps(execution_id);

`);

const endpointColumns = db.prepare(
  "PRAGMA table_info(endpoints)"
).all();

if (!endpointColumns.some(column => column.name === "logged_in_user")) {
  db.exec(`
    ALTER TABLE endpoints
    ADD COLUMN logged_in_user TEXT
  `);
}

const updatedEndpointColumns = db.prepare(
  "PRAGMA table_info(endpoints)"
).all();

if (!updatedEndpointColumns.some(column => column.name === "pre_isolation_status")) {
  db.exec(`
    ALTER TABLE endpoints
    ADD COLUMN pre_isolation_status TEXT
  `);
}

// Add event_data to existing telemetry_events tables
const telemetryColumns = db.prepare(
  "PRAGMA table_info(telemetry_events)"
).all();

if (!telemetryColumns.some(column => column.name === "event_data")) {
  db.exec(`
        ALTER TABLE telemetry_events
        ADD COLUMN event_data TEXT NOT NULL DEFAULT '{}'
    `);
}

// Add source to existing telemetry_events tables
const telemetrySourceColumns = db.prepare(
  "PRAGMA table_info(telemetry_events)"
).all();

if (!telemetrySourceColumns.some(column => column.name === "source")) {
  db.exec(`
        ALTER TABLE telemetry_events
        ADD COLUMN source TEXT NOT NULL DEFAULT 'CyberLab Simulator'
    `);
}


const playbookSeeds = [
    {
        id: "PB-001",
        name: "Suspicious PowerShell Response",
        description: "Investigate suspicious PowerShell execution and collect endpoint context.",
        category: "Endpoint Security",
        trigger_type: "suspicious_process",
        steps: [
            ["Identify Affected Endpoint", "collect_endpoint", "Retrieve endpoint information."],
            ["Collect Process Context", "collect_process", "Gather process execution details."],
            ["Assign Security Analyst", "assign_analyst", "Assign the event to an analyst."],
            ["Record Investigation", "create_note", "Record the investigation result."]
        ]
    },
    {
        id: "PB-002",
        name: "Malware Detection Response",
        description: "Investigate a malware detection and simulate containment.",
        category: "Malware",
        trigger_type: "malware_detection",
        steps: [
            ["Enrich Malware Detection", "enrich_detection", "Collect malware detection context."],
            ["Collect Endpoint Evidence", "collect_evidence", "Collect available endpoint evidence."],
            ["Simulate Endpoint Isolation", "simulate_isolation", "Simulate endpoint containment."],
            ["Record Response", "create_note", "Record the response actions."]
        ]
    },
    {
        id: "PB-003",
        name: "Brute Force Response",
        description: "Investigate repeated authentication failures and escalate suspicious activity.",
        category: "Identity Security",
        trigger_type: "authentication_failure",
        steps: [
            ["Review Authentication Activity", "review_authentication", "Review failed authentication attempts."],
            ["Identify Affected Account", "identify_account", "Identify the account involved."],
            ["Assign Security Analyst", "assign_analyst", "Assign an analyst."],
            ["Escalate Finding", "escalate_alert", "Escalate the suspicious activity."]
        ]
    },
    {
        id: "PB-004",
        name: "Suspicious Network Connection",
        description: "Investigate suspicious outbound network communication.",
        category: "Network Security",
        trigger_type: "network_connection",
        steps: [
            ["Inspect Connection", "inspect_connection", "Inspect source and destination details."],
            ["Review Destination", "review_destination", "Review destination reputation context."],
            ["Simulate Blocking Indicator", "simulate_block", "Simulate blocking the destination."],
            ["Record Network Finding", "create_note", "Record the investigation result."]
        ]
    },
    {
        id: "PB-005",
        name: "Critical Alert Escalation",
        description: "Escalate critical alerts for immediate analyst attention.",
        category: "Alert Management",
        trigger_type: "critical_alert",
        steps: [
            ["Validate Alert Severity", "validate_severity", "Confirm the alert severity."],
            ["Assign Senior Analyst", "assign_analyst", "Assign an analyst."],
            ["Create Incident Record", "create_incident", "Simulate creation of an incident."],
            ["Notify SOC Team", "notify_soc", "Record SOC notification."]
        ]
    },
    {
        id: "PB-006",
        name: "Data Exfiltration Response",
        description: "Investigate unusually large outbound data transfers.",
        category: "Data Protection",
        trigger_type: "data_transfer",
        steps: [
            ["Analyze Transfer Volume", "analyze_transfer", "Analyze sent and received bytes."],
            ["Inspect Destination", "inspect_destination", "Inspect the destination details."],
            ["Collect Transfer Evidence", "collect_evidence", "Collect transfer-related evidence."],
            ["Escalate Investigation", "escalate_alert", "Escalate the potential exfiltration."]
        ]
    }
];

const insertPlaybook = db.prepare(`
    INSERT OR IGNORE INTO playbooks (
        id, name, description, category, trigger_type
    )
    VALUES (?, ?, ?, ?, ?)
`);

const insertPlaybookStep = db.prepare(`
    INSERT OR IGNORE INTO playbook_steps (
        playbook_id, step_order, name, action_type, description
    )
    VALUES (?, ?, ?, ?, ?)
`);

const seedPlaybooks = db.transaction(() => {
    for (const playbook of playbookSeeds) {
        insertPlaybook.run(
            playbook.id,
            playbook.name,
            playbook.description,
            playbook.category,
            playbook.trigger_type
        );

        playbook.steps.forEach((step, index) => {
            insertPlaybookStep.run(
                playbook.id,
                index + 1,
                step[0],
                step[1],
                step[2]
            );
        });
    }
});

seedPlaybooks();

// Seed test events only once.
const testEventCount = db.prepare(`
    SELECT COUNT(*) AS count
    FROM playbook_test_events
`).get().count;

if (testEventCount === 0) {
    const endpoints = db.prepare(`
        SELECT id FROM endpoints ORDER BY hostname ASC
    `).all();

    const testEvents = [
        {
            id: "TEST-001",
            title: "Suspicious PowerShell Execution",
            event_type: "suspicious_process",
            severity: "High",
            description: "Encoded PowerShell command detected on an endpoint.",
            data: {
                process: "powershell.exe",
                command_line: "powershell.exe -EncodedCommand [SIMULATED]",
                user: "jsmith"
            }
        },
        {
            id: "TEST-002",
            title: "Potential Malware Detection",
            event_type: "malware_detection",
            severity: "Critical",
            description: "A simulated malware detection was generated.",
            data: {
                file: "suspicious_payload.exe",
                detection: "Trojan.Generic.Simulated",
                action: "Detected"
            }
        },
        {
            id: "TEST-003",
            title: "Repeated Authentication Failures",
            event_type: "authentication_failure",
            severity: "High",
            description: "Multiple failed login attempts were detected.",
            data: {
                username: "administrator",
                failed_attempts: 18,
                source_ip: "192.0.2.45"
            }
        },
        {
            id: "TEST-004",
            title: "Suspicious Outbound Connection",
            event_type: "network_connection",
            severity: "High",
            description: "An unusual outbound connection was detected.",
            data: {
                destination_ip: "198.51.100.77",
                destination_port: 4444,
                protocol: "TCP"
            }
        },
        {
            id: "TEST-005",
            title: "Critical Security Alert",
            event_type: "critical_alert",
            severity: "Critical",
            description: "A simulated critical security alert requires escalation.",
            data: {
                alert_name: "Multiple Security Controls Triggered",
                priority: "Critical"
            }
        },
        {
            id: "TEST-006",
            title: "Unusual Data Transfer",
            event_type: "data_transfer",
            severity: "High",
            description: "A simulated endpoint transferred an unusually large amount of data.",
            data: {
                bytes_sent: 157286400,
                bytes_received: 2048,
                destination: "198.51.100.90"
            }
        }
    ];

    const insertTestEvent = db.prepare(`
        INSERT INTO playbook_test_events (
            id, title, event_type, severity,
            endpoint_id, description, event_data
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const seedEvents = db.transaction(() => {
        testEvents.forEach((event, index) => {
            insertTestEvent.run(
                event.id,
                event.title,
                event.event_type,
                event.severity,
                endpoints.length
                    ? endpoints[index % endpoints.length].id
                    : null,
                event.description,
                JSON.stringify(event.data)
            );
        });
    });

    seedEvents();
}

console.log("CyberLab database initialized.");

export default db;