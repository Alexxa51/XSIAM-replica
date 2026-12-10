import { useState } from "react";

function EndpointDetails({ endpoint, onBack, onEndpointUpdated }) {
    const [actionLoading, setActionLoading] = useState(false);
    const [actionError, setActionError] = useState("");
    const [actionMessage, setActionMessage] = useState("");

    async function handleIsolationAction() {
        const action = endpoint.status === "Isolated"
            ? "release"
            : "isolate";

        setActionLoading(true);
        setActionError("");
        setActionMessage("");

        try {
            const response = await fetch(
                `http://localhost:5000/api/endpoints/${endpoint.id}/isolation`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ action })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Endpoint action failed.");
            }

            onEndpointUpdated(data.endpoint);
            setActionMessage(data.message);

        } catch (error) {
            setActionError(error.message);
        } finally {
            setActionLoading(false);
        }
    }
    return (
        <div className="endpoint-details-page">

            <div className="page-header">
                <div>
                    <button
                        className="back-button"
                        onClick={onBack}
                    >
                        ← Back to Endpoints
                    </button>

                    <h1>{endpoint.hostname}</h1>
                    <p>Endpoint details and device information.</p>
                </div>
            </div>

            <div className="endpoint-details-grid">

                <div className="endpoint-detail-card">
                    <span>Hostname</span>
                    <h3>{endpoint.hostname}</h3>
                </div>

                <div className="endpoint-detail-card">
                    <span>IP Address</span>
                    <h3>{endpoint.ip_address}</h3>
                </div>

                <div className="endpoint-detail-card">
                    <span>Operating System</span>
                    <h3>{endpoint.operating_system}</h3>
                </div>

                <div className="endpoint-detail-card">
                    <span>Logged-in User</span>
                    <h3>{endpoint.logged_in_user || "Unknown"}</h3>
                </div>

                <div className="endpoint-detail-card">
                    <span>Connection Status</span>
                    <h3>{endpoint.status}</h3>
                </div>

                <div className="endpoint-detail-card">
                    <span>Risk Level</span>
                    <h3>{endpoint.risk_level}</h3>
                </div>

                <div className="endpoint-detail-card">
                    <span>Endpoint ID</span>
                    <h3>{endpoint.id}</h3>
                </div>

            </div>

            <div className="endpoint-actions-panel">
                <h2>Endpoint Security Actions</h2>

                <p>
                    Manage the security state of this endpoint.
                </p>

                <div className="endpoint-actions">
                    <button
                        className={
                            endpoint.status === "Isolated"
                                ? "release-endpoint-button"
                                : "isolate-endpoint-button"
                        }
                        onClick={handleIsolationAction}
                        disabled={actionLoading}
                    >
                        {actionLoading
                            ? "Processing..."
                            : endpoint.status === "Isolated"
                                ? "Release from Isolation"
                                : "Isolate Endpoint"
                        }
                    </button>
                </div>

                {actionMessage && (
                    <p className="action-success">{actionMessage}</p>
                )}

                {actionError && (
                    <p className="action-error">{actionError}</p>
                )}
            </div>

        </div>
    );
}

export default EndpointDetails;
