import { useEffect, useState } from "react";
import EndpointDetails from "./EndpointDetails";

function Endpoints() {
    const [endpoints, setEndpoints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [riskFilter, setRiskFilter] = useState("All");
    const [selectedEndpoint, setSelectedEndpoint] = useState(null);

    function handleEndpointUpdated(updatedEndpoint) {
        setSelectedEndpoint(updatedEndpoint);

        setEndpoints(previousEndpoints =>
            previousEndpoints.map(endpoint =>
                endpoint.id === updatedEndpoint.id
                    ? updatedEndpoint
                    : endpoint
            )
        );
    }

    useEffect(() => {
        async function fetchEndpoints() {
            try {
                const response = await fetch("http://localhost:5000/api/endpoints");

                if (!response.ok) {
                    throw new Error("Failed to fetch endpoints.");
                }

                const data = await response.json();

                if (!data.success) {
                    throw new Error(data.message || "Could not load endpoints.");
                }

                setEndpoints(data.endpoints);
            } catch (err) {
                console.error("Endpoint loading error:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        fetchEndpoints();
    }, []);

    // Filter endpoints
    const filteredEndpoints = endpoints.filter(endpoint => {

        const search = searchTerm.toLowerCase();

        const matchesSearch =
            endpoint.hostname?.toLowerCase().includes(search) ||
            endpoint.ip_address?.toLowerCase().includes(search) ||
            endpoint.logged_in_user?.toLowerCase().includes(search);

        const matchesStatus =
            statusFilter === "All" ||
            endpoint.status === statusFilter;

        const matchesRisk =
            riskFilter === "All" ||
            endpoint.risk_level === riskFilter;

        return matchesSearch && matchesStatus && matchesRisk;
    });

    if (selectedEndpoint) {
        return (
            <EndpointDetails
                endpoint={selectedEndpoint}
                onBack={() => setSelectedEndpoint(null)}
                onEndpointUpdated={handleEndpointUpdated}
            />
        );
    }

    if (loading) {
        return <div>Loading endpoints...</div>;
    }

    if (error) {
        return <div>Could not load endpoints: {error}</div>;
    }

    return (
        <div className="endpoints-page">
            <div className="page-header">
                <div>
                    <h1>Endpoint Inventory</h1>
                    <p>Monitor and manage connected devices across your environment.</p>
                </div>
            </div>

            <div className="endpoint-stats">
                <div className="endpoint-stat">
                    <span>Total Endpoints</span>
                    <h2>{endpoints.length}</h2>
                </div>

                <div className="endpoint-stat">
                    <span>Online</span>
                    <h2>
                        {endpoints.filter(endpoint => endpoint.status === "Online").length}
                    </h2>
                </div>

                <div className="endpoint-stat">
                    <span>High Risk</span>
                    <h2>
                        {endpoints.filter(endpoint =>
                            ["High", "Critical"].includes(endpoint.risk_level)
                        ).length}
                    </h2>
                </div>
            </div>


            <div className="endpoint-filters">
                <input
                    type="text"
                    placeholder="Search hostname, IP address or user..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />

                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                >
                    <option value="All">All Statuses</option>
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                </select>

                <select
                    value={riskFilter}
                    onChange={(e) => setRiskFilter(e.target.value)}
                >
                    <option value="All">All Risk Levels</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                </select>
            </div>

            <div className="endpoint-table-container">
                <table className="endpoint-table">
                    <thead>
                        <tr>
                            <th>Hostname</th>
                            <th>IP Address</th>
                            <th>Operating System</th>
                            <th>Logged-in User</th>
                            <th>Status</th>
                            <th>Risk Level</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredEndpoints.length === 0 ? (
                            <tr>
                                <td colSpan="6">
                                    {endpoints.length === 0
                                        ? "No endpoints registered."
                                        : "No endpoints match your search or filters."
                                    }
                                </td>
                            </tr>
                        ) : (
                            filteredEndpoints.map(endpoint => (
                                <tr
                                    key={endpoint.id}
                                    onClick={() => setSelectedEndpoint(endpoint)}
                                    className="clickable-endpoint-row"
                                >
                                    <td>{endpoint.hostname}</td>
                                    <td>{endpoint.ip_address}</td>
                                    <td>{endpoint.operating_system}</td>
                                    <td>{endpoint.logged_in_user || "Unknown"}</td>
                                    <td>{endpoint.status}</td>
                                    <td>{endpoint.risk_level}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default Endpoints;
