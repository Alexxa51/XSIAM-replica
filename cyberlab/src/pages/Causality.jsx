
import { useEffect, useMemo, useState } from "react";
import {
    ReactFlow,
    Background,
    Controls,
    MiniMap,
    Handle,
    Position,
    MarkerType
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./Causality.css";

const API_URL = "http://localhost:5000/api/causality";

const severityColors = {
    Critical: "#ef4444",
    High: "#f97316",
    Medium: "#eab308",
    Low: "#3b82f6",
    Informational: "#64748b"
};

const typeIcons = {
    endpoint: "💻",
    telemetry: "📡",
    network: "🌐",
    alert: "🚨",
    incident: "🛡️"
};

function CausalityNode({ data }) {
    const color = severityColors[data.severity] || "#64748b";

    return (
        <div
            className={`causality-node causality-node-${data.type}`}
            style={{ "--node-color": color }}
        >
            <Handle type="target" position={Position.Left} />

            <div className="causality-node-header">
                <span>{typeIcons[data.type]}</span>
                <span>{data.type}</span>
            </div>

            <div className="causality-node-title">
                {data.label}
            </div>

            {data.hostname && (
                <div className="causality-node-host">
                    {data.hostname}
                </div>
            )}

            {data.severity && data.type !== "endpoint" && (
                <span
                    className="causality-node-severity"
                    style={{ color }}
                >
                    {data.severity}
                </span>
            )}

            <Handle type="source" position={Position.Right} />
        </div>
    );
}

const nodeTypes = {
    causality: CausalityNode
};

function formatTime(timestamp) {
    if (!timestamp) return "Unknown";

    const date = new Date(timestamp);

    return Number.isNaN(date.getTime())
        ? timestamp
        : date.toLocaleString();
}

export default function Causality() {
    const [data, setData] = useState({
        stats: {},
        nodes: [],
        edges: [],
        endpoints: []
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedNode, setSelectedNode] = useState(null);

    const [filters, setFilters] = useState({
        endpoint_id: "",
        severity: "",
        type: "",
        search: ""
    });

    useEffect(() => {
        fetchCausality();
    }, []);

    async function fetchCausality() {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(API_URL);

            if (!response.ok) {
                throw new Error("Could not load causality data.");
            }

            const result = await response.json();

            if (!result.success) {
                throw new Error(
                    result.message || "Failed to load causality data."
                );
            }

            setData(result);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    const filteredNodes = useMemo(() => {
        return data.nodes.filter(node => {
            if (
                filters.endpoint_id &&
                node.type !== "endpoint" &&
                node.endpoint_id !== filters.endpoint_id
            ) {
                return false;
            }

            if (
                filters.severity &&
                node.severity !== filters.severity
            ) {
                return false;
            }

            if (
                filters.type &&
                node.type !== filters.type &&
                node.type !== "endpoint"
            ) {
                return false;
            }

            if (filters.search) {
                const value = [
                    node.label,
                    node.summary,
                    node.hostname,
                    node.source_ip,
                    node.destination_ip
                ].filter(Boolean).join(" ").toLowerCase();

                if (!value.includes(filters.search.toLowerCase())) {
                    return false;
                }
            }

            return true;
        });
    }, [data.nodes, filters]);

    const visibleIds = useMemo(
        () => new Set(filteredNodes.map(node => node.id)),
        [filteredNodes]
    );

    const graphNodes = useMemo(() => {
        const activity = filteredNodes.filter(
            node => node.type !== "endpoint"
        );

        const endpoints = filteredNodes.filter(
            node => node.type === "endpoint"
        );

        const nodes = [...endpoints, ...activity];

        return nodes.map((node, index) => {
            const isEndpoint = node.type === "endpoint";

            const column = isEndpoint ? 0 : 1 + (index % 3);
            const row = isEndpoint
                ? index
                : Math.floor(index / 3);

            return {
                id: node.id,
                type: "causality",
                position: {
                    x: column * 300,
                    y: row * 150
                },
                data: {
                    ...node,
                    onSelect: () => setSelectedNode(node)
                }
            };
        });
    }, [filteredNodes]);

    const graphEdges = useMemo(() => {
        return data.edges
            .filter(edge =>
                visibleIds.has(edge.source) &&
                visibleIds.has(edge.target)
            )
            .map(edge => ({
                id: edge.id,
                source: edge.source,
                target: edge.target,
                label: edge.relationship,
                animated: edge.relationship === "detected as",
                markerEnd: {
                    type: MarkerType.ArrowClosed
                },
                style: {
                    stroke: "#3984f6",
                    strokeWidth: 1.8
                },
                labelStyle: {
                    fill: "#94a3b8",
                    fontSize: 10
                }
            }));
    }, [data.edges, visibleIds]);

    const timeline = useMemo(() => {
        return filteredNodes
            .filter(node => node.type !== "endpoint")
            .sort(
                (a, b) =>
                    new Date(b.timestamp) - new Date(a.timestamp)
            );
    }, [filteredNodes]);

    if (loading) {
        return (
            <div className="causality-loading">
                Loading causality data...
            </div>
        );
    }

    if (error) {
        return (
            <div className="causality-error">
                <p>{error}</p>
                <button onClick={fetchCausality}>
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="causality-page">

            <div className="page-heading">
                <div>
                    <span className="eyebrow">
                        INVESTIGATION
                    </span>
                    <h1>Causality</h1>
                    <p>
                        Explore relationships between endpoints,
                        security events, alerts and incidents.
                    </p>
                </div>

                <button
                    className="causality-refresh"
                    onClick={fetchCausality}
                >
                    ↻ Refresh Data
                </button>
            </div>

            <div className="causality-stats">
                <div className="panel causality-stat">
                    <span>Total Events</span>
                    <strong>{data.stats.totalNodes ?? 0}</strong>
                </div>

                <div className="panel causality-stat">
                    <span>Relationships</span>
                    <strong>{data.stats.totalRelationships ?? 0}</strong>
                </div>

                <div className="panel causality-stat">
                    <span>Endpoints</span>
                    <strong>{data.stats.endpoints ?? 0}</strong>
                </div>

                <div className="panel causality-stat">
                    <span>Critical Events</span>
                    <strong className="critical-value">
                        {data.stats.criticalEvents ?? 0}
                    </strong>
                </div>
            </div>

            <div className="panel causality-filters">
                <input
                    type="text"
                    placeholder="Search events, IPs, domains..."
                    value={filters.search}
                    onChange={e =>
                        setFilters({
                            ...filters,
                            search: e.target.value
                        })
                    }
                />

                <select
                    value={filters.endpoint_id}
                    onChange={e =>
                        setFilters({
                            ...filters,
                            endpoint_id: e.target.value
                        })
                    }
                >
                    <option value="">All Endpoints</option>
                    {data.endpoints.map(endpoint => (
                        <option
                            key={endpoint.id}
                            value={endpoint.id}
                        >
                            {endpoint.hostname}
                        </option>
                    ))}
                </select>

                <select
                    value={filters.type}
                    onChange={e =>
                        setFilters({
                            ...filters,
                            type: e.target.value
                        })
                    }
                >
                    <option value="">All Event Types</option>
                    <option value="telemetry">Telemetry</option>
                    <option value="network">Network</option>
                    <option value="alert">Alerts</option>
                    <option value="incident">Incidents</option>
                </select>

                <select
                    value={filters.severity}
                    onChange={e =>
                        setFilters({
                            ...filters,
                            severity: e.target.value
                        })
                    }
                >
                    <option value="">All Severities</option>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                    <option value="Informational">
                        Informational
                    </option>
                </select>
            </div>

            <div className="causality-layout">

                <div className="panel causality-graph-panel">
                    <div className="panel-header">
                        <div>
                            <h2>Relationship Graph</h2>
                            <p>
                                {filteredNodes.length} visible nodes
                            </p>
                        </div>
                    </div>

                    <div className="causality-graph">
                        {filteredNodes.length === 0 ? (
                            <div className="causality-empty">
                                No matching events found.
                            </div>
                        ) : (
                            <ReactFlow
                                nodes={graphNodes}
                                edges={graphEdges}
                                nodeTypes={nodeTypes}
                                fitView
                                fitViewOptions={{
                                    padding: 0.2
                                }}
                                onNodeClick={(_, node) => {
                                    const selected = filteredNodes.find(
                                        item => item.id === node.id
                                    );

                                    setSelectedNode(selected || null);
                                }}
                            >
                                <Background color="#273449" gap={20} />
                                <Controls />
                                <MiniMap
                                    nodeColor={node =>
                                        severityColors[
                                            node.data.severity
                                        ] || "#3984f6"
                                    }
                                />
                            </ReactFlow>
                        )}
                    </div>
                </div>

                <div className="panel causality-details">
                    <div className="panel-header">
                        <h2>Event Details</h2>
                    </div>

                    {selectedNode ? (
                        <div className="causality-detail-content">
                            <span className="causality-detail-type">
                                {typeIcons[selectedNode.type]}{" "}
                                {selectedNode.type}
                            </span>

                            <h3>{selectedNode.label}</h3>

                            <div className="causality-detail-row">
                                <span>Severity</span>
                                <strong>
                                    {selectedNode.severity || "N/A"}
                                </strong>
                            </div>

                            <div className="causality-detail-row">
                                <span>Endpoint</span>
                                <strong>
                                    {selectedNode.hostname || "N/A"}
                                </strong>
                            </div>

                            <div className="causality-detail-row">
                                <span>Timestamp</span>
                                <strong>
                                    {formatTime(selectedNode.timestamp)}
                                </strong>
                            </div>

                            {selectedNode.summary && (
                                <div className="causality-detail-row">
                                    <span>Summary</span>
                                    <strong>
                                        {selectedNode.summary}
                                    </strong>
                                </div>
                            )}

                            <div className="causality-detail-extra">
                                <h4>Raw Event Data</h4>
                                <pre>
                                    {JSON.stringify(
                                        selectedNode.details || {},
                                        null,
                                        2
                                    )}
                                </pre>
                            </div>
                        </div>
                    ) : (
                        <div className="causality-empty">
                            Select a graph node to inspect its details.
                        </div>
                    )}
                </div>
            </div>

            <div className="panel causality-timeline-panel">
                <div className="panel-header">
                    <div>
                        <h2>Event Timeline</h2>
                        <p>
                            Chronological security activity
                        </p>
                    </div>
                </div>

                <div className="causality-timeline">
                    {timeline.length === 0 ? (
                        <div className="causality-empty">
                            No activity available.
                        </div>
                    ) : (
                        timeline.map(node => (
                            <button
                                key={node.id}
                                className={`causality-timeline-item ${
                                    selectedNode?.id === node.id
                                        ? "selected"
                                        : ""
                                }`}
                                onClick={() =>
                                    setSelectedNode(node)
                                }
                            >
                                <span
                                    className="timeline-dot"
                                    style={{
                                        background:
                                            severityColors[
                                                node.severity
                                            ] || "#64748b"
                                    }}
                                />

                                <div className="timeline-main">
                                    <strong>{node.label}</strong>
                                    <span>
                                        {node.hostname || node.type}
                                    </span>
                                </div>

                                <span className="timeline-severity">
                                    {node.severity}
                                </span>

                                <span className="timeline-time">
                                    {formatTime(node.timestamp)}
                                </span>
                            </button>
                        ))
                    )}
                </div>
            </div>

        </div>
    );
}
