
import { useEffect, useMemo, useState } from "react";

import {
    Search,
    Plus,
    RefreshCw,
    X,
    ArrowLeft,
    AlertTriangle,
    ShieldAlert,
    Clock,
    Monitor,
    UserRound,
    Crosshair,
    Activity,
} from "lucide-react";

const API_URL = "http://localhost:5000/api/alerts";

function formatDate(date) {
    if (!date) return "Unknown";

    return new Date(date).toLocaleString();
}

function severityClass(severity) {
    return severity?.toLowerCase() || "low";
}

function statusClass(status) {
    return status?.toLowerCase().replace(/\s+/g, "-") || "new";
}

function Alerts() {
    const [alerts, setAlerts] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [searchTerm, setSearchTerm] = useState("");
    const [severityFilter, setSeverityFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");

    const [selectedAlert, setSelectedAlert] = useState(null);

    const [showCreateForm, setShowCreateForm] = useState(false);

    const [assignedAnalyst, setAssignedAnalyst] = useState("");

    const [actionLoading, setActionLoading] = useState(false);

    const [newAlert, setNewAlert] = useState({
        title: "",
        description: "",
        category: "",
        severity: "Medium",
        source: "CyberLab Detection Engine",
        endpoint_id: "",
        technique: "",
    });

    // Fetch alerts
    async function fetchAlerts() {
        try {
            setError("");

            const response = await fetch(API_URL);

            if (!response.ok) {
                throw new Error("Failed to fetch alerts.");
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.message || "Could not load alerts.");
            }

            setAlerts(data.alerts);

            if (selectedAlert) {
                const updated = data.alerts.find(
                    alert => alert.id === selectedAlert.id
                );

                if (updated) {
                    setSelectedAlert(updated);
                    setAssignedAnalyst(
                        updated.assigned_analyst || ""
                    );
                }
            }

        } catch (err) {
            console.error("Alert loading error:", err);
            setError(err.message);

        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchAlerts();
    }, []);

    // Filter alerts
    const filteredAlerts = useMemo(() => {
        return alerts.filter(alert => {
            const search = searchTerm.toLowerCase();

            const matchesSearch =
                alert.id?.toLowerCase().includes(search) ||
                alert.title?.toLowerCase().includes(search) ||
                alert.category?.toLowerCase().includes(search) ||
                alert.endpoint_id?.toLowerCase().includes(search) ||
                alert.technique?.toLowerCase().includes(search) ||
                alert.assigned_analyst?.toLowerCase().includes(search);

            const matchesSeverity =
                severityFilter === "All" ||
                alert.severity === severityFilter;

            const matchesStatus =
                statusFilter === "All" ||
                alert.status === statusFilter;

            return (
                matchesSearch &&
                matchesSeverity &&
                matchesStatus
            );
        });
    }, [alerts, searchTerm, severityFilter, statusFilter]);

    // Alert statistics
    const stats = useMemo(() => ({
        total: alerts.length,

        critical: alerts.filter(
            alert => alert.severity === "Critical"
        ).length,

        high: alerts.filter(
            alert => alert.severity === "High"
        ).length,

        unresolved: alerts.filter(
            alert => alert.status !== "Resolved"
        ).length,
    }), [alerts]);

    // Update alert
    async function updateAlert(endpoint, body) {
        try {
            setActionLoading(true);
            setError("");
            setNotice("");

            const response = await fetch(
                `${API_URL}/${selectedAlert.id}/${endpoint}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(body),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Alert update failed."
                );
            }

            setAlerts(previous =>
                previous.map(alert =>
                    alert.id === data.alert.id
                        ? data.alert
                        : alert
                )
            );

            setSelectedAlert(data.alert);

            setNotice(data.message);

        } catch (err) {
            console.error("Alert update error:", err);
            setError(err.message);

        } finally {
            setActionLoading(false);
        }
    }

    // Change alert status
    function handleStatusChange(status) {
        updateAlert("status", { status });
    }

    // Assign analyst
    function handleAssignAnalyst() {
        if (!assignedAnalyst.trim()) return;

        updateAlert("assign", {
            assigned_analyst: assignedAnalyst.trim(),
        });
    }

    // Create alert
    async function handleCreateAlert(e) {
        e.preventDefault();

        try {
            setActionLoading(true);
            setError("");
            setNotice("");

            const payload = {
                ...newAlert,
                endpoint_id: newAlert.endpoint_id.trim() || null,
                technique: newAlert.technique.trim() || null,
            };

            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to create alert."
                );
            }

            setAlerts(previous => [
                data.alert,
                ...previous,
            ]);

            setSelectedAlert(data.alert);

            setAssignedAnalyst(
                data.alert.assigned_analyst || ""
            );

            setShowCreateForm(false);

            setNewAlert({
                title: "",
                description: "",
                category: "",
                severity: "Medium",
                source: "CyberLab Detection Engine",
                endpoint_id: "",
                technique: "",
            });

            setNotice("Alert created successfully.");

        } catch (err) {
            console.error("Alert creation error:", err);
            setError(err.message);

        } finally {
            setActionLoading(false);
        }
    }

    // Loading state
    if (loading) {
        return (
            <div className="alerts-loading">
                <Activity size={20} />
                Loading security alerts...
            </div>
        );
    }

    // Alert details view
    if (selectedAlert) {
        return (
            <div className="alerts-page">

                <button
                    className="alerts-back-button"
                    onClick={() => {
                        setSelectedAlert(null);
                        setError("");
                        setNotice("");
                    }}
                >
                    <ArrowLeft size={16} />
                    Back to Alerts
                </button>

                <div className="alerts-detail-header">
                    <div>
                        <span className="alerts-eyebrow">
                            ALERT INVESTIGATION
                        </span>

                        <h1>{selectedAlert.title}</h1>

                        <p>{selectedAlert.id}</p>
                    </div>

                    <span className={`alert-severity ${severityClass(selectedAlert.severity)}`}>
                        <span className="severity-dot"></span>
                        {selectedAlert.severity}
                    </span>
                </div>

                {error && (
                    <div className="alerts-message error">
                        {error}
                    </div>
                )}

                {notice && (
                    <div className="alerts-message success">
                        {notice}
                    </div>
                )}

                <div className="alerts-detail-grid">

                    <div className="alerts-detail-card">

                        <h3>Alert Information</h3>

                        <div className="alert-detail-row">
                            <span>Description</span>
                            <p>
                                {selectedAlert.description || "No description available."}
                            </p>
                        </div>

                        <div className="alert-detail-row">
                            <span>Category</span>
                            <p>{selectedAlert.category}</p>
                        </div>

                        <div className="alert-detail-row">
                            <span>Detection Source</span>
                            <p>{selectedAlert.source}</p>
                        </div>

                        <div className="alert-detail-row">
                            <span>Detected At</span>
                            <p>{formatDate(selectedAlert.detected_at)}</p>
                        </div>

                        <div className="alert-detail-row">
                            <span>Last Updated</span>
                            <p>{formatDate(selectedAlert.updated_at)}</p>
                        </div>

                    </div>

                    <div className="alerts-detail-card">

                        <h3>Technical Context</h3>

                        <div className="alert-detail-row">
                            <span>
                                <Monitor size={13} />
                                Endpoint
                            </span>
                            <p>{selectedAlert.endpoint_id || "Not associated"}</p>
                        </div>

                        <div className="alert-detail-row">
                            <span>
                                <Crosshair size={13} />
                                MITRE ATT&CK
                            </span>
                            <p>{selectedAlert.technique || "Not specified"}</p>
                        </div>

                        <div className="alert-detail-row">
                            <span>Telemetry Event</span>
                            <p>{selectedAlert.telemetry_event_id || "Not linked"}</p>
                        </div>

                        <div className="alert-detail-row">
                            <span>Alert ID</span>
                            <p>{selectedAlert.id}</p>
                        </div>

                    </div>

                </div>

                <div className="alerts-detail-card alerts-workflow">

                    <h3>Investigation Workflow</h3>

                    <div className="alert-workflow-field">
                        <label>Alert Status</label>

                        <select
                            value={selectedAlert.status}
                            onChange={e => handleStatusChange(e.target.value)}
                            disabled={actionLoading}
                        >
                            <option value="New">New</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                        </select>
                    </div>

                    <div className="alert-workflow-field">
                        <label>Assigned Analyst</label>

                        <div className="alert-assign-control">
                            <input
                                type="text"
                                value={assignedAnalyst}
                                onChange={e => setAssignedAnalyst(e.target.value)}
                                placeholder="Enter analyst name..."
                            />

                            <button
                                className="alerts-primary-button"
                                onClick={handleAssignAnalyst}
                                disabled={actionLoading || !assignedAnalyst.trim()}
                            >
                                <UserRound size={14} />
                                Assign
                            </button>
                        </div>
                    </div>

                    {selectedAlert.resolved_at && (
                        <div className="alert-resolved-info">
                            Resolved at: {formatDate(selectedAlert.resolved_at)}
                        </div>
                    )}

                </div>

            </div>
        );
    }

    return (
        <div className="alerts-page">

            {/* Page Header */}
            <div className="alerts-page-header">

                <div>
                    <span className="alerts-eyebrow">
                        SECURITY OPERATIONS
                    </span>

                    <h1>Security Alerts</h1>

                    <p>
                        Monitor, investigate and manage security detections.
                    </p>
                </div>

                <div className="alerts-header-actions">

                    <button
                        className="alerts-secondary-button"
                        onClick={fetchAlerts}
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>

                    <button
                        className="alerts-primary-button"
                        onClick={() => setShowCreateForm(true)}
                    >
                        <Plus size={16} />
                        Create Alert
                    </button>

                </div>

            </div>

            {/* Messages */}
            {error && (
                <div className="alerts-message error">
                    {error}
                </div>
            )}

            {notice && (
                <div className="alerts-message success">
                    {notice}
                </div>
            )}

            {/* Statistics */}
            <div className="alerts-stats">

                <div className="alerts-stat-card">
                    <div className="alerts-stat-icon total">
                        <ShieldAlert size={18} />
                    </div>
                    <span>Total Alerts</span>
                    <h2>{stats.total}</h2>
                </div>

                <div className="alerts-stat-card">
                    <div className="alerts-stat-icon critical">
                        <AlertTriangle size={18} />
                    </div>
                    <span>Critical Alerts</span>
                    <h2>{stats.critical}</h2>
                </div>

                <div className="alerts-stat-card">
                    <div className="alerts-stat-icon high">
                        <AlertTriangle size={18} />
                    </div>
                    <span>High Severity</span>
                    <h2>{stats.high}</h2>
                </div>

                <div className="alerts-stat-card">
                    <div className="alerts-stat-icon unresolved">
                        <Clock size={18} />
                    </div>
                    <span>Unresolved</span>
                    <h2>{stats.unresolved}</h2>
                </div>

            </div>

            {/* Filters */}
            <div className="alerts-toolbar">

                <div className="alerts-search">
                    <Search size={16} />

                    <input
                        type="text"
                        placeholder="Search alerts, endpoints, techniques..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>

                <select
                    value={severityFilter}
                    onChange={e => setSeverityFilter(e.target.value)}
                >
                    <option value="All">All Severities</option>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                    <option value="Informational">Informational</option>
                </select>

                <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                >
                    <option value="All">All Statuses</option>
                    <option value="New">New</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                </select>

            </div>

            {/* Alert Table */}
            <div className="alerts-table-container">

                <div className="alerts-table-heading">
                    <h3>Detected Alerts</h3>

                    <span>
                        Showing {filteredAlerts.length} of {alerts.length} alerts
                    </span>
                </div>

                <div className="alerts-table-scroll">

                    <table className="alerts-table">

                        <thead>
                            <tr>
                                <th>ALERT</th>
                                <th>SEVERITY</th>
                                <th>ENDPOINT</th>
                                <th>STATUS</th>
                                <th>ASSIGNED ANALYST</th>
                                <th>DETECTED</th>
                            </tr>
                        </thead>

                        <tbody>

                            {filteredAlerts.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="alerts-empty">
                                        {alerts.length === 0
                                            ? "No security alerts detected."
                                            : "No alerts match your search or filters."
                                        }
                                    </td>
                                </tr>
                            ) : (

                                filteredAlerts.map(alert => (

                                    <tr
                                        key={alert.id}
                                        onClick={() => {
                                            setSelectedAlert(alert);
                                            setAssignedAnalyst(
                                                alert.assigned_analyst || ""
                                            );
                                            setError("");
                                            setNotice("");
                                        }}
                                    >

                                        <td>
                                            <div className="alert-table-title">
                                                <strong>{alert.title}</strong>
                                                <span>
                                                    {alert.id} · {alert.category}
                                                </span>
                                            </div>
                                        </td>

                                        <td>
                                            <span className={`alert-severity ${severityClass(alert.severity)}`}>
                                                <span className="severity-dot"></span>
                                                {alert.severity}
                                            </span>
                                        </td>

                                        <td>
                                            {alert.endpoint_id || "—"}
                                        </td>

                                        <td>
                                            <span className={`alert-status ${statusClass(alert.status)}`}>
                                                {alert.status}
                                            </span>
                                        </td>

                                        <td>
                                            {alert.assigned_analyst || "Unassigned"}
                                        </td>

                                        <td className="alert-time">
                                            {formatDate(alert.detected_at)}
                                        </td>

                                    </tr>

                                ))
                            )}

                        </tbody>

                    </table>

                </div>

            </div>

            {/* Create Alert Modal */}
            {showCreateForm && (

                <div className="alerts-modal-overlay">

                    <div className="alerts-modal">

                        <div className="alerts-modal-header">

                            <div>
                                <span className="alerts-eyebrow">
                                    DETECTION MANAGEMENT
                                </span>

                                <h2>Create Security Alert</h2>
                            </div>

                            <button
                                onClick={() => setShowCreateForm(false)}
                                className="alerts-close-button"
                                aria-label="Close form"
                            >
                                <X size={19} />
                            </button>

                        </div>

                        <form onSubmit={handleCreateAlert}>

                            <div className="alerts-form-group">
                                <label>Alert Title *</label>

                                <input
                                    type="text"
                                    required
                                    value={newAlert.title}
                                    onChange={e => setNewAlert({
                                        ...newAlert,
                                        title: e.target.value,
                                    })}
                                    placeholder="e.g. Suspicious PowerShell Execution"
                                />
                            </div>

                            <div className="alerts-form-group">
                                <label>Description</label>

                                <textarea
                                    rows="3"
                                    value={newAlert.description}
                                    onChange={e => setNewAlert({
                                        ...newAlert,
                                        description: e.target.value,
                                    })}
                                    placeholder="Describe the detected activity..."
                                />
                            </div>

                            <div className="alerts-form-grid">

                                <div className="alerts-form-group">
                                    <label>Category *</label>

                                    <input
                                        type="text"
                                        required
                                        value={newAlert.category}
                                        onChange={e => setNewAlert({
                                            ...newAlert,
                                            category: e.target.value,
                                        })}
                                        placeholder="e.g. Execution"
                                    />
                                </div>

                                <div className="alerts-form-group">
                                    <label>Severity *</label>

                                    <select
                                        value={newAlert.severity}
                                        onChange={e => setNewAlert({
                                            ...newAlert,
                                            severity: e.target.value,
                                        })}
                                    >
                                        <option value="Critical">Critical</option>
                                        <option value="High">High</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Low">Low</option>
                                        <option value="Informational">Informational</option>
                                    </select>
                                </div>

                                <div className="alerts-form-group">
                                    <label>Detection Source</label>

                                    <input
                                        type="text"
                                        value={newAlert.source}
                                        onChange={e => setNewAlert({
                                            ...newAlert,
                                            source: e.target.value,
                                        })}
                                    />
                                </div>

                                <div className="alerts-form-group">
                                    <label>Endpoint ID</label>

                                    <input
                                        type="text"
                                        value={newAlert.endpoint_id}
                                        onChange={e => setNewAlert({
                                            ...newAlert,
                                            endpoint_id: e.target.value,
                                        })}
                                        placeholder="Optional"
                                    />
                                </div>

                                <div className="alerts-form-group">
                                    <label>MITRE ATT&CK Technique</label>

                                    <input
                                        type="text"
                                        value={newAlert.technique}
                                        onChange={e => setNewAlert({
                                            ...newAlert,
                                            technique: e.target.value,
                                        })}
                                        placeholder="e.g. T1059.001"
                                    />
                                </div>

                            </div>

                            <div className="alerts-modal-actions">

                                <button
                                    type="button"
                                    className="alerts-secondary-button"
                                    onClick={() => setShowCreateForm(false)}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="alerts-primary-button"
                                    disabled={actionLoading}
                                >
                                    <Plus size={15} />
                                    {actionLoading ? "Creating..." : "Create Alert"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            )}

        </div>
    );
}

export default Alerts;
