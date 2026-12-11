import db from "./database/db.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check route
app.get("/api/health", (req, res) => {
    res.json({
        status: "online",
        message: "CyberLab API is running",
        timestamp: new Date().toISOString(),
    });
});

// Get all incidents
app.get("/api/incidents", (req, res) => {
    try {
        const incidents = db.prepare(`
      SELECT * FROM incidents
      ORDER BY created_at DESC
    `).all();

        res.json({
            success: true,
            count: incidents.length,
            incidents,
        });
    } catch (error) {
        console.error("Error fetching incidents:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch incidents",
        });
    }
});

// Get all endpoints
app.get("/api/endpoints", (req, res) => {
    try {
        const endpoints = db.prepare(`
            SELECT
                id,
                hostname,
                ip_address,
                operating_system,
                logged_in_user,
                status,
                risk_level,
                last_seen,
                created_at
            FROM endpoints
            ORDER BY hostname ASC
        `).all();

        res.json({
            success: true,
            count: endpoints.length,
            endpoints,
        });

    } catch (error) {
        console.error("Error fetching endpoints:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch endpoints.",
        });
    }
});


// Isolate or release an endpoint
app.patch("/api/endpoints/:id/isolation", (req, res) => {
    try {
        const { id } = req.params;
        const { action } = req.body;

        // Validate action
        if (!["isolate", "release"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid isolation action."
            });
        }

        // Check whether endpoint exists
        const endpoint = db.prepare(`
            SELECT * FROM endpoints WHERE id = ?
        `).get(id);

        if (!endpoint) {
            return res.status(404).json({
                success: false,
                message: "Endpoint not found."
            });
        }

        // Prevent duplicate actions
        if (action === "isolate" && endpoint.status === "Isolated") {
            return res.status(400).json({
                success: false,
                message: "Endpoint is already isolated."
            });
        }

        if (action === "release" && endpoint.status !== "Isolated") {
            return res.status(400).json({
                success: false,
                message: "Endpoint is not isolated."
            });
        }

        const newStatus =
            action === "isolate"
                ? "Isolated"
                : (endpoint.pre_isolation_status || "Online");

        const previousStatus = endpoint.status;

        // Update endpoint and record telemetry atomically
        const updateEndpoint = db.transaction(() => {

            if (action === "isolate") {
                db.prepare(`
                    UPDATE endpoints
                    SET status = ?, pre_isolation_status = ?
                    WHERE id = ?
                `).run("Isolated", previousStatus, id);
            } else {
                db.prepare(`
                    UPDATE endpoints
                    SET status = ?, pre_isolation_status = NULL
                    WHERE id = ?
                `).run(newStatus, id);
            }

            db.prepare(`
                INSERT INTO telemetry_events (
                    endpoint_id,
                    event_type,
                    category,
                    severity,
                    event_time,
                    event_data
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                id,
                action === "isolate"
                    ? "Endpoint Isolated"
                    : "Endpoint Released",
                "Endpoint Security",
                "Informational",
                new Date().toISOString(),
                JSON.stringify({
                    hostname: endpoint.hostname,
                    previousStatus,
                    newStatus
                })
            );
        });

        updateEndpoint();

        // Retrieve updated endpoint
        const updatedEndpoint = db.prepare(`
            SELECT * FROM endpoints WHERE id = ?
        `).get(id);

        res.json({
            success: true,
            message: action === "isolate"
                ? "Endpoint isolated successfully."
                : "Endpoint released successfully.",
            endpoint: updatedEndpoint
        });

    } catch (error) {
        console.error("Endpoint isolation error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update endpoint isolation status."
        });
    }
});

// Get investigation notes for an incident
app.get("/api/incidents/:id/notes", (req, res) => {
    try {
        const { id } = req.params;

        // Check whether the incident exists
        const incident = db.prepare(`
      SELECT id FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        // Retrieve notes belonging to this incident
        const notes = db.prepare(`
      SELECT * FROM investigation_notes
      WHERE incident_id = ?
      ORDER BY created_at DESC, id DESC
    `).all(id);

        res.json({
            success: true,
            count: notes.length,
            notes,
        });

    } catch (error) {
        console.error("Error fetching investigation notes:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch investigation notes.",
        });
    }
});

// Add an investigation note
app.post("/api/incidents/:id/notes", (req, res) => {
    try {
        const { id } = req.params;
        const { analyst, note } = req.body;

        // Validate input
        if (!analyst || !note || !note.trim()) {
            return res.status(400).json({
                success: false,
                message: "Analyst and note are required.",
            });
        }

        // Check whether the incident exists
        const incident = db.prepare(`
      SELECT id FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        // Save the note
        const result = db.prepare(`
      INSERT INTO investigation_notes (
        incident_id,
        analyst,
        note
      )
      VALUES (?, ?, ?)
    `).run(id, analyst, note.trim());

        // Retrieve the newly created note
        const newNote = db.prepare(`
      SELECT * FROM investigation_notes
      WHERE id = ?
    `).get(result.lastInsertRowid);

        res.status(201).json({
            success: true,
            message: "Investigation note added successfully.",
            note: newNote,
        });

    } catch (error) {
        console.error("Error adding investigation note:", error);

        res.status(500).json({
            success: false,
            message: "Failed to add investigation note.",
        });
    }
});

// Get evidence review statuses for an incident
app.get("/api/incidents/:id/evidence", (req, res) => {
    try {
        const { id } = req.params;

        // Check whether the incident exists
        const incident = db.prepare(`
      SELECT id FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        // Retrieve evidence review statuses
        const evidence = db.prepare(`
      SELECT * FROM evidence_reviews
      WHERE incident_id = ?
      ORDER BY evidence_id ASC
    `).all(id);

        res.json({
            success: true,
            count: evidence.length,
            evidence,
        });

    } catch (error) {
        console.error("Error fetching evidence reviews:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch evidence reviews.",
        });
    }
});

// Update evidence review status
app.patch("/api/incidents/:id/evidence/:evidenceId", (req, res) => {
    try {
        const { id, evidenceId } = req.params;
        const { reviewed, analyst } = req.body;

        // Validate input
        if (typeof reviewed !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Reviewed must be true or false.",
            });
        }

        if (
            !["Jordan Lee", "Alex Morgan", "Sam Taylor"].includes(analyst)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid analyst selection.",
            });
        }

        // Check incident
        const incident = db.prepare(`
      SELECT id FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        // Insert or update the evidence review
        db.prepare(`
      INSERT INTO evidence_reviews (
        incident_id,
        evidence_id,
        reviewed,
        reviewed_by,
        reviewed_at
      )
      VALUES (?, ?, ?, ?, ?)

      ON CONFLICT(incident_id, evidence_id)
      DO UPDATE SET
        reviewed = excluded.reviewed,
        reviewed_by = excluded.reviewed_by,
        reviewed_at = excluded.reviewed_at
    `).run(
            id,
            evidenceId,
            reviewed ? 1 : 0,
            reviewed ? analyst : null,
            reviewed ? new Date().toISOString() : null
        );

        // Retrieve updated record
        const updatedEvidence = db.prepare(`
      SELECT * FROM evidence_reviews
      WHERE incident_id = ? AND evidence_id = ?
    `).get(id, evidenceId);

        res.json({
            success: true,
            message: "Evidence review updated successfully.",
            evidence: updatedEvidence,
        });

    } catch (error) {
        console.error("Error updating evidence review:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update evidence review.",
        });
    }
});

// Update incident status
app.patch("/api/incidents/:id/status", (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "New",
            "Under Investigation",
            "Resolved",
        ];

        // Validate the requested status
        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid incident status.",
            });
        }

        // Check whether the incident exists
        const incident = db.prepare(`
      SELECT * FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        // Update the database
        db.prepare(`
      UPDATE incidents
      SET status = ?
      WHERE id = ?
    `).run(status, id);

        // Retrieve the updated incident
        const updatedIncident = db.prepare(`
      SELECT * FROM incidents WHERE id = ?
    `).get(id);

        res.json({
            success: true,
            message: "Incident status updated successfully.",
            incident: updatedIncident,
        });

    } catch (error) {
        console.error("Error updating incident:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update incident status.",
        });
    }
});

// Assign an analyst to an incident
app.patch("/api/incidents/:id/assignment", (req, res) => {
    try {
        const { id } = req.params;
        const { analyst } = req.body;

        const allowedAnalysts = [
            "Unassigned",
            "Alex Morgan",
            "Jordan Lee",
            "Sam Taylor",
        ];

        if (!allowedAnalysts.includes(analyst)) {
            return res.status(400).json({
                success: false,
                message: "Invalid analyst selection.",
            });
        }

        const incident = db.prepare(`
      SELECT * FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        db.prepare(`
      UPDATE incidents
      SET assigned_analyst = ?
      WHERE id = ?
    `).run(analyst, id);

        const updatedIncident = db.prepare(`
      SELECT * FROM incidents WHERE id = ?
    `).get(id);

        res.json({
            success: true,
            message: "Analyst assigned successfully.",
            incident: updatedIncident,
        });

    } catch (error) {
        console.error("Error assigning analyst:", error);

        res.status(500).json({
            success: false,
            message: "Failed to assign analyst.",
        });
    }
});

// Update incident verdict
app.patch("/api/incidents/:id/verdict", (req, res) => {
    try {
        const { id } = req.params;
        const { verdict, verdictReason } = req.body;

        // Validate verdict
        if (typeof verdict !== "string" || !verdict.trim()) {
            return res.status(400).json({
                success: false,
                message: "A verdict is required.",
            });
        }

        if (
            verdictReason !== undefined &&
            typeof verdictReason !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid verdict justification.",
            });
        }

        // Check whether incident exists
        const incident = db.prepare(`
      SELECT id FROM incidents WHERE id = ?
    `).get(id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: "Incident not found.",
            });
        }

        // Update verdict
        db.prepare(`
      UPDATE incidents
      SET verdict = ?, verdict_reason = ?
      WHERE id = ?
    `).run(
            verdict.trim(),
            verdictReason?.trim() || null,
            id
        );

        // Retrieve updated incident
        const updatedIncident = db.prepare(`
      SELECT * FROM incidents WHERE id = ?
    `).get(id);

        res.json({
            success: true,
            message: "Incident verdict updated successfully.",
            incident: updatedIncident,
        });

    } catch (error) {
        console.error("Error updating incident verdict:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update incident verdict.",
        });
    }
});


// Get all alerts
app.get("/api/alerts", (req, res) => {
    try {
        const alerts = db.prepare(`
            SELECT *
            FROM alerts
            ORDER BY detected_at DESC
        `).all();

        res.json({
            success: true,
            count: alerts.length,
            alerts,
        });

    } catch (error) {
        console.error("Error fetching alerts:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch alerts.",
        });
    }
});


// Get a single alert by ID
app.get("/api/alerts/:id", (req, res) => {
    try {
        const alert = db.prepare(`
            SELECT *
            FROM alerts
            WHERE id = ?
        `).get(req.params.id);

        if (!alert) {
            return res.status(404).json({
                success: false,
                message: "Alert not found.",
            });
        }

        res.json({
            success: true,
            alert,
        });

    } catch (error) {
        console.error("Error fetching alert:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch alert.",
        });
    }
});


// Create a new alert
app.post("/api/alerts", (req, res) => {
    try {
        const {
            title,
            description,
            category,
            severity,
            status = "New",
            source = "CyberLab Detection Engine",
            endpoint_id = null,
            telemetry_event_id = null,
            technique = null,
            assigned_analyst = "Unassigned",
            detected_at = new Date().toISOString(),
        } = req.body;

        const allowedSeverities = [
            "Critical",
            "High",
            "Medium",
            "Low",
            "Informational",
        ];

        if (!title || !category || !severity) {
            return res.status(400).json({
                success: false,
                message: "Title, category, and severity are required.",
            });
        }

        if (!allowedSeverities.includes(severity)) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert severity.",
            });
        }

        const year = new Date().getFullYear();

        const lastAlert = db.prepare(`
            SELECT MAX(CAST(SUBSTR(id, 10) AS INTEGER)) AS lastNumber
            FROM alerts
            WHERE id LIKE ?
        `).get(`ALT-${year}-%`);

        const nextNumber = (lastAlert.lastNumber || 0) + 1;
        const id = `ALT-${year}-${String(nextNumber).padStart(3, "0")}`;

        db.prepare(`
            INSERT INTO alerts (
                id,
                title,
                description,
                category,
                severity,
                status,
                source,
                endpoint_id,
                telemetry_event_id,
                technique,
                assigned_analyst,
                detected_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            id,
            title,
            description,
            category,
            severity,
            status,
            source,
            endpoint_id,
            telemetry_event_id,
            technique,
            assigned_analyst,
            detected_at
        );

        const alert = db.prepare(`
            SELECT * FROM alerts WHERE id = ?
        `).get(id);

        res.status(201).json({
            success: true,
            message: "Alert created successfully.",
            alert,
        });

    } catch (error) {
        console.error("Error creating alert:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create alert.",
        });
    }
});


// Update alert status
app.patch("/api/alerts/:id/status", (req, res) => {
    try {
        const { status } = req.body;

        const allowedStatuses = [
            "New",
            "In Progress",
            "Resolved",
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert status.",
            });
        }

        const result = db.prepare(`
            UPDATE alerts
            SET
                status = ?,
                updated_at = CURRENT_TIMESTAMP,
                resolved_at = CASE
                    WHEN ? = 'Resolved' THEN CURRENT_TIMESTAMP
                    ELSE NULL
                END
            WHERE id = ?
        `).run(status, status, req.params.id);

        if (result.changes === 0) {
            return res.status(404).json({
                success: false,
                message: "Alert not found.",
            });
        }

        const alert = db.prepare(`
            SELECT * FROM alerts WHERE id = ?
        `).get(req.params.id);

        res.json({
            success: true,
            message: "Alert status updated successfully.",
            alert,
        });

    } catch (error) {
        console.error("Error updating alert status:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update alert status.",
        });
    }
});


// Assign alert to an analyst
app.patch("/api/alerts/:id/assign", (req, res) => {
    try {
        const { assigned_analyst } = req.body;

        if (
            typeof assigned_analyst !== "string" ||
            !assigned_analyst.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid analyst name is required.",
            });
        }

        const result = db.prepare(`
            UPDATE alerts
            SET
                assigned_analyst = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(assigned_analyst.trim(), req.params.id);

        if (result.changes === 0) {
            return res.status(404).json({
                success: false,
                message: "Alert not found.",
            });
        }

        const alert = db.prepare(`
            SELECT * FROM alerts WHERE id = ?
        `).get(req.params.id);

        res.json({
            success: true,
            message: "Analyst assigned successfully.",
            alert,
        });

    } catch (error) {
        console.error("Error assigning alert:", error);

        res.status(500).json({
            success: false,
            message: "Failed to assign analyst.",
        });
    }
});


// Get network activity
app.get("/api/network-activity", (req, res) => {
    try {
        const {
            search,
            protocol,
            action,
            severity,
            endpoint_id,
            from,
            to,
            page = 1,
            limit = 50
        } = req.query;

        const conditions = [];
        const params = [];

        if (search) {
            conditions.push(`(
                nc.source_ip LIKE ?
                OR nc.destination_ip LIKE ?
                OR nc.domain LIKE ?
                OR nc.process_name LIKE ?
            )`);

            const term = `%${search}%`;
            params.push(term, term, term, term);
        }

        if (protocol) {
            conditions.push("nc.protocol = ?");
            params.push(protocol);
        }

        if (action) {
            conditions.push("nc.action = ?");
            params.push(action);
        }

        if (severity) {
            conditions.push("nc.severity = ?");
            params.push(severity);
        }

        if (endpoint_id) {
            conditions.push("nc.endpoint_id = ?");
            params.push(endpoint_id);
        }

        if (from) {
            conditions.push("nc.event_time >= ?");
            params.push(from);
        }

        if (to) {
            conditions.push("nc.event_time <= ?");
            params.push(to);
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const currentPage = Math.max(1, parseInt(page, 10) || 1);
        const pageLimit = Math.min(
            100,
            Math.max(1, parseInt(limit, 10) || 50)
        );

        const offset = (currentPage - 1) * pageLimit;

        const connections = db.prepare(`
            SELECT
                nc.*,
                e.hostname
            FROM network_connections nc
            LEFT JOIN endpoints e
                ON nc.endpoint_id = e.id
            ${where}
            ORDER BY nc.event_time DESC
            LIMIT ? OFFSET ?
        `).all(...params, pageLimit, offset);

        const stats = db.prepare(`
            SELECT
                COUNT(*) AS totalConnections,

                SUM(
                    CASE WHEN action = 'Blocked'
                    THEN 1 ELSE 0 END
                ) AS blockedConnections,

                COUNT(DISTINCT source_ip) AS uniqueSources,

                COUNT(DISTINCT destination_ip) AS uniqueDestinations,

                COALESCE(
                    SUM(bytes_sent + bytes_received), 0
                ) AS totalBytes

            FROM network_connections nc
            ${where}
        `).get(...params);

        const total = db.prepare(`
            SELECT COUNT(*) AS total
            FROM network_connections nc
            ${where}
        `).get(...params).total;

        res.json({
            success: true,
            count: connections.length,
            total,
            page: currentPage,
            limit: pageLimit,
            pages: Math.ceil(total / pageLimit),
            stats,
            connections
        });

    } catch (error) {
        console.error("Error fetching network activity:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch network activity."
        });
    }
});

// Record a network connection
app.post("/api/network-activity", (req, res) => {
    try {
        const {
            endpoint_id = null,
            source_ip,
            source_port = null,
            destination_ip,
            destination_port = null,
            protocol,
            direction = "Outbound",
            action = "Allowed",
            severity = "Informational",
            bytes_sent = 0,
            bytes_received = 0,
            process_name = null,
            domain = null,
            event_time = new Date().toISOString()
        } = req.body;

        const allowedProtocols = [
            "TCP", "UDP", "ICMP", "DNS", "HTTP", "HTTPS"
        ];

        const allowedDirections = [
            "Inbound", "Outbound", "Internal"
        ];

        const allowedActions = ["Allowed", "Blocked"];

        const allowedSeverities = [
            "Critical", "High", "Medium", "Low", "Informational"
        ];

        if (!source_ip || !destination_ip || !protocol) {
            return res.status(400).json({
                success: false,
                message: "Source IP, destination IP and protocol are required."
            });
        }

        if (!allowedProtocols.includes(protocol)) {
            return res.status(400).json({
                success: false,
                message: "Invalid protocol."
            });
        }

        if (!allowedDirections.includes(direction)) {
            return res.status(400).json({
                success: false,
                message: "Invalid traffic direction."
            });
        }

        if (!allowedActions.includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid network action."
            });
        }

        if (!allowedSeverities.includes(severity)) {
            return res.status(400).json({
                success: false,
                message: "Invalid severity."
            });
        }

        if (
            !Number.isInteger(bytes_sent) ||
            bytes_sent < 0 ||
            !Number.isInteger(bytes_received) ||
            bytes_received < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid traffic byte counts."
            });
        }

        const result = db.prepare(`
            INSERT INTO network_connections (
                endpoint_id,
                source_ip,
                source_port,
                destination_ip,
                destination_port,
                protocol,
                direction,
                action,
                severity,
                bytes_sent,
                bytes_received,
                process_name,
                domain,
                event_time
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            endpoint_id,
            source_ip,
            source_port,
            destination_ip,
            destination_port,
            protocol,
            direction,
            action,
            severity,
            bytes_sent,
            bytes_received,
            process_name,
            domain,
            event_time
        );

        const connection = db.prepare(`
            SELECT * FROM network_connections
            WHERE id = ?
        `).get(result.lastInsertRowid);

        res.status(201).json({
            success: true,
            message: "Network connection recorded successfully.",
            connection
        });

    } catch (error) {
        console.error("Error recording network connection:", error);

        res.status(500).json({
            success: false,
            message: "Failed to record network connection."
        });
    }
});


// Generate simulated network traffic
app.post("/api/network-activity/simulate", (req, res) => {
    try {
        const requestedCount = Number(req.body?.count ?? 20);

        if (
            !Number.isInteger(requestedCount) ||
            requestedCount < 1 ||
            requestedCount > 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Count must be between 1 and 50."
            });
        }

        // Reuse real endpoint IDs when available.
        const endpoints = db.prepare(`
            SELECT id FROM endpoints
        `).all();

        const endpointIds = endpoints.map(endpoint => endpoint.id);

        // These are simulated scenarios, not real network observations.
        const scenarios = [
            {
                source_ip: "192.168.10.101",
                destination_ip: "198.51.100.10",
                source_port: 51021,
                destination_port: 443,
                protocol: "HTTPS",
                direction: "Outbound",
                action: "Allowed",
                severity: "Informational",
                process_name: "chrome.exe",
                domain: "updates.example.com",
                bytes_sent: 1840,
                bytes_received: 24560
            },
            {
                source_ip: "192.168.10.102",
                destination_ip: "192.0.2.53",
                source_port: 52110,
                destination_port: 53,
                protocol: "DNS",
                direction: "Outbound",
                action: "Allowed",
                severity: "Informational",
                process_name: "svchost.exe",
                domain: "example.com",
                bytes_sent: 85,
                bytes_received: 210
            },
            {
                source_ip: "192.168.10.103",
                destination_ip: "192.168.10.20",
                source_port: 50234,
                destination_port: 445,
                protocol: "TCP",
                direction: "Internal",
                action: "Allowed",
                severity: "Low",
                process_name: "System",
                domain: null,
                bytes_sent: 12000,
                bytes_received: 84000
            },
            {
                source_ip: "192.168.10.104",
                destination_ip: "198.51.100.25",
                source_port: 53321,
                destination_port: 3389,
                protocol: "TCP",
                direction: "Outbound",
                action: "Blocked",
                severity: "High",
                process_name: "mstsc.exe",
                domain: null,
                bytes_sent: 320,
                bytes_received: 0
            },
            {
                source_ip: "192.168.10.101",
                destination_ip: "203.0.113.45",
                source_port: 54112,
                destination_port: 22,
                protocol: "TCP",
                direction: "Outbound",
                action: "Blocked",
                severity: "High",
                process_name: "ssh.exe",
                domain: null,
                bytes_sent: 450,
                bytes_received: 0
            },
            {
                source_ip: "192.168.10.105",
                destination_ip: "203.0.113.80",
                source_port: 55001,
                destination_port: 80,
                protocol: "HTTP",
                direction: "Outbound",
                action: "Allowed",
                severity: "Low",
                process_name: "msedge.exe",
                domain: "www.example.net",
                bytes_sent: 2100,
                bytes_received: 12500
            },
            {
                source_ip: "192.168.10.102",
                destination_ip: "192.168.10.1",
                source_port: 55120,
                destination_port: 0,
                protocol: "ICMP",
                direction: "Internal",
                action: "Allowed",
                severity: "Informational",
                process_name: "ping.exe",
                domain: null,
                bytes_sent: 64,
                bytes_received: 64
            },
            {
                source_ip: "192.168.10.103",
                destination_ip: "203.0.113.90",
                source_port: 56001,
                destination_port: 4444,
                protocol: "TCP",
                direction: "Outbound",
                action: "Blocked",
                severity: "Critical",
                process_name: "suspicious.exe",
                domain: "unknown.example.org",
                bytes_sent: 900,
                bytes_received: 0
            },
            {
                source_ip: "192.168.10.104",
                destination_ip: "198.51.100.40",
                source_port: 57001,
                destination_port: 8443,
                protocol: "TCP",
                direction: "Outbound",
                action: "Blocked",
                severity: "Medium",
                process_name: "powershell.exe",
                domain: null,
                bytes_sent: 1600,
                bytes_received: 0
            },
            {
                source_ip: "192.168.10.105",
                destination_ip: "192.0.2.53",
                source_port: 58001,
                destination_port: 53,
                protocol: "DNS",
                direction: "Outbound",
                action: "Allowed",
                severity: "Informational",
                process_name: "svchost.exe",
                domain: "portal.example.org",
                bytes_sent: 90,
                bytes_received: 240
            },
            {
                source_ip: "192.168.10.101",
                destination_ip: "198.51.100.55",
                source_port: 59001,
                destination_port: 443,
                protocol: "HTTPS",
                direction: "Outbound",
                action: "Allowed",
                severity: "Informational",
                process_name: "firefox.exe",
                domain: "docs.example.com",
                bytes_sent: 3200,
                bytes_received: 48200
            },
            {
                source_ip: "192.168.10.103",
                destination_ip: "203.0.113.90",
                source_port: 56002,
                destination_port: 4444,
                protocol: "TCP",
                direction: "Outbound",
                action: "Blocked",
                severity: "Critical",
                process_name: "suspicious.exe",
                domain: "unknown.example.org",
                bytes_sent: 920,
                bytes_received: 0
            }
        ];

        const insertConnection = db.prepare(`
            INSERT INTO network_connections (
                endpoint_id,
                source_ip,
                source_port,
                destination_ip,
                destination_port,
                protocol,
                direction,
                action,
                severity,
                bytes_sent,
                bytes_received,
                process_name,
                domain,
                event_time,
                source
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const generatedIds = [];

        const generateBatch = db.transaction(() => {
            for (let i = 0; i < requestedCount; i++) {
                const scenario = scenarios[i % scenarios.length];

                const endpointId = endpointIds.length
                    ? endpointIds[i % endpointIds.length]
                    : null;

                // Spread simulated events across the last 24 hours.
                const hoursAgo = Math.floor(Math.random() * 24);
                const minutesAgo = Math.floor(Math.random() * 60);

                const eventTime = new Date(
                    Date.now() -
                    hoursAgo * 60 * 60 * 1000 -
                    minutesAgo * 60 * 1000
                ).toISOString();

                const sourcePort =
                    scenario.source_port + Math.floor(Math.random() * 100);

                const bytesSent = Math.max(
                    0,
                    scenario.bytes_sent + Math.floor(Math.random() * 500)
                );

                const bytesReceived = Math.max(
                    0,
                    scenario.bytes_received + Math.floor(Math.random() * 2000)
                );

                const result = insertConnection.run(
                    endpointId,
                    scenario.source_ip,
                    sourcePort,
                    scenario.destination_ip,
                    scenario.destination_port,
                    scenario.protocol,
                    scenario.direction,
                    scenario.action,
                    scenario.severity,
                    bytesSent,
                    bytesReceived,
                    scenario.process_name,
                    scenario.domain,
                    eventTime,
                    "CyberLab Traffic Simulator"
                );

                generatedIds.push(result.lastInsertRowid);
            }
        });

        generateBatch();

        res.status(201).json({
            success: true,
            message: "Simulated network traffic generated successfully.",
            generated: generatedIds.length,
            connectionIds: generatedIds,
            endpointAssociations: endpointIds.length
        });

    } catch (error) {
        console.error("Error generating simulated traffic:", error);

        res.status(500).json({
            success: false,
            message: "Failed to generate simulated network traffic."
        });
    }
});


// Get correlated causality data
app.get("/api/causality", (req, res) => {
    try {
        const {
            endpoint_id,
            severity,
            type,
            search,
            from,
            to
        } = req.query;

        const nodes = [];
        const edges = [];
        const endpointNodes = new Map();

        function addEndpoint(endpoint) {
            if (!endpoint || !endpoint.id) return;

            const nodeId = `endpoint:${endpoint.id}`;

            if (!endpointNodes.has(nodeId)) {
                endpointNodes.set(nodeId, {
                    id: nodeId,
                    type: "endpoint",
                    label: endpoint.hostname,
                    hostname: endpoint.hostname,
                    ip_address: endpoint.ip_address,
                    status: endpoint.status,
                    severity: "Informational"
                });
            }

            return nodeId;
        }

        function matches(record) {
            if (endpoint_id && record.endpoint_id !== endpoint_id) {
                return false;
            }

            if (severity && record.severity !== severity) {
                return false;
            }

            if (from && record.timestamp < from) {
                return false;
            }

            if (to && record.timestamp > to) {
                return false;
            }

            if (search) {
                const searchable = [
                    record.label,
                    record.summary,
                    record.hostname,
                    record.source_ip,
                    record.destination_ip,
                    record.process_name,
                    record.domain
                ].filter(Boolean).join(" ").toLowerCase();

                if (!searchable.includes(search.toLowerCase())) {
                    return false;
                }
            }

            return true;
        }

        const endpoints = db.prepare(`
            SELECT id, hostname, ip_address, status
            FROM endpoints
            ORDER BY hostname ASC
        `).all();

        const endpointMap = new Map(
            endpoints.map(endpoint => [endpoint.id, endpoint])
        );

        // Telemetry events
        if (!type || type === "telemetry") {
            const telemetry = db.prepare(`
                SELECT
                    t.*,
                    e.hostname,
                    e.ip_address
                FROM telemetry_events t
                LEFT JOIN endpoints e ON t.endpoint_id = e.id
                ORDER BY t.event_time DESC
                LIMIT 500
            `).all();

            telemetry.forEach(event => {
                let eventData = {};

                try {
                    eventData = JSON.parse(event.event_data || "{}");
                } catch {
                    eventData = { raw: event.event_data };
                }

                const record = {
                    id: `telemetry:${event.id}`,
                    type: "telemetry",
                    label: event.event_type,
                    summary: event.category,
                    timestamp: event.event_time,
                    severity: event.severity,
                    endpoint_id: event.endpoint_id,
                    hostname: event.hostname,
                    details: eventData
                };

                if (!matches(record)) return;

                nodes.push(record);

                const endpointNodeId = addEndpoint(
                    endpointMap.get(event.endpoint_id)
                );

                if (endpointNodeId) {
                    edges.push({
                        id: `${endpointNodeId}->${record.id}`,
                        source: endpointNodeId,
                        target: record.id,
                        relationship: "generated"
                    });
                }
            });
        }

        // Network connections
        if (!type || type === "network") {
            const connections = db.prepare(`
                SELECT
                    n.*,
                    e.hostname,
                    e.ip_address
                FROM network_connections n
                LEFT JOIN endpoints e ON n.endpoint_id = e.id
                ORDER BY n.event_time DESC
                LIMIT 500
            `).all();

            connections.forEach(connection => {
                const record = {
                    id: `network:${connection.id}`,
                    type: "network",
                    label: `${connection.source_ip} → ${connection.destination_ip}`,
                    summary: `${connection.protocol} / ${connection.action}`,
                    timestamp: connection.event_time,
                    severity: connection.severity,
                    endpoint_id: connection.endpoint_id,
                    hostname: connection.hostname,
                    source_ip: connection.source_ip,
                    destination_ip: connection.destination_ip,
                    process_name: connection.process_name,
                    domain: connection.domain,
                    details: {
                        source_port: connection.source_port,
                        destination_port: connection.destination_port,
                        protocol: connection.protocol,
                        direction: connection.direction,
                        action: connection.action,
                        bytes_sent: connection.bytes_sent,
                        bytes_received: connection.bytes_received,
                        domain: connection.domain,
                        process_name: connection.process_name
                    }
                };

                if (!matches(record)) return;

                nodes.push(record);

                const endpointNodeId = addEndpoint(
                    endpointMap.get(connection.endpoint_id)
                );

                if (endpointNodeId) {
                    edges.push({
                        id: `${endpointNodeId}->${record.id}`,
                        source: endpointNodeId,
                        target: record.id,
                        relationship: "communicated"
                    });
                }
            });
        }

        // Alerts
        if (!type || type === "alert") {
            const alerts = db.prepare(`
                SELECT
                    a.*,
                    e.hostname
                FROM alerts a
                LEFT JOIN endpoints e ON a.endpoint_id = e.id
                ORDER BY a.detected_at DESC
                LIMIT 500
            `).all();

            alerts.forEach(alert => {
                const record = {
                    id: `alert:${alert.id}`,
                    type: "alert",
                    label: alert.title,
                    summary: alert.category,
                    timestamp: alert.detected_at,
                    severity: alert.severity,
                    endpoint_id: alert.endpoint_id,
                    hostname: alert.hostname,
                    details: {
                        description: alert.description,
                        status: alert.status,
                        technique: alert.technique,
                        assigned_analyst: alert.assigned_analyst
                    }
                };

                if (!matches(record)) return;

                nodes.push(record);

                const endpointNodeId = addEndpoint(
                    endpointMap.get(alert.endpoint_id)
                );

                if (endpointNodeId) {
                    edges.push({
                        id: `${endpointNodeId}->${record.id}`,
                        source: endpointNodeId,
                        target: record.id,
                        relationship: "triggered"
                    });
                }

                // This relationship is backed by the actual foreign key.
                if (alert.telemetry_event_id !== null) {
                    const telemetryNodeId =
                        `telemetry:${alert.telemetry_event_id}`;

                    if (nodes.some(node => node.id === telemetryNodeId)) {
                        edges.push({
                            id: `${telemetryNodeId}->${record.id}`,
                            source: telemetryNodeId,
                            target: record.id,
                            relationship: "detected as"
                        });
                    }
                }
            });
        }

        // Incidents associated with endpoints by hostname
        if (!type || type === "incident") {
            const incidents = db.prepare(`
                SELECT
                    i.*,
                    e.id AS endpoint_id,
                    e.hostname
                FROM incidents i
                LEFT JOIN endpoints e
                    ON LOWER(i.host) = LOWER(e.hostname)
                ORDER BY i.created_at DESC
                LIMIT 500
            `).all();

            incidents.forEach(incident => {
                const record = {
                    id: `incident:${incident.id}`,
                    type: "incident",
                    label: incident.name,
                    summary: incident.technique,
                    timestamp: incident.created_at,
                    severity: incident.severity,
                    endpoint_id: incident.endpoint_id,
                    hostname: incident.hostname || incident.host,
                    details: {
                        status: incident.status,
                        username: incident.username,
                        assigned_analyst: incident.assigned_analyst,
                        verdict: incident.verdict,
                        verdict_reason: incident.verdict_reason
                    }
                };

                if (!matches(record)) return;

                nodes.push(record);

                const endpointNodeId = addEndpoint(
                    endpointMap.get(incident.endpoint_id)
                );

                if (endpointNodeId) {
                    edges.push({
                        id: `${endpointNodeId}->${record.id}`,
                        source: endpointNodeId,
                        target: record.id,
                        relationship: "investigated as"
                    });
                }
            });
        }

        nodes.push(...endpointNodes.values());

        // Sort all activity chronologically
        nodes.sort((a, b) => {
            if (a.type === "endpoint") return -1;
            if (b.type === "endpoint") return 1;

            return new Date(b.timestamp) - new Date(a.timestamp);
        });

        const activityNodes = nodes.filter(
            node => node.type !== "endpoint"
        );

        const stats = {
            totalNodes: activityNodes.length,
            totalRelationships: edges.length,
            endpoints: endpointNodes.size,
            telemetryEvents: activityNodes.filter(
                node => node.type === "telemetry"
            ).length,
            networkConnections: activityNodes.filter(
                node => node.type === "network"
            ).length,
            alerts: activityNodes.filter(
                node => node.type === "alert"
            ).length,
            incidents: activityNodes.filter(
                node => node.type === "incident"
            ).length,
            criticalEvents: activityNodes.filter(
                node => node.severity === "Critical"
            ).length
        };

        res.json({
            success: true,
            stats,
            nodes,
            edges,
            endpoints
        });

    } catch (error) {
        console.error("Causality API error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve causality data."
        });
    }
});


const XQL_DATASETS = {
    alerts: [
        "id", "title", "description", "category", "severity",
        "status", "source", "endpoint_id", "telemetry_event_id",
        "technique", "assigned_analyst", "detected_at",
        "created_at", "updated_at", "resolved_at"
    ],
    endpoints: [
        "id", "hostname", "ip_address", "operating_system",
        "logged_in_user", "status", "risk_level", "last_seen",
        "created_at", "pre_isolation_status"
    ],
    incidents: [
        "id", "name", "host", "username", "severity", "status",
        "time", "technique", "assigned_analyst", "verdict",
        "verdict_reason", "created_at"
    ],
    telemetry_events: [
        "id", "endpoint_id", "event_type", "category",
        "severity", "source", "event_time", "event_data",
        "created_at"
    ],
    network_connections: [
        "id", "endpoint_id", "source_ip", "source_port",
        "destination_ip", "destination_port", "protocol",
        "direction", "action", "severity", "bytes_sent",
        "bytes_received", "process_name", "domain",
        "event_time", "source", "created_at"
    ]
};

// Execute a controlled XQL-inspired query
app.post("/api/xql/query", (req, res) => {
    const startedAt = performance.now();

    try {
        const { query } = req.body;

        if (typeof query !== "string" || !query.trim()) {
            return res.status(400).json({
                success: false,
                message: "A query is required."
            });
        }

        if (query.length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Query is too long. Maximum length is 5000 characters."
            });
        }

        const lines = query
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line && !line.startsWith("//"))
            .map(line => line.startsWith("|")
                ? line.slice(1).trim()
                : line
            );

        if (!lines.length) {
            return res.status(400).json({
                success: false,
                message: "The query is empty."
            });
        }

        let dataset = null;
        let selectedFields = null;
        let sortField = null;
        let sortDirection = "DESC";
        let rowLimit = 100;

        const filters = [];
        const parameters = [];

        function parseValue(rawValue) {
            const value = rawValue.trim();

            if (
                (value.startsWith('"') && value.endsWith('"')) ||
                (value.startsWith("'") && value.endsWith("'"))
            ) {
                return value.slice(1, -1);
            }

            if (value.toLowerCase() === "null") {
                return null;
            }

            if (value.toLowerCase() === "true") {
                return 1;
            }

            if (value.toLowerCase() === "false") {
                return 0;
            }

            if (/^-?\d+(\.\d+)?$/.test(value)) {
                return Number(value);
            }

            if (/^[a-zA-Z0-9_.-]+$/.test(value)) {
                return value;
            }

            throw new Error(
                `Invalid filter value: ${value}`
            );
        }

        for (const line of lines) {
            const datasetMatch = line.match(
                /^dataset\s*=?\s*([a-zA-Z_]+)$/i
            );

            if (datasetMatch) {
                if (dataset) {
                    throw new Error(
                        "Only one dataset can be queried at a time."
                    );
                }

                const requestedDataset =
                    datasetMatch[1].toLowerCase();

                if (!XQL_DATASETS[requestedDataset]) {
                    throw new Error(
                        `Unknown dataset: ${requestedDataset}`
                    );
                }

                dataset = requestedDataset;
                continue;
            }

            const filterMatch = line.match(
                /^filter\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+(contains|>=|<=|!=|=|>|<)\s+(.+)$/i
            );

            if (filterMatch) {
                if (!dataset) {
                    throw new Error(
                        "Declare a dataset before using filter."
                    );
                }

                const field = filterMatch[1];
                const operator = filterMatch[2].toLowerCase();
                const value = parseValue(filterMatch[3]);

                if (!XQL_DATASETS[dataset].includes(field)) {
                    throw new Error(
                        `Unknown field "${field}" in ${dataset}.`
                    );
                }

                if (operator === "contains") {
                    if (value === null) {
                        throw new Error(
                            "The contains operator requires a text value."
                        );
                    }

                    filters.push(
                        `CAST(${field} AS TEXT) LIKE ? ESCAPE '\\'`
                    );

                    const escapedValue = String(value)
                        .replace(/\\/g, "\\\\")
                        .replace(/%/g, "\\%")
                        .replace(/_/g, "\\_");

                    parameters.push(`%${escapedValue}%`);
                } else if (value === null) {
                    if (operator !== "=" && operator !== "!=") {
                        throw new Error(
                            "NULL supports only = and != comparisons."
                        );
                    }

                    filters.push(
                        `${field} IS ${operator === "!=" ? "NOT " : ""}NULL`
                    );
                } else {
                    filters.push(`${field} ${operator} ?`);
                    parameters.push(value);
                }

                continue;
            }

            const fieldsMatch = line.match(
                /^fields\s+(.+)$/i
            );

            if (fieldsMatch) {
                if (!dataset) {
                    throw new Error(
                        "Declare a dataset before selecting fields."
                    );
                }

                const fields = fieldsMatch[1]
                    .split(",")
                    .map(field => field.trim());

                if (!fields.length || fields.some(field => !field)) {
                    throw new Error("Invalid fields declaration.");
                }

                for (const field of fields) {
                    if (!XQL_DATASETS[dataset].includes(field)) {
                        throw new Error(
                            `Unknown field "${field}" in ${dataset}.`
                        );
                    }
                }

                selectedFields = [...new Set(fields)];
                continue;
            }

            const sortMatch = line.match(
                /^sort\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(asc|desc))?$/i
            );

            if (sortMatch) {
                if (!dataset) {
                    throw new Error(
                        "Declare a dataset before sorting."
                    );
                }

                sortField = sortMatch[1];
                sortDirection = (
                    sortMatch[2] || "desc"
                ).toUpperCase();

                if (!XQL_DATASETS[dataset].includes(sortField)) {
                    throw new Error(
                        `Unknown sort field "${sortField}".`
                    );
                }

                continue;
            }

            const limitMatch = line.match(
                /^limit\s+(\d+)$/i
            );

            if (limitMatch) {
                rowLimit = Number(limitMatch[1]);

                if (rowLimit < 1 || rowLimit > 500) {
                    throw new Error(
                        "Limit must be between 1 and 500."
                    );
                }

                continue;
            }

            throw new Error(
                `Unrecognized query command: ${line}`
            );
        }

        if (!dataset) {
            throw new Error(
                "Missing dataset. Start with: dataset = alerts"
            );
        }

        const fields = selectedFields || XQL_DATASETS[dataset];

        const selectClause = fields.join(", ");

        const whereClause = filters.length
            ? `WHERE ${filters.join(" AND ")}`
            : "";

        const orderClause = sortField
            ? `ORDER BY ${sortField} ${sortDirection}`
            : "";

        const sql = `
            SELECT ${selectClause}
            FROM ${dataset}
            ${whereClause}
            ${orderClause}
            LIMIT ?
        `;

        const rows = db.prepare(sql).all(
            ...parameters,
            rowLimit
        );

        res.json({
            success: true,
            dataset,
            columns: fields,
            rows,
            rowCount: rows.length,
            limit: rowLimit,
            executionTime: Number(
                (performance.now() - startedAt).toFixed(2)
            )
        });

    } catch (error) {
        console.error("XQL query error:", error);

        res.status(400).json({
            success: false,
            message: error.message || "Query execution failed."
        });
    }
});


// ==========================================
// PLAYBOOKS API
// ==========================================

// Get all playbooks with their steps and execution counts
app.get("/api/playbooks", (req, res) => {
    try {
        const playbooks = db.prepare(`
            SELECT
                p.*,
                COUNT(DISTINCT s.id) AS step_count,
                COUNT(DISTINCT x.id) AS execution_count
            FROM playbooks p
            LEFT JOIN playbook_steps s
                ON p.id = s.playbook_id
            LEFT JOIN playbook_executions x
                ON p.id = x.playbook_id
            GROUP BY p.id
            ORDER BY p.created_at ASC, p.id ASC
        `).all();

        const getSteps = db.prepare(`
            SELECT *
            FROM playbook_steps
            WHERE playbook_id = ?
            ORDER BY step_order ASC
        `);

        const result = playbooks.map(playbook => ({
            ...playbook,
            enabled: Boolean(playbook.enabled),
            steps: getSteps.all(playbook.id)
        }));

        res.json({
            success: true,
            count: result.length,
            playbooks: result
        });
    } catch (error) {
        console.error("Error fetching playbooks:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch playbooks."
        });
    }
});

// Get available test events
app.get("/api/playbooks/test-events", (req, res) => {
    try {
        const events = db.prepare(`
            SELECT
                id,
                title,
                event_type,
                severity,
                endpoint_id,
                description,
                event_data,
                created_at
            FROM playbook_test_events
            ORDER BY id ASC
        `).all();

        const parsedEvents = events.map(event => {
            let eventData = {};

            try {
                eventData = JSON.parse(event.event_data || "{}");
            } catch {
                eventData = {};
            }

            return {
                ...event,
                event_data: eventData
            };
        });

        res.json({
            success: true,
            count: parsedEvents.length,
            events: parsedEvents
        });
    } catch (error) {
        console.error("Error fetching playbook test events:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch test events."
        });
    }
});

// Enable or disable a playbook
app.patch("/api/playbooks/:id/status", (req, res) => {
    try {
        const { id } = req.params;
        const { enabled } = req.body;

        if (typeof enabled !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Enabled must be true or false."
            });
        }

        const playbook = db.prepare(`
            SELECT id FROM playbooks WHERE id = ?
        `).get(id);

        if (!playbook) {
            return res.status(404).json({
                success: false,
                message: "Playbook not found."
            });
        }

        db.prepare(`
            UPDATE playbooks
            SET enabled = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(enabled ? 1 : 0, id);

        const updatedPlaybook = db.prepare(`
            SELECT * FROM playbooks WHERE id = ?
        `).get(id);

        res.json({
            success: true,
            message: `Playbook ${enabled ? "enabled" : "disabled"} successfully.`,
            playbook: {
                ...updatedPlaybook,
                enabled: Boolean(updatedPlaybook.enabled)
            }
        });
    } catch (error) {
        console.error("Error updating playbook status:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update playbook status."
        });
    }
});

// Execute a playbook against a test event or manually
app.post("/api/playbooks/:id/execute", (req, res) => {
    try {
        const { id } = req.params;
        const { event_id = null, initiated_by = "Security Analyst" } = req.body;

        const playbook = db.prepare(`
            SELECT * FROM playbooks WHERE id = ?
        `).get(id);

        if (!playbook) {
            return res.status(404).json({
                success: false,
                message: "Playbook not found."
            });
        }

        if (!playbook.enabled) {
            return res.status(400).json({
                success: false,
                message: "This playbook is disabled."
            });
        }

        let testEvent = null;

        if (event_id) {
            testEvent = db.prepare(`
                SELECT * FROM playbook_test_events WHERE id = ?
            `).get(event_id);

            if (!testEvent) {
                return res.status(404).json({
                    success: false,
                    message: "Test event not found."
                });
            }

            if (testEvent.event_type !== playbook.trigger_type) {
                return res.status(400).json({
                    success: false,
                    message: "This event does not match the playbook trigger."
                });
            }
        }

        const steps = db.prepare(`
            SELECT *
            FROM playbook_steps
            WHERE playbook_id = ?
            ORDER BY step_order ASC
        `).all(id);

        if (!steps.length) {
            return res.status(400).json({
                success: false,
                message: "This playbook has no configured steps."
            });
        }

        const executionId =
            `PEX-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

        const startedAt = new Date();
        const completedAt = new Date(
            startedAt.getTime() + steps.length * 120
        );

        const simulatedResults = {
            collect_endpoint: "Endpoint information collected (simulated).",
            collect_process: "Process execution context collected (simulated).",
            assign_analyst: "Analyst assignment recorded (simulated).",
            create_note: "Investigation note recorded (simulated).",
            enrich_detection: "Detection context enriched (simulated).",
            collect_evidence: "Evidence collection completed (simulated).",
            simulate_isolation: "Endpoint isolation simulated. No endpoint state was changed.",
            review_authentication: "Authentication activity reviewed (simulated).",
            identify_account: "Account details identified (simulated).",
            escalate_alert: "Alert escalation recorded (simulated).",
            inspect_connection: "Network connection inspected (simulated).",
            review_destination: "Destination review completed (simulated).",
            simulate_block: "Network blocking simulated. No firewall rules were changed.",
            validate_severity: "Alert severity validated (simulated).",
            create_incident: "Incident creation simulated. No real incident was created.",
            notify_soc: "SOC notification recorded (simulated).",
            analyze_transfer: "Transfer volume analyzed (simulated).",
            inspect_destination: "Destination details inspected (simulated)."
        };

        const saveExecution = db.transaction(() => {
            db.prepare(`
                INSERT INTO playbook_executions (
                    id,
                    playbook_id,
                    trigger_source,
                    trigger_reference,
                    status,
                    initiated_by,
                    summary,
                    started_at,
                    completed_at,
                    duration_ms
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                executionId,
                id,
                testEvent ? "Test Event" : "Manual",
                testEvent ? testEvent.id : null,
                "Completed",
                initiated_by,
                `Successfully executed ${steps.length} simulated actions.`,
                startedAt.toISOString(),
                completedAt.toISOString(),
                steps.length * 120
            );

            const insertStep = db.prepare(`
                INSERT INTO playbook_execution_steps (
                    execution_id,
                    step_order,
                    step_name,
                    action_type,
                    status,
                    result,
                    started_at,
                    completed_at,
                    duration_ms
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            steps.forEach((step, index) => {
                const stepStart = new Date(
                    startedAt.getTime() + index * 120
                );

                const stepEnd = new Date(
                    stepStart.getTime() + 120
                );

                insertStep.run(
                    executionId,
                    step.step_order,
                    step.name,
                    step.action_type,
                    "Completed",
                    simulatedResults[step.action_type] ||
                        "Action completed (simulated).",
                    stepStart.toISOString(),
                    stepEnd.toISOString(),
                    120
                );
            });
        });

        saveExecution();

        const execution = db.prepare(`
            SELECT *
            FROM playbook_executions
            WHERE id = ?
        `).get(executionId);

        const executionSteps = db.prepare(`
            SELECT *
            FROM playbook_execution_steps
            WHERE execution_id = ?
            ORDER BY step_order ASC
        `).all(executionId);

        res.status(201).json({
            success: true,
            message: "Playbook executed successfully.",
            execution: {
                ...execution,
                steps: executionSteps
            }
        });
    } catch (error) {
        console.error("Playbook execution error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to execute playbook."
        });
    }
});

// Get execution history
app.get("/api/playbooks/executions", (req, res) => {
    try {
        const { playbook_id } = req.query;

        let executions;

        if (playbook_id) {
            executions = db.prepare(`
                SELECT
                    x.*,
                    p.name AS playbook_name,
                    p.category
                FROM playbook_executions x
                JOIN playbooks p ON x.playbook_id = p.id
                WHERE x.playbook_id = ?
                ORDER BY x.created_at DESC
            `).all(playbook_id);
        } else {
            executions = db.prepare(`
                SELECT
                    x.*,
                    p.name AS playbook_name,
                    p.category
                FROM playbook_executions x
                JOIN playbooks p ON x.playbook_id = p.id
                ORDER BY x.created_at DESC
            `).all();
        }

        res.json({
            success: true,
            count: executions.length,
            executions
        });
    } catch (error) {
        console.error("Error fetching playbook executions:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch execution history."
        });
    }
});

// Get one execution with all its step results
app.get("/api/playbooks/executions/:id", (req, res) => {
    try {
        const execution = db.prepare(`
            SELECT
                x.*,
                p.name AS playbook_name,
                p.category
            FROM playbook_executions x
            JOIN playbooks p ON x.playbook_id = p.id
            WHERE x.id = ?
        `).get(req.params.id);

        if (!execution) {
            return res.status(404).json({
                success: false,
                message: "Execution not found."
            });
        }

        const steps = db.prepare(`
            SELECT *
            FROM playbook_execution_steps
            WHERE execution_id = ?
            ORDER BY step_order ASC
        `).all(execution.id);

        res.json({
            success: true,
            execution: {
                ...execution,
                steps
            }
        });
    } catch (error) {
        console.error("Error fetching playbook execution:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch execution details."
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`CyberLab API running on http://localhost:${PORT}`);
});