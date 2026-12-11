
import { useEffect, useMemo, useState } from "react";
import {
    Workflow,
    Play,
    Pause,
    RefreshCw,
    Clock,
    CheckCircle2,
    XCircle,
    AlertCircle,
    ChevronRight,
    Shield,
    Search,
    Activity,
    Zap,
    ListChecks,
    History,
    X,
    LoaderCircle
} from "lucide-react";
import "./Playbooks.css";

const API_URL = "http://localhost:5000/api";

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString();
}

function formatDuration(value) {
    if (value === null || value === undefined) return "—";
    return `${value} ms`;
}

function statusClass(status) {
    return String(status || "").toLowerCase().replace(/\s+/g, "-");
}

function getSeverityClass(severity) {
    return String(severity || "medium").toLowerCase();
}

export default function Playbooks() {
    const [playbooks, setPlaybooks] = useState([]);
    const [testEvents, setTestEvents] = useState([]);
    const [executions, setExecutions] = useState([]);

    const [selectedPlaybook, setSelectedPlaybook] = useState(null);
    const [selectedExecution, setSelectedExecution] = useState(null);
    const [selectedEventId, setSelectedEventId] = useState("");

    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("All");

    const [loading, setLoading] = useState(true);
    const [executing, setExecuting] = useState(false);
    const [updatingId, setUpdatingId] = useState(null);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function request(url, options = {}) {
        const response = await fetch(`${API_URL}${url}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options.headers
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Request failed.");
        }

        return data;
    }

    async function loadData(showLoader = true) {
        if (showLoader) setLoading(true);

        setError("");

        try {
            const [playbookData, eventData, executionData] =
                await Promise.all([
                    request("/playbooks"),
                    request("/playbooks/test-events"),
                    request("/playbooks/executions")
                ]);

            setPlaybooks(playbookData.playbooks || []);
            setTestEvents(eventData.events || []);
            setExecutions(executionData.executions || []);

            setSelectedPlaybook(current => {
                if (!current) {
                    return playbookData.playbooks?.[0] || null;
                }

                return (
                    playbookData.playbooks?.find(
                        item => item.id === current.id
                    ) || playbookData.playbooks?.[0] || null
                );
            });
        } catch (err) {
            setError(err.message || "Could not load playbooks.");
        } finally {
            setLoading(false);
        }
    }

    async function loadExecutionDetails(executionId) {
        try {
            const data = await request(
                `/playbooks/executions/${executionId}`
            );

            setSelectedExecution(data.execution);
        } catch (err) {
            setError(err.message || "Could not load execution details.");
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    const categories = useMemo(() => {
        return [
            "All",
            ...new Set(playbooks.map(playbook => playbook.category))
        ];
    }, [playbooks]);

    const filteredPlaybooks = useMemo(() => {
        return playbooks.filter(playbook => {
            const matchesSearch =
                playbook.name.toLowerCase().includes(search.toLowerCase()) ||
                playbook.description?.toLowerCase().includes(search.toLowerCase());

            const matchesCategory =
                categoryFilter === "All" ||
                playbook.category === categoryFilter;

            return matchesSearch && matchesCategory;
        });
    }, [playbooks, search, categoryFilter]);

    const compatibleEvents = useMemo(() => {
        if (!selectedPlaybook) return [];

        return testEvents.filter(
            event => event.event_type === selectedPlaybook.trigger_type
        );
    }, [selectedPlaybook, testEvents]);

    const enabledCount = playbooks.filter(
        playbook => playbook.enabled
    ).length;

    const successfulExecutions = executions.filter(
        execution => execution.status === "Completed"
    ).length;

    const failedExecutions = executions.filter(
        execution => execution.status === "Failed"
    ).length;

    function selectPlaybook(playbook) {
        setSelectedPlaybook(playbook);
        setSelectedEventId("");
        setSelectedExecution(null);
        setError("");
        setMessage("");
    }

    async function togglePlaybook(playbook) {
        setUpdatingId(playbook.id);
        setError("");
        setMessage("");

        try {
            const data = await request(
                `/playbooks/${playbook.id}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        enabled: !playbook.enabled
                    })
                }
            );

            setPlaybooks(current =>
                current.map(item =>
                    item.id === playbook.id
                        ? {
                            ...item,
                            enabled: data.playbook.enabled
                        }
                        : item
                )
            );

            setSelectedPlaybook(current =>
                current?.id === playbook.id
                    ? {
                        ...current,
                        enabled: data.playbook.enabled
                    }
                    : current
            );

            setMessage(data.message);
        } catch (err) {
            setError(err.message || "Could not update playbook.");
        } finally {
            setUpdatingId(null);
        }
    }

    async function executePlaybook() {
        if (!selectedPlaybook) return;

        if (!selectedPlaybook.enabled) {
            setError("Enable this playbook before executing it.");
            return;
        }

        setExecuting(true);
        setError("");
        setMessage("");
        setSelectedExecution(null);

        try {
            const data = await request(
                `/playbooks/${selectedPlaybook.id}/execute`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        event_id: selectedEventId || null,
                        initiated_by: "Security Analyst"
                    })
                }
            );

            setMessage(data.message || "Playbook executed successfully.");

            await loadData(false);

            await loadExecutionDetails(data.execution.id);
        } catch (err) {
            setError(err.message || "Playbook execution failed.");
        } finally {
            setExecuting(false);
        }
    }

    async function viewExecution(execution) {
        setError("");
        setSelectedExecution(null);
        await loadExecutionDetails(execution.id);
    }

    function closeExecutionDetails() {
        setSelectedExecution(null);
    }

    return (
        <div className="playbooks-page">

            {/* Page heading */}
            <div className="page-heading playbooks-heading">
                <div>
                    <span className="eyebrow">AUTOMATION CENTER</span>
                    <h1>Playbooks</h1>
                    <p>
                        Automate security response workflows and manage
                        investigation actions.
                    </p>
                </div>

                <div className="playbooks-connection">
                    <span className="playbooks-connection-dot" />
                    Automation Engine Connected
                </div>
            </div>

            {/* Feedback */}
            {error && (
                <div className="playbooks-feedback error">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                    <button onClick={() => setError("")}>
                        <X size={15} />
                    </button>
                </div>
            )}

            {message && (
                <div className="playbooks-feedback success">
                    <CheckCircle2 size={16} />
                    <span>{message}</span>
                    <button onClick={() => setMessage("")}>
                        <X size={15} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="playbooks-stats">
                <div className="panel playbook-stat">
                    <div className="playbook-stat-icon">
                        <Workflow size={19} />
                    </div>
                    <span>Total Playbooks</span>
                    <strong>{playbooks.length}</strong>
                    <small>Available automation workflows</small>
                </div>

                <div className="panel playbook-stat">
                    <div className="playbook-stat-icon">
                        <Zap size={19} />
                    </div>
                    <span>Enabled Playbooks</span>
                    <strong>{enabledCount}</strong>
                    <small>Ready for execution</small>
                </div>

                <div className="panel playbook-stat">
                    <div className="playbook-stat-icon">
                        <CheckCircle2 size={19} />
                    </div>
                    <span>Successful Executions</span>
                    <strong>{successfulExecutions}</strong>
                    <small>Completed workflows</small>
                </div>

                <div className="panel playbook-stat">
                    <div className="playbook-stat-icon">
                        <XCircle size={19} />
                    </div>
                    <span>Failed Executions</span>
                    <strong>{failedExecutions}</strong>
                    <small>Workflows requiring review</small>
                </div>
            </div>

            {loading ? (
                <div className="panel playbooks-loading">
                    <LoaderCircle className="playbooks-spinner" size={24} />
                    <span>Loading playbooks from CyberLab API...</span>
                </div>
            ) : (
                <>
                    <div className="playbooks-layout">

                        {/* Playbook library */}
                        <section className="panel playbook-library">
                            <div className="playbook-section-heading">
                                <div>
                                    <span className="eyebrow">LIBRARY</span>
                                    <h2>Automation Workflows</h2>
                                </div>
                                <span className="playbook-count">
                                    {filteredPlaybooks.length}
                                </span>
                            </div>

                            <div className="playbook-search">
                                <Search size={15} />
                                <input
                                    type="text"
                                    placeholder="Search playbooks..."
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                />
                            </div>

                            <select
                                className="playbook-category-filter"
                                value={categoryFilter}
                                onChange={event =>
                                    setCategoryFilter(event.target.value)
                                }
                            >
                                {categories.map(category => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>

                            <div className="playbook-list">
                                {filteredPlaybooks.map(playbook => (
                                    <div
                                        key={playbook.id}
                                        className={`playbook-card ${
                                            selectedPlaybook?.id === playbook.id
                                                ? "active"
                                                : ""
                                        }`}
                                    >
                                        <button
                                            className="playbook-card-main"
                                            onClick={() => selectPlaybook(playbook)}
                                        >
                                            <div className="playbook-card-top">
                                                <strong>{playbook.name}</strong>
                                                <ChevronRight size={15} />
                                            </div>

                                            <p>{playbook.description}</p>

                                            <div className="playbook-card-meta">
                                                <span>{playbook.category}</span>
                                                <span>
                                                    {playbook.step_count} steps
                                                </span>
                                            </div>
                                        </button>

                                        <div className="playbook-card-footer">
                                            <span
                                                className={`playbook-status ${
                                                    playbook.enabled
                                                        ? "enabled"
                                                        : "disabled"
                                                }`}
                                            >
                                                <span />
                                                {playbook.enabled
                                                    ? "Enabled"
                                                    : "Disabled"}
                                            </span>

                                            <button
                                                className="playbook-toggle"
                                                disabled={
                                                    updatingId === playbook.id
                                                }
                                                onClick={() =>
                                                    togglePlaybook(playbook)
                                                }
                                                title={
                                                    playbook.enabled
                                                        ? "Disable playbook"
                                                        : "Enable playbook"
                                                }
                                            >
                                                {updatingId === playbook.id ? (
                                                    <LoaderCircle
                                                        size={15}
                                                        className="playbooks-spinner"
                                                    />
                                                ) : playbook.enabled ? (
                                                    <Pause size={15} />
                                                ) : (
                                                    <Play size={15} />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                ))}

                                {filteredPlaybooks.length === 0 && (
                                    <div className="playbook-list-empty">
                                        No playbooks match your search.
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Selected playbook details */}
                        <div className="playbook-main">

                            {selectedPlaybook ? (
                                <>
                                    <section className="panel playbook-detail">
                                        <div className="playbook-detail-heading">
                                            <div>
                                                <span className="eyebrow">
                                                    PLAYBOOK DETAILS
                                                </span>
                                                <h2>{selectedPlaybook.name}</h2>
                                                <p>
                                                    {selectedPlaybook.description}
                                                </p>
                                            </div>

                                            <span
                                                className={`playbook-status large ${
                                                    selectedPlaybook.enabled
                                                        ? "enabled"
                                                        : "disabled"
                                                }`}
                                            >
                                                <span />
                                                {selectedPlaybook.enabled
                                                    ? "Enabled"
                                                    : "Disabled"}
                                            </span>
                                        </div>

                                        <div className="playbook-detail-meta">
                                            <div>
                                                <span>Playbook ID</span>
                                                <strong>{selectedPlaybook.id}</strong>
                                            </div>
                                            <div>
                                                <span>Category</span>
                                                <strong>
                                                    {selectedPlaybook.category}
                                                </strong>
                                            </div>
                                            <div>
                                                <span>Trigger Type</span>
                                                <strong className="playbook-code">
                                                    {selectedPlaybook.trigger_type}
                                                </strong>
                                            </div>
                                            <div>
                                                <span>Executions</span>
                                                <strong>
                                                    {selectedPlaybook.execution_count}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="playbook-steps-heading">
                                            <div>
                                                <ListChecks size={17} />
                                                <h3>Execution Workflow</h3>
                                            </div>
                                            <span>
                                                {selectedPlaybook.steps?.length || 0} actions
                                            </span>
                                        </div>

                                        <div className="playbook-steps">
                                            {selectedPlaybook.steps?.map(
                                                (step, index) => (
                                                    <div
                                                        className="playbook-step"
                                                        key={step.id}
                                                    >
                                                        <div className="playbook-step-number">
                                                            {index + 1}
                                                        </div>

                                                        <div className="playbook-step-content">
                                                            <strong>{step.name}</strong>
                                                            <p>{step.description}</p>
                                                            <code>
                                                                {step.action_type}
                                                            </code>
                                                        </div>

                                                        {index <
                                                            selectedPlaybook.steps.length - 1 && (
                                                            <div className="playbook-step-connector" />
                                                        )}
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </section>

                                    {/* Execution panel */}
                                    <section className="panel playbook-execute-panel">
                                        <div className="playbook-section-heading">
                                            <div>
                                                <span className="eyebrow">
                                                    TEST EXECUTION
                                                </span>
                                                <h2>Run Playbook</h2>
                                                <p>
                                                    Execute manually or use a
                                                    compatible simulated event.
                                                </p>
                                            </div>
                                            <Activity size={20} />
                                        </div>

                                        <label className="playbook-field-label">
                                            Trigger Event
                                        </label>

                                        <select
                                            className="playbook-event-select"
                                            value={selectedEventId}
                                            onChange={event =>
                                                setSelectedEventId(event.target.value)
                                            }
                                        >
                                            <option value="">
                                                Manual execution (no event)
                                            </option>

                                            {compatibleEvents.map(event => (
                                                <option
                                                    key={event.id}
                                                    value={event.id}
                                                >
                                                    {event.id} — {event.title}
                                                </option>
                                            ))}
                                        </select>

                                        {selectedEventId && (
                                            <div className="playbook-event-preview">
                                                {(() => {
                                                    const event = compatibleEvents.find(
                                                        item =>
                                                            item.id === selectedEventId
                                                    );

                                                    if (!event) return null;

                                                    return (
                                                        <>
                                                            <div>
                                                                <strong>
                                                                    {event.title}
                                                                </strong>
                                                                <span
                                                                    className={`playbook-severity severity-${getSeverityClass(
                                                                        event.severity
                                                                    )}`}
                                                                >
                                                                    {event.severity}
                                                                </span>
                                                            </div>
                                                            <p>{event.description}</p>
                                                            <small>
                                                                Event ID: {event.id}
                                                            </small>
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        )}

                                        <div className="playbook-execute-footer">
                                            <div className="playbook-simulation-note">
                                                <Shield size={15} />
                                                <span>
                                                    All actions are simulated.
                                                    No real systems are modified.
                                                </span>
                                            </div>

                                            <button
                                                className="playbook-run-button"
                                                disabled={
                                                    executing ||
                                                    !selectedPlaybook.enabled
                                                }
                                                onClick={executePlaybook}
                                            >
                                                {executing ? (
                                                    <>
                                                        <LoaderCircle
                                                            size={16}
                                                            className="playbooks-spinner"
                                                        />
                                                        Executing...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Play size={16} />
                                                        Execute Playbook
                                                    </>
                                                )}
                                            </button>
                                        </div>

                                        {!selectedPlaybook.enabled && (
                                            <p className="playbook-disabled-note">
                                                Enable this playbook before executing it.
                                            </p>
                                        )}
                                    </section>
                                </>
                            ) : (
                                <section className="panel playbook-no-selection">
                                    <Workflow size={32} />
                                    <strong>Select a playbook</strong>
                                    <span>
                                        Choose a workflow from the library to
                                        inspect its actions and execute it.
                                    </span>
                                </section>
                            )}
                        </div>
                    </div>

                    {/* Execution history */}
                    <section className="panel playbook-history">
                        <div className="playbook-section-heading">
                            <div>
                                <span className="eyebrow">ACTIVITY</span>
                                <h2>Execution History</h2>
                                <p>
                                    Review previous playbook executions and their results.
                                </p>
                            </div>

                            <button
                                className="playbook-refresh-button"
                                onClick={() => loadData(false)}
                                title="Refresh execution history"
                            >
                                <RefreshCw size={15} />
                                Refresh
                            </button>
                        </div>

                        {executions.length === 0 ? (
                            <div className="playbook-history-empty">
                                <History size={25} />
                                <strong>No executions yet</strong>
                                <span>
                                    Run a playbook to see its execution history here.
                                </span>
                            </div>
                        ) : (
                            <div className="playbook-table-wrap">
                                <table className="playbook-table">
                                    <thead>
                                        <tr>
                                            <th>Execution ID</th>
                                            <th>Playbook</th>
                                            <th>Trigger</th>
                                            <th>Reference</th>
                                            <th>Status</th>
                                            <th>Duration</th>
                                            <th>Started</th>
                                            <th></th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {executions.map(execution => (
                                            <tr key={execution.id}>
                                                <td className="playbook-table-id">
                                                    {execution.id}
                                                </td>
                                                <td>
                                                    <strong>
                                                        {execution.playbook_name}
                                                    </strong>
                                                </td>
                                                <td>{execution.trigger_source}</td>
                                                <td>
                                                    {execution.trigger_reference || "—"}
                                                </td>
                                                <td>
                                                    <span
                                                        className={`playbook-execution-status ${statusClass(
                                                            execution.status
                                                        )}`}
                                                    >
                                                        {execution.status}
                                                    </span>
                                                </td>
                                                <td>
                                                    {formatDuration(
                                                        execution.duration_ms
                                                    )}
                                                </td>
                                                <td>
                                                    {formatDate(execution.started_at)}
                                                </td>
                                                <td>
                                                    <button
                                                        className="playbook-view-button"
                                                        onClick={() =>
                                                            viewExecution(execution)
                                                        }
                                                    >
                                                        View
                                                        <ChevronRight size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            )}

            {/* Execution details modal */}
            {selectedExecution && (
                <div
                    className="playbook-modal-backdrop"
                    onClick={closeExecutionDetails}
                >
                    <section
                        className="playbook-execution-modal"
                        onClick={event => event.stopPropagation()}
                    >
                        <div className="playbook-modal-heading">
                            <div>
                                <span className="eyebrow">
                                    EXECUTION DETAILS
                                </span>
                                <h2>{selectedExecution.playbook_name}</h2>
                                <p>{selectedExecution.id}</p>
                            </div>

                            <button
                                onClick={closeExecutionDetails}
                                className="playbook-modal-close"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="playbook-modal-meta">
                            <div>
                                <span>Status</span>
                                <strong
                                    className={`playbook-execution-status ${statusClass(
                                        selectedExecution.status
                                    )}`}
                                >
                                    {selectedExecution.status}
                                </strong>
                            </div>
                            <div>
                                <span>Trigger</span>
                                <strong>
                                    {selectedExecution.trigger_source}
                                </strong>
                            </div>
                            <div>
                                <span>Reference</span>
                                <strong>
                                    {selectedExecution.trigger_reference || "Manual"}
                                </strong>
                            </div>
                            <div>
                                <span>Duration</span>
                                <strong>
                                    {formatDuration(selectedExecution.duration_ms)}
                                </strong>
                            </div>
                        </div>

                        <div className="playbook-modal-summary">
                            <strong>Execution Summary</strong>
                            <p>{selectedExecution.summary || "No summary available."}</p>
                            <small>
                                Started: {formatDate(selectedExecution.started_at)}
                            </small>
                            <small>
                                Completed: {formatDate(selectedExecution.completed_at)}
                            </small>
                        </div>

                        <div className="playbook-modal-steps-heading">
                            <h3>Action Results</h3>
                            <span>
                                {selectedExecution.steps?.length || 0} steps
                            </span>
                        </div>

                        <div className="playbook-result-steps">
                            {selectedExecution.steps?.map(step => (
                                <div
                                    className="playbook-result-step"
                                    key={step.id}
                                >
                                    <div className="playbook-result-icon">
                                        {step.status === "Completed" ? (
                                            <CheckCircle2 size={17} />
                                        ) : step.status === "Failed" ? (
                                            <XCircle size={17} />
                                        ) : (
                                            <Clock size={17} />
                                        )}
                                    </div>

                                    <div className="playbook-result-content">
                                        <div>
                                            <strong>
                                                {step.step_order}. {step.step_name}
                                            </strong>
                                            <span
                                                className={`playbook-execution-status ${statusClass(
                                                    step.status
                                                )}`}
                                            >
                                                {step.status}
                                            </span>
                                        </div>

                                        <p>{step.result || "No result recorded."}</p>
                                        <small>
                                            {step.action_type} ·{" "}
                                            {formatDuration(step.duration_ms)}
                                        </small>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
