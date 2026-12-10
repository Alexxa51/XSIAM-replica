
import { useEffect, useState } from "react";

function Endpoints() {
    const [endpoints, setEndpoints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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
                        {endpoints.length === 0 ? (
                            <tr>
                                <td colSpan="6">No endpoints registered.</td>
                            </tr>
                        ) : (
                            endpoints.map(endpoint => (
                                <tr key={endpoint.id}>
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
