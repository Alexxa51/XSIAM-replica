
import { useState } from "react";
import {
    Play,
    RotateCcw,
    Trash2,
    Clock,
    Database,
    Search,
    ChevronDown,
    ChevronRight,
    Copy,
    Terminal
} from "lucide-react";
import "./XQLExplorer.css";

const API_URL = "http://localhost:5000/api/xql/query";

const examples = [
    {
        name: "Critical Alerts",
        description: "Find all critical alerts.",
        query: `dataset = alerts
| filter severity = "Critical"
| fields id, title, category, severity, status, detected_at
| sort detected_at desc
| limit 100`
    },
    {
        name: "Suspicious Network Traffic",
        description: "Find blocked network connections.",
        query: `dataset = network_connections
| filter action = "Blocked"
| fields id, source_ip, destination_ip, destination_port, protocol, severity, process_name, event_time
| sort event_time desc
| limit 100`
    },
    {
        name: "PowerShell Activity",
        description: "Search telemetry for PowerShell.",
        query: `dataset = telemetry_events
| filter event_type contains "PowerShell"
| fields id, endpoint_id, event_type, category, severity, event_time
| sort event_time desc
| limit 100`
    },
    {
        name: "High Risk Endpoints",
        description: "Find high and critical risk devices.",
        query: `dataset = endpoints
| filter risk_level = "High"
| fields id, hostname, ip_address, operating_system, status, risk_level
| sort hostname asc
| limit 100`
    },
    {
        name: "Open Incidents",
        description: "Find incidents still under investigation.",
        query: `dataset = incidents
| filter status = "Under Investigation"
| fields id, name, host, username, severity, status, assigned_analyst
| sort created_at desc
| limit 100`
    },
    {
        name: "Large Network Transfers",
        description: "Find connections transferring over 10 KB.",
        query: `dataset = network_connections
| filter bytes_sent > 10000
| fields id, source_ip, destination_ip, protocol, bytes_sent, bytes_received, process_name
| sort bytes_sent desc
| limit 100`
    }
];

function formatCell(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString();
}

export default function XQLExplorer() {
    const [query, setQuery] = useState(examples[0].query);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [selectedRow, setSelectedRow] = useState(null);
    const [history, setHistory] = useState(() => {
        try {
            return JSON.parse(
                localStorage.getItem("cyberlab-xql-history") || "[]"
            );
        } catch {
            return [];
        }
    });
    const [showHistory, setShowHistory] = useState(false);
    const [showExamples, setShowExamples] = useState(true);

    async function runQuery() {
        if (!query.trim()) {
            setError("Enter a query before running it.");
            return;
        }

        setLoading(true);
        setError("");
        setResult(null);
        setSelectedRow(null);

        try {
            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ query })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Query execution failed."
                );
            }

            setResult(data);

            setHistory(previous => {
                const updated = [
                    {
                        query,
                        dataset: data.dataset,
                        timestamp: new Date().toISOString(),
                        rowCount: data.rowCount
                    },
                    ...previous.filter(item => item.query !== query)
                ].slice(0, 20);

                localStorage.setItem(
                    "cyberlab-xql-history",
                    JSON.stringify(updated)
                );

                return updated;
            });

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function loadQuery(value) {
        setQuery(value);
        setError("");
        setShowExamples(false);
    }

    function clearQuery() {
        setQuery("");
        setResult(null);
        setError("");
        setSelectedRow(null);
    }

    function clearHistory() {
        localStorage.removeItem("cyberlab-xql-history");
        setHistory([]);
    }

    async function copyQuery() {
        try {
            await navigator.clipboard.writeText(query);
        } catch {
            setError("Could not copy the query.");
        }
    }

    return (
        <div className="xql-page">

            <div className="page-heading xql-heading">
                <div>
                    <span className="eyebrow">
                        INVESTIGATION
                    </span>
                    <h1>XQL Explorer</h1>
                    <p>
                        Query and investigate security data across
                        your CyberLab environment.
                    </p>
                </div>

                <div className="xql-heading-status">
                    <span className="xql-status-dot" />
                    Query Engine Ready
                </div>
            </div>

            <div className="xql-workspace">

                <div className="xql-main">

                    <div className="panel xql-editor-panel">

                        <div className="xql-panel-header">
                            <div className="xql-editor-title">
                                <Terminal size={16} />
                                <strong>Query Editor</strong>
                                <span>CyberLab XQL</span>
                            </div>

                            <div className="xql-editor-actions">
                                <button
                                    title="Copy query"
                                    onClick={copyQuery}
                                >
                                    <Copy size={14} />
                                </button>

                                <button
                                    title="Clear query"
                                    onClick={clearQuery}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>

                        <div className="xql-editor">
                            <div className="xql-line-numbers">
                                {query.split("\n").map((_, index) => (
                                    <span key={index}>
                                        {index + 1}
                                    </span>
                                ))}
                            </div>

                            <textarea
                                spellCheck="false"
                                value={query}
                                onChange={e => setQuery(e.target.value)}
                                onKeyDown={e => {
                                    if (
                                        e.key === "Enter" &&
                                        (e.ctrlKey || e.metaKey)
                                    ) {
                                        e.preventDefault();
                                        runQuery();
                                    }

                                    if (e.key === "Tab") {
                                        e.preventDefault();

                                        const start = e.target.selectionStart;
                                        const end = e.target.selectionEnd;

                                        const updated =
                                            query.substring(0, start) +
                                            "    " +
                                            query.substring(end);

                                        setQuery(updated);

                                        requestAnimationFrame(() => {
                                            e.target.selectionStart =
                                                e.target.selectionEnd =
                                                start + 4;
                                        });
                                    }
                                }}
                                placeholder="dataset = alerts&#10;| filter severity = &quot;Critical&quot;"
                            />
                        </div>

                        <div className="xql-editor-footer">
                            <span>
                                Ctrl + Enter to execute
                            </span>

                            <span>
                                {query.length} characters
                            </span>
                        </div>

                        <div className="xql-run-bar">
                            <button
                                className="xql-run-button"
                                onClick={runQuery}
                                disabled={loading || !query.trim()}
                            >
                                {loading ? (
                                    <>
                                        <RotateCcw
                                            size={15}
                                            className="xql-spinner"
                                        />
                                        Executing...
                                    </>
                                ) : (
                                    <>
                                        <Play size={15} fill="currentColor" />
                                        Run Query
                                    </>
                                )}
                            </button>

                            <button
                                className="xql-secondary-button"
                                onClick={() => {
                                    setShowExamples(!showExamples);
                                    setShowHistory(false);
                                }}
                            >
                                <Database size={15} />
                                Examples
                            </button>

                            <button
                                className="xql-secondary-button"
                                onClick={() => {
                                    setShowHistory(!showHistory);
                                    setShowExamples(false);
                                }}
                            >
                                <Clock size={15} />
                                History ({history.length})
                            </button>
                        </div>

                        {error && (
                            <div className="xql-error">
                                <strong>Query Error</strong>
                                <span>{error}</span>
                            </div>
                        )}

                        {showExamples && (
                            <div className="xql-library">
                                <div className="xql-library-heading">
                                    <strong>Example Queries</strong>
                                    <span>Choose a query to load</span>
                                </div>

                                <div className="xql-example-grid">
                                    {examples.map(example => (
                                        <button
                                            key={example.name}
                                            className="xql-example"
                                            onClick={() =>
                                                loadQuery(example.query)
                                            }
                                        >
                                            <strong>{example.name}</strong>
                                            <span>
                                                {example.description}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {showHistory && (
                            <div className="xql-library">
                                <div className="xql-library-heading">
                                    <strong>Query History</strong>

                                    {history.length > 0 && (
                                        <button onClick={clearHistory}>
                                            Clear History
                                        </button>
                                    )}
                                </div>

                                {history.length === 0 ? (
                                    <p className="xql-empty">
                                        No previous queries yet.
                                    </p>
                                ) : (
                                    <div className="xql-history-list">
                                        {history.map((item, index) => (
                                            <button
                                                key={`${item.timestamp}-${index}`}
                                                onClick={() =>
                                                    loadQuery(item.query)
                                                }
                                            >
                                                <div>
                                                    <strong>
                                                        {item.dataset}
                                                    </strong>
                                                    <span>
                                                        {item.rowCount} rows
                                                        {" · "}
                                                        {new Date(
                                                            item.timestamp
                                                        ).toLocaleString()}
                                                    </span>
                                                </div>

                                                <code>
                                                    {item.query.split("\n")[0]}
                                                </code>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="panel xql-results-panel">

                        <div className="xql-results-header">
                            <div>
                                <h2>Query Results</h2>
                                <p>
                                    {result
                                        ? `${formatNumber(result.rowCount)} records returned`
                                        : "Execute a query to view results"}
                                </p>
                            </div>

                            {result && (
                                <div className="xql-execution-info">
                                    <span>
                                        <Clock size={13} />
                                        {result.executionTime} ms
                                    </span>
                                    <span>
                                        Dataset: {result.dataset}
                                    </span>
                                </div>
                            )}
                        </div>

                        {!result ? (
                            <div className="xql-results-empty">
                                <Search size={28} />
                                <strong>No query results</strong>
                                <span>
                                    Run a query to explore your security data.
                                </span>
                            </div>
                        ) : result.rows.length === 0 ? (
                            <div className="xql-results-empty">
                                <Search size={28} />
                                <strong>No matching records</strong>
                                <span>
                                    Try changing your filters or selecting
                                    another dataset.
                                </span>
                            </div>
                        ) : (
                            <div className="xql-table-scroll">
                                <table className="xql-results-table">
                                    <thead>
                                        <tr>
                                            <th className="xql-expand-column">
                                                Details
                                            </th>

                                            {result.columns.map(column => (
                                                <th key={column}>
                                                    {column}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {result.rows.map((row, index) => (
                                            <tr
                                                key={row.id ?? index}
                                                className={
                                                    selectedRow === index
                                                        ? "selected"
                                                        : ""
                                                }
                                                onClick={() =>
                                                    setSelectedRow(
                                                        selectedRow === index
                                                            ? null
                                                            : index
                                                    )
                                                }
                                            >
                                                <td>
                                                    {selectedRow === index ? (
                                                        <ChevronDown size={15} />
                                                    ) : (
                                                        <ChevronRight size={15} />
                                                    )}
                                                </td>

                                                {result.columns.map(column => (
                                                    <td
                                                        key={column}
                                                        title={formatCell(
                                                            row[column]
                                                        )}
                                                    >
                                                        {formatCell(row[column])}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {selectedRow !== null && (
                                    <div className="xql-row-details">
                                        <div>
                                            <strong>Record Details</strong>
                                            <button
                                                onClick={() =>
                                                    setSelectedRow(null)
                                                }
                                            >
                                                Close
                                            </button>
                                        </div>

                                        <pre>
                                            {JSON.stringify(
                                                result.rows[selectedRow],
                                                null,
                                                2
                                            )}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        )}

                        {result && (
                            <div className="xql-results-footer">
                                Showing {result.rowCount} of up to{" "}
                                {result.limit} requested records.
                            </div>
                        )}
                    </div>
                </div>

                <aside className="xql-sidebar">

                    <div className="panel xql-info-panel">
                        <div className="xql-sidebar-heading">
                            <Database size={16} />
                            <strong>Available Datasets</strong>
                        </div>

                        {[
                            ["alerts", "Security detections"],
                            ["endpoints", "Device inventory"],
                            ["incidents", "Security investigations"],
                            ["telemetry_events", "Endpoint telemetry"],
                            ["network_connections", "Network traffic"]
                        ].map(([name, description]) => (
                            <div className="xql-dataset" key={name}>
                                <code>{name}</code>
                                <span>{description}</span>
                            </div>
                        ))}
                    </div>

                    <div className="panel xql-info-panel">
                        <div className="xql-sidebar-heading">
                            <Terminal size={16} />
                            <strong>Query Commands</strong>
                        </div>

                        {[
                            ["dataset", "Choose a data source"],
                            ["filter", "Filter records"],
                            ["fields", "Select columns"],
                            ["sort", "Sort results"],
                            ["limit", "Limit result count"]
                        ].map(([command, description]) => (
                            <div className="xql-command" key={command}>
                                <code>{command}</code>
                                <span>{description}</span>
                            </div>
                        ))}
                    </div>

                    <div className="panel xql-info-panel xql-tip-panel">
                        <strong>Analyst Tip</strong>
                        <p>
                            Start broad, then narrow your investigation
                            with multiple filters. Each filter command
                            adds another condition.
                        </p>
                    </div>

                </aside>
            </div>
        </div>
    );
}
