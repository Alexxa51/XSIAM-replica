
import { useState } from "react";
import {
    Crosshair,
    Play,
    Search,
    ShieldAlert,
    Clock,
    Database,
    ChevronDown,
    ChevronRight,
    Plus,
    RotateCcw
} from "lucide-react";
import "./ThreatHunting.css";

const API_URL = "http://localhost:5000/api";

const hunts = [
    {
        id: "powershell",
        name: "Suspicious PowerShell Activity",
        description: "Identify telemetry containing PowerShell execution.",
        category: "Execution",
        severity: "High",
        dataset: "telemetry_events",
        query: `dataset = telemetry_events
| filter event_type contains "PowerShell"
| fields id, endpoint_id, event_type, category, severity, source, event_time, event_data
| sort event_time desc
| limit 100`
    },
    {
        id: "blocked-traffic",
        name: "Blocked Network Connections",
        description: "Investigate blocked outbound and inbound connections.",
        category: "Command and Control",
        severity: "Medium",
        dataset: "network_connections",
        query: `dataset = network_connections
| filter action = "Blocked"
| fields id, endpoint_id, source_ip, destination_ip, destination_port, protocol, severity, process_name, domain, event_time
| sort event_time desc
| limit 100`
    },
    {
        id: "large-transfers",
        name: "Large Data Transfers",
        description: "Find connections sending more than 10 KB.",
        category: "Exfiltration",
        severity: "High",
        dataset: "network_connections",
        query: `dataset = network_connections
| filter bytes_sent > 10000
| fields id, endpoint_id, source_ip, destination_ip, protocol, bytes_sent, bytes_received, process_name, domain, event_time
| sort bytes_sent desc
| limit 100`
    },
    {
        id: "high-risk-endpoints",
        name: "High Risk Endpoints",
        description: "Review endpoints currently marked High risk.",
        category: "Endpoint Security",
        severity: "High",
        dataset: "endpoints",
        query: `dataset = endpoints
| filter risk_level = "High"
| fields id, hostname, ip_address, operating_system, logged_in_user, status, risk_level, last_seen
| sort hostname asc
| limit 100`
    },
    {
        id: "critical-telemetry",
        name: "Critical Telemetry Events",
        description: "Review critical-severity endpoint telemetry.",
        category: "Defense Evasion",
        severity: "Critical",
        dataset: "telemetry_events",
        query: `dataset = telemetry_events
| filter severity = "Critical"
| fields id, endpoint_id, event_type, category, severity, source, event_time, event_data
| sort event_time desc
| limit 100`
    },
    {
        id: "suspicious-domains",
        name: "Network Domain Activity",
        description: "Review network connections associated with domains.",
        category: "Network Analysis",
        severity: "Medium",
        dataset: "network_connections",
        query: `dataset = network_connections
| filter domain != null
| fields id, endpoint_id, source_ip, destination_ip, domain, protocol, action, severity, process_name, event_time
| sort event_time desc
| limit 100`
    }
];

function formatValue(value) {
    if (value === null || value === undefined || value === "") {
        return "—";
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
}

function getSeverity(value) {
    const allowed = ["Critical", "High", "Medium", "Low", "Informational"];
    return allowed.includes(value) ? value : "Medium";
}

export default function ThreatHunting() {
    const [activeHunt, setActiveHunt] = useState(hunts[0]);
    const [query, setQuery] = useState(hunts[0].query);
    const [result, setResult] = useState(null);
    const [selectedRow, setSelectedRow] = useState(null);
    const [loading, setLoading] = useState(false);
    const [creatingAlert, setCreatingAlert] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function runHunt() {
        if (!query.trim()) {
            setError("Enter a query before running the hunt.");
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");
        setResult(null);
        setSelectedRow(null);

        try {
            const response = await fetch(`${API_URL}/xql/query`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ query })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Hunt execution failed.");
            }

            setResult(data);
        } catch (err) {
            setError(err.message || "Could not execute the hunt.");
        } finally {
            setLoading(false);
        }
    }

    function selectHunt(hunt) {
        setActiveHunt(hunt);
        setQuery(hunt.query);
        setResult(null);
        setSelectedRow(null);
        setError("");
        setMessage("");
    }

    async function createAlert(row) {
        if (!row || !["telemetry_events", "network_connections"].includes(result?.dataset)) {
            return;
        }

        setCreatingAlert(true);
        setError("");
        setMessage("");

        const isTelemetry = result.dataset === "telemetry_events";

        const endpointId = row.endpoint_id || null;
        const telemetryEventId = isTelemetry ? row.id : null;

        const title = `${activeHunt.name}: ${row.event_type || row.domain || row.destination_ip || "Suspicious activity"}`;

        const description = [
            `Finding generated from Threat Hunting.`,
            `Hunt: ${activeHunt.name}`,
            `Dataset: ${result.dataset}`,
            `Record ID: ${row.id}`,
            `Evidence: ${JSON.stringify(row, null, 2)}`
        ].join("\n");

        try {
            const response = await fetch(`${API_URL}/alerts`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    title,
                    description,
                    category: activeHunt.category,
                    severity: getSeverity(row.severity || activeHunt.severity),
                    source: "CyberLab Threat Hunting",
                    endpoint_id: endpointId,
                    telemetry_event_id: telemetryEventId,
                    detected_at: row.event_time || new Date().toISOString()
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not create alert.");
            }

            setMessage(`Alert ${data.alert.id} created successfully.`);
        } catch (err) {
            setError(err.message || "Could not create alert.");
        } finally {
            setCreatingAlert(false);
        }
    }

    const isPromotable =
        result &&
        ["telemetry_events", "network_connections"].includes(result.dataset);

    return (
        <div className="threat-page">
            <div className="page-heading threat-heading">
                <div>
                    <span className="eyebrow">INVESTIGATION</span>
                    <h1>Threat Hunting</h1>
                    <p>
                        Proactively search your environment for suspicious
                        activity and potential threats.
                    </p>
                </div>

                <div className="threat-engine-status">
                    <span className="threat-status-dot" />
                    XQL Engine Connected
                </div>
            </div>

            <div className="threat-stats">
                <div className="panel threat-stat">
                    <div className="threat-stat-icon">
                        <Crosshair size={18} />
                    </div>
                    <span>Available Hunts</span>
                    <strong>{hunts.length}</strong>
                    <small>Built-in hunt library</small>
                </div>

                <div className="panel threat-stat">
                    <div className="threat-stat-icon">
                        <Database size={18} />
                    </div>
                    <span>Data Sources</span>
                    <strong>5</strong>
                    <small>Connected datasets</small>
                </div>

                <div className="panel threat-stat">
                    <div className="threat-stat-icon">
                        <Search size={18} />
                    </div>
                    <span>Records Returned</span>
                    <strong>{result ? result.rowCount.toLocaleString() : "—"}</strong>
                    <small>{result ? "Latest hunt results" : "Run a hunt to begin"}</small>
                </div>

                <div className="panel threat-stat">
                    <div className="threat-stat-icon">
                        <Clock size={18} />
                    </div>
                    <span>Execution Time</span>
                    <strong>{result ? `${result.executionTime} ms` : "—"}</strong>
                    <small>{result ? "Latest execution" : "No execution yet"}</small>
                </div>
            </div>

            <div className="threat-layout">
                <aside className="panel threat-library">
                    <div className="threat-section-heading">
                        <div>
                            <span className="eyebrow">HUNT LIBRARY</span>
                            <h2>Detection Hunts</h2>
                        </div>
                        <span className="threat-count">{hunts.length}</span>
                    </div>

                    <div className="threat-hunt-list">
                        {hunts.map(hunt => (
                            <button
                                key={hunt.id}
                                className={`threat-hunt-item ${activeHunt.id === hunt.id ? "active" : ""}`}
                                onClick={() => selectHunt(hunt)}
                            >
                                <div className="threat-hunt-item-top">
                                    <strong>{hunt.name}</strong>
                                    <ChevronRight size={15} />
                                </div>
                                <span>{hunt.description}</span>
                                <div className="threat-hunt-meta">
                                    <small>{hunt.category}</small>
                                    <small className={`threat-severity severity-${hunt.severity.toLowerCase()}`}>
                                        {hunt.severity}
                                    </small>
                                </div>
                            </button>
                        ))}
                    </div>
                </aside>

                <div className="threat-main">
                    <section className="panel threat-query-panel">
                        <div className="threat-section-heading">
                            <div>
                                <span className="eyebrow">HUNT WORKSPACE</span>
                                <h2>{activeHunt.name}</h2>
                                <p>{activeHunt.description}</p>
                            </div>
                            <span className="threat-dataset-tag">
                                {activeHunt.dataset}
                            </span>
                        </div>

                        <textarea
                            className="threat-query-editor"
                            spellCheck="false"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                                    e.preventDefault();
                                    runHunt();
                                }
                            }}
                        />

                        <div className="threat-query-footer">
                            <span>Powered by CyberLab XQL</span>
                            <span>Ctrl + Enter to execute</span>
                        </div>

                        <div className="threat-query-actions">
                            <button
                                className="threat-run-button"
                                onClick={runHunt}
                                disabled={loading || !query.trim()}
                            >
                                {loading ? (
                                    <>
                                        <RotateCcw className="threat-spinner" size={15} />
                                        Hunting...
                                    </>
                                ) : (
                                    <>
                                        <Play size={15} fill="currentColor" />
                                        Run Hunt
                                    </>
                                )}
                            </button>

                            <button
                                className="threat-reset-button"
                                onClick={() => {
                                    setQuery(activeHunt.query);
                                    setError("");
                                    setMessage("");
                                }}
                            >
                                <RotateCcw size={14} />
                                Reset Query
                            </button>
                        </div>

                        {error && (
                            <div className="threat-feedback error">
                                <ShieldAlert size={15} />
                                {error}
                            </div>
                        )}

                        {message && (
                            <div className="threat-feedback success">
                                <ShieldAlert size={15} />
                                {message}
                            </div>
                        )}
                    </section>

                    <section className="panel threat-results-panel">
                        <div className="threat-results-heading">
                            <div>
                                <h2>Hunt Results</h2>
                                <p>
                                    {result
                                        ? `${result.rowCount.toLocaleString()} matching records`
                                        : "Execute a hunt to inspect matching records."}
                                </p>
                            </div>

                            {result && (
                                <span className="threat-result-dataset">
                                    {result.dataset}
                                </span>
                            )}
                        </div>

                        {!result ? (
                            <div className="threat-empty">
                                <Search size={28} />
                                <strong>Waiting for hunt execution</strong>
                                <span>Choose a hunt and run it to inspect your data.</span>
                            </div>
                        ) : result.rows.length === 0 ? (
                            <div className="threat-empty">
                                <Search size={28} />
                                <strong>No matching activity found</strong>
                                <span>This hunt returned no records. Try another hunt or adjust the query.</span>
                            </div>
                        ) : (
                            <>
                                <div className="threat-table-wrap">
                                    <table className="threat-table">
                                        <thead>
                                            <tr>
                                                <th>Details</th>
                                                {result.columns.map(column => (
                                                    <th key={column}>{column}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {result.rows.map((row, index) => (
                                                <tr
                                                    key={row.id ?? index}
                                                    className={selectedRow === index ? "selected" : ""}
                                                    onClick={() => setSelectedRow(
                                                        selectedRow === index ? null : index
                                                    )}
                                                >
                                                    <td>
                                                        {selectedRow === index
                                                            ? <ChevronDown size={15} />
                                                            : <ChevronRight size={15} />}
                                                    </td>
                                                    {result.columns.map(column => (
                                                        <td key={column} title={formatValue(row[column])}>
                                                            {formatValue(row[column])}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {selectedRow !== null && (
                                    <div className="threat-record-details">
                                        <div className="threat-record-heading">
                                            <div>
                                                <span className="eyebrow">SELECTED EVIDENCE</span>
                                                <h3>Record Details</h3>
                                            </div>

                                            {isPromotable && (
                                                <button
                                                    className="threat-create-alert"
                                                    onClick={() => createAlert(result.rows[selectedRow])}
                                                    disabled={creatingAlert}
                                                >
                                                    <Plus size={14} />
                                                    {creatingAlert ? "Creating..." : "Create Alert"}
                                                </button>
                                            )}
                                        </div>

                                        <pre>
                                            {JSON.stringify(result.rows[selectedRow], null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}
