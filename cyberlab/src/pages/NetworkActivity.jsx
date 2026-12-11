
import { useEffect, useMemo, useState } from "react";
import {
    Activity,
    ArrowDownLeft,
    ArrowUpRight,
    Ban,
    CheckCircle2,
    Clock,
    Database,
    Globe,
    Network,
    Play,
    RefreshCw,
    Search,
    ShieldAlert,
    X,
} from "lucide-react";

import "./NetworkActivity.css";

const API_URL = "http://localhost:5000/api/network-activity";

function formatBytes(bytes = 0) {
    if (!bytes) return "0 B";

    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(
        Math.floor(Math.log(bytes) / Math.log(1024)),
        units.length - 1
    );

    return `${(bytes / Math.pow(1024, index)).toFixed(1)} ${units[index]}`;
}

function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleString();
}

function NetworkActivity() {
    const [connections, setConnections] = useState([]);
    const [stats, setStats] = useState({});
    const [selectedConnection, setSelectedConnection] = useState(null);

    const [search, setSearch] = useState("");
    const [protocol, setProtocol] = useState("");
    const [action, setAction] = useState("");
    const [severity, setSeverity] = useState("");

    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [generating, setGenerating] = useState(false);
    const [generationMessage, setGenerationMessage] = useState("");

    async function fetchConnections() {
        try {
            setLoading(true);
            setError("");

            const params = new URLSearchParams({
                page: String(page),
                limit: "50",
            });

            if (search.trim()) params.set("search", search.trim());
            if (protocol) params.set("protocol", protocol);
            if (action) params.set("action", action);
            if (severity) params.set("severity", severity);

            const response = await fetch(`${API_URL}?${params}`);

            if (!response.ok) {
                throw new Error(`Server returned ${response.status}`);
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.message || "Failed to load network activity.");
            }

            setConnections(data.connections || []);
            setStats(data.stats || {});
            setPages(data.pages || 0);

        } catch (err) {
            console.error("Network activity error:", err);
            setError(err.message || "Could not load network activity.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchConnections();
    }, [page, search, protocol, action, severity]);

    function handleFilterChange(setter) {
        return (event) => {
            setter(event.target.value);
            setPage(1);
        };
    }

    const statCards = useMemo(() => [
        {
            label: "Total Connections",
            value: stats.totalConnections ?? 0,
            icon: Network,
            color: "blue",
        },
        {
            label: "Blocked Connections",
            value: stats.blockedConnections ?? 0,
            icon: Ban,
            color: "red",
        },
        {
            label: "Unique Source IPs",
            value: stats.uniqueSources ?? 0,
            icon: ArrowUpRight,
            color: "green",
        },
        {
            label: "Unique Destinations",
            value: stats.uniqueDestinations ?? 0,
            icon: Globe,
            color: "orange",
        },
    ], [stats]);

    async function handleGenerateTraffic() {
        try {
            setGenerating(true);
            setGenerationMessage("");
            setError("");

            const response = await fetch(`${API_URL}/simulate`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    count: 20,
                }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to generate network traffic."
                );
            }

            setGenerationMessage(
                `Successfully generated ${data.generated} network events.`
            );

            if (page === 1) {
                await fetchConnections();
            } else {
                setPage(1);
            }

        } catch (err) {
            console.error("Traffic generation error:", err);
            setError(err.message || "Could not generate network traffic.");
        } finally {
            setGenerating(false);
        }
    }

    return (
        <div className="network-page">

            {/* PAGE HEADER */}
            <div className="page-heading">
                <div>
                    <span className="eyebrow">
                        <Activity size={12} />
                        NETWORK MONITORING
                    </span>

                    <h1>Network Activity</h1>

                    <p>
                        Monitor network connections and investigate traffic
                        across your environment.
                    </p>
                </div>

                <div className="network-heading-actions">
                    <span className="network-live-status">
                        <span className="live-dot" />
                        DATA SOURCE CONNECTED
                    </span>

                    <button
                        className="network-generate-button"
                        onClick={handleGenerateTraffic}
                        disabled={generating}
                    >
                        <Play size={14} />
                        {generating ? "Generating..." : "Generate Traffic"}
                    </button>

                    <button
                        className="network-refresh-button"
                        onClick={fetchConnections}
                        disabled={loading || generating}
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* STATISTICS */}
            <div className="network-stats-grid">
                {statCards.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <div className="network-stat-card" key={stat.label}>
                            <div className="network-stat-top">
                                <span>{stat.label}</span>

                                <div className={`network-stat-icon ${stat.color}`}>
                                    <Icon size={17} />
                                </div>
                            </div>

                            <strong>
                                {Number(stat.value).toLocaleString()}
                            </strong>

                            <span className="network-stat-caption">
                                Current filtered results
                            </span>
                        </div>
                    );
                })}
            </div>

            {/* TRAFFIC SUMMARY */}
            <div className="network-summary-panel">
                <div className="network-summary-item">
                    <div className="network-summary-icon">
                        <Database size={17} />
                    </div>

                    <div>
                        <span>Total traffic transferred</span>
                        <strong>{formatBytes(stats.totalBytes ?? 0)}</strong>
                    </div>
                </div>

                <div className="network-summary-divider" />

                <div className="network-summary-item">
                    <div className="network-summary-icon">
                        <ShieldAlert size={17} />
                    </div>

                    <div>
                        <span>Blocked traffic</span>
                        <strong>
                            {stats.blockedConnections ?? 0} connections
                        </strong>
                    </div>
                </div>
            </div>

            {/* CONNECTION TABLE */}
            <div className="panel network-connections-panel">

                <div className="panel-header">
                    <div>
                        <h3>Network Connections</h3>
                        <p>
                            Inspect inbound, outbound and internal traffic.
                        </p>
                    </div>

                    <span className="network-result-count">
                        {connections.length} displayed
                    </span>
                </div>

                {/* FILTERS */}
                <div className="network-filter-bar">

                    <div className="network-search">
                        <Search size={15} />

                        <input
                            type="text"
                            placeholder="Search IP, domain or process..."
                            value={search}
                            onChange={handleFilterChange(setSearch)}
                        />
                    </div>

                    <select
                        value={protocol}
                        onChange={handleFilterChange(setProtocol)}
                    >
                        <option value="">All protocols</option>
                        <option value="TCP">TCP</option>
                        <option value="UDP">UDP</option>
                        <option value="ICMP">ICMP</option>
                        <option value="DNS">DNS</option>
                        <option value="HTTP">HTTP</option>
                        <option value="HTTPS">HTTPS</option>
                    </select>

                    <select
                        value={action}
                        onChange={handleFilterChange(setAction)}
                    >
                        <option value="">All actions</option>
                        <option value="Allowed">Allowed</option>
                        <option value="Blocked">Blocked</option>
                    </select>

                    <select
                        value={severity}
                        onChange={handleFilterChange(setSeverity)}
                    >
                        <option value="">All severities</option>
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                        <option value="Informational">Informational</option>
                    </select>

                </div>

                {error && (
                    <div className="network-error">
                        {error}
                        <button onClick={fetchConnections}>Retry</button>
                    </div>
                )}
                {generationMessage && (
                    <div className="network-success">
                        <CheckCircle2 size={15} />
                        {generationMessage}
                    </div>
                )}

                {/* TABLE */}
                <div className="table-scroll">
                    <table className="incident-table network-table">
                        <thead>
                            <tr>
                                <th>SOURCE</th>
                                <th>DESTINATION</th>
                                <th>PROTOCOL</th>
                                <th>DIRECTION</th>
                                <th>ACTION</th>
                                <th>SEVERITY</th>
                                <th>TRAFFIC</th>
                                <th>TIME</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="empty-state">
                                        Loading network connections...
                                    </td>
                                </tr>
                            ) : connections.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="empty-state">
                                        <div className="network-empty">
                                            <Network size={30} />
                                            <strong>No network connections found</strong>
                                            <span>
                                                Network activity will appear here
                                                when connection records are received.
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                connections.map((connection) => (
                                    <tr
                                        key={connection.id}
                                        onClick={() =>
                                            setSelectedConnection(connection)
                                        }
                                    >
                                        <td>
                                            <strong className="network-ip">
                                                {connection.source_ip}
                                            </strong>
                                            <span className="network-port">
                                                Port {connection.source_port ?? "—"}
                                            </span>
                                        </td>

                                        <td>
                                            <strong className="network-ip">
                                                {connection.destination_ip}
                                            </strong>
                                            <span className="network-port">
                                                Port {connection.destination_port ?? "—"}
                                            </span>
                                        </td>

                                        <td>
                                            <span className="network-protocol">
                                                {connection.protocol}
                                            </span>
                                        </td>

                                        <td>
                                            <span className="network-direction">
                                                {connection.direction === "Inbound"
                                                    ? <ArrowDownLeft size={13} />
                                                    : <ArrowUpRight size={13} />
                                                }
                                                {connection.direction}
                                            </span>
                                        </td>

                                        <td>
                                            <span className={`network-action ${connection.action.toLowerCase()}`}>
                                                {connection.action === "Blocked"
                                                    ? <Ban size={12} />
                                                    : <CheckCircle2 size={12} />
                                                }
                                                {connection.action}
                                            </span>
                                        </td>

                                        <td>
                                            <span className={`severity ${connection.severity.toLowerCase()}`}>
                                                <span className="severity-dot" />
                                                {connection.severity}
                                            </span>
                                        </td>

                                        <td>
                                            {formatBytes(
                                                (connection.bytes_sent || 0) +
                                                (connection.bytes_received || 0)
                                            )}
                                        </td>

                                        <td className="time-cell">
                                            {formatDate(connection.event_time)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* PAGINATION */}
                <div className="network-pagination">
                    <span>
                        Page {page} of {Math.max(pages, 1)}
                    </span>

                    <div>
                        <button
                            disabled={page <= 1 || loading}
                            onClick={() => setPage((current) => current - 1)}
                        >
                            Previous
                        </button>

                        <button
                            disabled={page >= pages || loading}
                            onClick={() => setPage((current) => current + 1)}
                        >
                            Next
                        </button>
                    </div>
                </div>

            </div>

            {/* CONNECTION DETAILS */}
            {selectedConnection && (
                <div
                    className="network-modal-overlay"
                    onClick={() => setSelectedConnection(null)}
                >
                    <div
                        className="network-detail-panel"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="network-detail-header">
                            <div>
                                <span className="eyebrow">
                                    CONNECTION DETAILS
                                </span>
                                <h2>Connection #{selectedConnection.id}</h2>
                            </div>

                            <button
                                onClick={() => setSelectedConnection(null)}
                                aria-label="Close details"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="network-detail-status">
                            <span className={`network-action ${selectedConnection.action.toLowerCase()}`}>
                                {selectedConnection.action}
                            </span>

                            <span className={`severity ${selectedConnection.severity.toLowerCase()}`}>
                                <span className="severity-dot" />
                                {selectedConnection.severity}
                            </span>
                        </div>

                        <div className="network-detail-grid">
                            {[
                                ["Source IP", selectedConnection.source_ip],
                                ["Source port", selectedConnection.source_port],
                                ["Destination IP", selectedConnection.destination_ip],
                                ["Destination port", selectedConnection.destination_port],
                                ["Protocol", selectedConnection.protocol],
                                ["Direction", selectedConnection.direction],
                                ["Endpoint", selectedConnection.hostname || selectedConnection.endpoint_id || "Unassigned"],
                                ["Process", selectedConnection.process_name || "Unknown"],
                                ["Domain", selectedConnection.domain || "—"],
                                ["Bytes sent", formatBytes(selectedConnection.bytes_sent)],
                                ["Bytes received", formatBytes(selectedConnection.bytes_received)],
                                ["Event time", formatDate(selectedConnection.event_time)],
                                ["Source", selectedConnection.source],
                            ].map(([label, value]) => (
                                <div className="network-detail-field" key={label}>
                                    <span>{label}</span>
                                    <strong>{value ?? "—"}</strong>
                                </div>
                            ))}
                        </div>

                        <button
                            className="network-close-button"
                            onClick={() => setSelectedConnection(null)}
                        >
                            Close details
                        </button>
                    </div>
                </div>
            )}

        </div>
    );
}

export default NetworkActivity;
