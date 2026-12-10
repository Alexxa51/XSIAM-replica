
import { useEffect, useMemo, useState } from "react";
import {
    Search,
    ShieldAlert,
    Clock3,
    Monitor,
    UserRound,
    ChevronRight,
    Filter,
} from "lucide-react";

import { getIncidents } from "../services/api";

export default function Incidents({ onSelectIncident }) {
    const [searchTerm, setSearchTerm] = useState("");
    const [severityFilter, setSeverityFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Calculate the incident counts from our actual dataset.
    const criticalCount = incidents.filter(
        (incident) => incident.severity === "Critical"
    ).length;

    const openCount = incidents.filter(
        (incident) => incident.status !== "Resolved"
    ).length;

    // Filter incidents whenever the user changes a filter or search term.
    const filteredIncidents = useMemo(() => {
        return incidents.filter((incident) => {
            const matchesSearch = [
                incident.id,
                incident.name,
                incident.host,
                incident.user,
                incident.technique,
            ]
                .join(" ")
                .toLowerCase()
                .includes(searchTerm.toLowerCase());

            const matchesSeverity =
                severityFilter === "All" ||
                incident.severity === severityFilter;

            const matchesStatus =
                statusFilter === "All" ||
                incident.status === statusFilter;

            return matchesSearch && matchesSeverity && matchesStatus;
        });
    }, [incidents, searchTerm, severityFilter, statusFilter]);

    async function loadIncidents() {
        try {
            setLoading(true);
            setError("");

            const data = await getIncidents();
            setIncidents(data);

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadIncidents();
    }, []);

    return (
        <section className="incidents-page">
            {loading && (
                <div className="api-message">
                    Loading incidents from CyberLab API...
                </div>
            )}

            {error && (
                <div className="api-error">
                    <strong>Could not load incidents.</strong>
                    <p>{error}</p>
                    <button onClick={() => window.location.reload()}>
                        Retry
                    </button>
                </div>
            )}
            <div className="incidents-heading">
                <div>
                    <span className="eyebrow">SECURITY OPERATIONS</span>
                    <h1>Incidents</h1>
                    <p>Review, prioritize and investigate security incidents.</p>
                </div>

                <div className="incidents-heading-icon">
                    <ShieldAlert size={25} />
                </div>
            </div>

            <div className="incident-summary">
                <div className="incident-summary-card">
                    <span>Total incidents</span>
                    <strong>{incidents.length}</strong>
                    <small>Recorded in this dataset</small>
                </div>

                <div className="incident-summary-card">
                    <span>Open incidents</span>
                    <strong>{openCount}</strong>
                    <small>Require analyst attention</small>
                </div>

                <div className="incident-summary-card">
                    <span>Critical incidents</span>
                    <strong className="critical-number">{criticalCount}</strong>
                    <small>Highest severity</small>
                </div>
            </div>

            <div className="incident-list-panel">
                <div className="incident-list-heading">
                    <div>
                        <h2>Incident queue</h2>
                        <p>
                            Showing {filteredIncidents.length} of {incidents.length} incidents
                        </p>
                    </div>

                    <span className="incident-live-label">
                        <span className="live-dot" />
                        SIMULATED DATA
                    </span>
                </div>

                <div className="incident-toolbar">
                    <div className="incident-search">
                        <Search size={17} />
                        <input
                            type="text"
                            placeholder="Search incidents, hosts, users..."
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                        />
                    </div>

                    <div className="incident-filter">
                        <Filter size={16} />
                        <select
                            value={severityFilter}
                            onChange={(event) => setSeverityFilter(event.target.value)}
                        >
                            <option value="All">All severities</option>
                            <option value="Critical">Critical</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>
                    </div>

                    <div className="incident-filter">
                        <select
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                        >
                            <option value="All">All statuses</option>
                            <option value="New">New</option>
                            <option value="Under Investigation">Under Investigation</option>
                            <option value="Resolved">Resolved</option>
                        </select>
                    </div>
                </div>

                <div className="incident-table-wrapper">
                    <table className="incidents-table">
                        <thead>
                            <tr>
                                <th>Incident</th>
                                <th>Severity</th>
                                <th>Status</th>
                                <th>Endpoint / User</th>
                                <th>Detection time</th>
                                <th>MITRE ID</th>
                                <th></th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredIncidents.map((incident) => (
                                <tr
                                    key={incident.id}
                                    onClick={() => onSelectIncident(incident)}
                                    className="incident-row"
                                >
                                    <td>
                                        <div className="incident-name-cell">
                                            <strong>{incident.name}</strong>
                                            <span>{incident.id}</span>
                                        </div>
                                    </td>

                                    <td>
                                        <span
                                            className={`severity-badge severity-${incident.severity.toLowerCase()}`}
                                        >
                                            {incident.severity}
                                        </span>
                                    </td>

                                    <td>
                                        <span
                                            className={`status-badge status-${incident.status
                                                .toLowerCase()
                                                .replaceAll(" ", "-")}`}
                                        >
                                            {incident.status}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="incident-asset-cell">
                                            <span>
                                                <Monitor size={14} />
                                                {incident.host}
                                            </span>
                                            <span>
                                                <UserRound size={14} />
                                                {incident.user}
                                            </span>
                                        </div>
                                    </td>

                                    <td>
                                        <span className="incident-time">
                                            <Clock3 size={14} />
                                            {incident.time}
                                        </span>
                                    </td>

                                    <td>
                                        <code className="mitre-id">{incident.technique}</code>
                                    </td>

                                    <td>
                                        <ChevronRight size={17} className="incident-chevron" />
                                    </td>
                                </tr>
                            ))}

                            {filteredIncidents.length === 0 && (
                                <tr>
                                    <td colSpan="7" className="incident-empty">
                                        No incidents match your search or filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}
