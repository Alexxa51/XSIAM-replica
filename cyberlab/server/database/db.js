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

console.log("CyberLab database initialized.");

export default db;