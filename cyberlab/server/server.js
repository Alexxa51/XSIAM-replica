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


// Start server
app.listen(PORT, () => {
    console.log(`CyberLab API running on http://localhost:${PORT}`);
});