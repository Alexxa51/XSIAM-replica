import db from "./db.js";

const incidents = [
  {
    id: "INC-2026-001",
    name: "Suspicious PowerShell Execution",
    host: "WORKSTATION-04",
    username: "employee01",
    severity: "Critical",
    status: "Under Investigation",
    time: "09:42:18",
    technique: "T1059.001",
  },
  {
    id: "INC-2026-002",
    name: "Multiple Failed Login Attempts",
    host: "SERVER-02",
    username: "admin",
    severity: "High",
    status: "New",
    time: "09:35:42",
    technique: "T1110",
  },
  {
    id: "INC-2026-003",
    name: "Unusual Outbound Connection",
    host: "WORKSTATION-11",
    username: "employee05",
    severity: "Medium",
    status: "Under Investigation",
    time: "09:21:09",
    technique: "T1071",
  },
  {
    id: "INC-2026-004",
    name: "Potential Credential Access",
    host: "SERVER-05",
    username: "svc_backup",
    severity: "Critical",
    status: "New",
    time: "09:12:33",
    technique: "T1003",
  },
  {
    id: "INC-2026-005",
    name: "Suspicious Scheduled Task",
    host: "WORKSTATION-08",
    username: "employee03",
    severity: "Low",
    status: "Resolved",
    time: "08:54:11",
    technique: "T1053",
  },
];

const endpoints = [
  {
    id: "END-001",
    hostname: "WORKSTATION-04",
    ip_address: "192.168.10.44",
    operating_system: "Windows 11",
    logged_in_user: "employee01",
    status: "Online",
    risk_level: "Critical",
  },
  {
    id: "END-002",
    hostname: "SERVER-02",
    ip_address: "192.168.10.20",
    operating_system: "Windows Server 2022",
    logged_in_user: "admin",
    status: "Online",
    risk_level: "High",
  },
  {
    id: "END-003",
    hostname: "WORKSTATION-11",
    ip_address: "192.168.10.51",
    operating_system: "Windows 10",
    logged_in_user: "employee05",
    status: "Online",
    risk_level: "Medium",
  },
  {
    id: "END-004",
    hostname: "SERVER-05",
    ip_address: "192.168.10.25",
    operating_system: "Windows Server 2022",
    logged_in_user: "svc_backup",
    status: "Online",
    risk_level: "Critical",
  },
  {
    id: "END-005",
    hostname: "WORKSTATION-08",
    ip_address: "192.168.10.48",
    operating_system: "Windows 11",
    logged_in_user: "employee03",
    status: "Online",
    risk_level: "Low",
  },
];

const insertIncident = db.prepare(`
  INSERT OR IGNORE INTO incidents (
    id,
    name,
    host,
    username,
    severity,
    status,
    time,
    technique
  )
  VALUES (
    @id,
    @name,
    @host,
    @username,
    @severity,
    @status,
    @time,
    @technique
  )
`);

const seedIncidents = db.transaction((items) => {
  let inserted = 0;

  for (const incident of items) {
    const result = insertIncident.run(incident);
    inserted += result.changes;
  }

  return inserted;
});

const insertEndpoint = db.prepare(`
  INSERT OR IGNORE INTO endpoints (
    id,
    hostname,
    ip_address,
    operating_system,
    logged_in_user,
    status,
    risk_level,
    last_seen
  )
  VALUES (
    @id,
    @hostname,
    @ip_address,
    @operating_system,
    @logged_in_user,
    @status,
    @risk_level,
    @last_seen
  )
`);

const seedEndpoints = db.transaction((items) => {
  let inserted = 0;

  for (const endpoint of items) {
    const result = insertEndpoint.run({
      ...endpoint,
      last_seen: new Date().toISOString(),
    });

    inserted += result.changes;
  }

  return inserted;
});

const insertedCount = seedIncidents(incidents);

const insertedEndpoints = seedEndpoints(endpoints);

console.log(`${insertedCount} incidents inserted successfully.`);
console.log(`${insertedEndpoints} endpoints inserted successfully.`);

db.close();