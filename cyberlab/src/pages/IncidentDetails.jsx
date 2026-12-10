
import { useEffect, useState } from "react";
import { updateIncidentStatus } from "../services/api";

import {
    updateIncidentAssignment,
    getEvidenceReviews,
    getInvestigationNotes,
    addInvestigationNote,
    updateEvidenceReview,
    updateIncidentVerdict,
} from "../services/api";
import {
    ArrowLeft,
    AlertTriangle,
    Monitor,
    UserRound,
    Clock3,
    Shield,
    Activity,
    FileSearch,
    GitBranch,
    ClipboardList,
    CheckCircle2,
    UserCheck,
    MessageSquare,
} from "lucide-react";

import { investigationData } from "../data/investigationData";

export default function IncidentDetails({ incident, onBack }) {
    const [status, setStatus] = useState(incident.status);
    const [savingStatus, setSavingStatus] = useState(false);
    const [statusError, setStatusError] = useState("");
    const [assignedAnalyst, setAssignedAnalyst] = useState(
        incident.assigned_analyst || "Unassigned"
    );

    const [savingAssignment, setSavingAssignment] = useState(false);
    const [assignmentError, setAssignmentError] = useState("");

    const [notes, setNotes] = useState([]);
    const [noteDraft, setNoteDraft] = useState("");
    const [loadingNotes, setLoadingNotes] = useState(true);
    const [notesError, setNotesError] = useState("");
    const [savingNote, setSavingNote] = useState(false);

    const [reviewedEvidence, setReviewedEvidence] = useState([]);
    const [loadingEvidence, setLoadingEvidence] = useState(true);
    const [evidenceError, setEvidenceError] = useState("");
    const [savingEvidence, setSavingEvidence] = useState([]);

    const [verdict, setVerdict] = useState(
        incident.verdict || ""
    );

    const [verdictReason, setVerdictReason] = useState(
        incident.verdict_reason || ""
    );

    const [savingVerdict, setSavingVerdict] = useState(false);
    const [verdictError, setVerdictError] = useState("");

    const [activityLog, setActivityLog] = useState([
        {
            id: 1,
            action: "Investigation opened",
            details: `Opened ${incident.id} for investigation.`,
            time: new Date().toLocaleTimeString(),
        },
    ]);

    useEffect(() => {
        async function loadNotes() {
            try {
                setLoadingNotes(true);
                setNotesError("");

                const data = await getInvestigationNotes(incident.id);

                setNotes(data);
            } catch (error) {
                setNotesError(error.message);
            } finally {
                setLoadingNotes(false);
            }
        }

        loadNotes();
    }, [incident.id]);

    useEffect(() => {
        let cancelled = false;

        async function loadEvidenceReviews() {
            try {
                setLoadingEvidence(true);
                setEvidenceError("");

                const reviews = await getEvidenceReviews(incident.id);

                if (!cancelled) {
                    setReviewedEvidence(
                        reviews
                            .filter((item) => item.reviewed === 1)
                            .map((item) => item.evidence_id)
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    setEvidenceError(error.message);
                }
            } finally {
                if (!cancelled) {
                    setLoadingEvidence(false);
                }
            }
        }

        loadEvidenceReviews();

        return () => {
            cancelled = true;
        };
    }, [incident.id]);

    // Add an entry to the analyst activity log.
    function logActivity(action, details) {
        setActivityLog((previous) => [
            {
                id: Date.now(),
                action,
                details,
                time: new Date().toLocaleTimeString(),
            },
            ...previous,
        ]);
    }

    // Change the incident's status.
    async function handleStatusChange(event) {
        const newStatus = event.target.value;

        if (newStatus === status) return;

        try {
            setSavingStatus(true);
            setStatusError("");

            await updateIncidentStatus(incident.id, newStatus);

            setStatus(newStatus);

            logActivity(
                "Status changed",
                `Incident status changed to ${newStatus}.`
            );

        } catch (error) {
            console.error("Status update failed:", error);
            setStatusError(error.message);
        } finally {
            setSavingStatus(false);
        }
    }

    // Assign the incident to an analyst.
    async function handleAssignmentChange(event) {
        const analyst = event.target.value;

        setSavingAssignment(true);
        setAssignmentError("");

        try {
            await updateIncidentAssignment(incident.id, analyst);

            setAssignedAnalyst(analyst);

            logActivity(
                "Analyst assigned",
                analyst === "Unassigned"
                    ? "Incident assignment was cleared."
                    : `Incident assigned to ${analyst}.`
            );
        } catch (error) {
            setAssignmentError(error.message);
        } finally {
            setSavingAssignment(false);
        }
    }

    // Add an investigation note.
    async function handleAddNote() {
        const content = noteDraft.trim();

        if (!content || savingNote) return;

        setSavingNote(true);
        setNotesError("");

        try {
            const newNote = await addInvestigationNote(
                incident.id,
                assignedAnalyst,
                content
            );

            setNotes((previous) => [
                newNote,
                ...previous,
            ]);

            logActivity("Investigation note added", content);
            setNoteDraft("");

        } catch (error) {
            setNotesError(error.message);
        } finally {
            setSavingNote(false);
        }
    }

    // Mark an evidence item as reviewed, or undo that action.
    async function handleEvidenceReview(evidenceId) {
        if (savingEvidence.includes(evidenceId)) return;

        if (!["Alex Morgan", "Jordan Lee", "Sam Taylor"].includes(assignedAnalyst)) {
            setEvidenceError("Assign an analyst before reviewing evidence.");
            return;
        }

        const alreadyReviewed = reviewedEvidence.includes(evidenceId);
        const newStatus = !alreadyReviewed;

        setSavingEvidence((previous) => [...previous, evidenceId]);
        setEvidenceError("");

        try {
            await updateEvidenceReview(
                incident.id,
                evidenceId,
                newStatus,
                assignedAnalyst
            );

            setReviewedEvidence((previous) =>
                newStatus
                    ? [...previous, evidenceId]
                    : previous.filter((id) => id !== evidenceId)
            );

            logActivity(
                newStatus ? "Evidence reviewed" : "Evidence review undone",
                `${evidenceId} ${newStatus ? "was marked as reviewed" : "was marked as not reviewed"}.`
            );

        } catch (error) {
            setEvidenceError(error.message);
        } finally {
            setSavingEvidence((previous) =>
                previous.filter((id) => id !== evidenceId)
            );
        }
    }

    // Record the final investigation verdict.
    async function handleSaveVerdict() {
        if (!verdict || !verdictReason.trim()) return;

        try {
            setSavingVerdict(true);
            setVerdictError("");

            await updateIncidentVerdict(
                incident.id,
                verdict,
                verdictReason.trim()
            );

            logActivity(
                "Investigation verdict recorded",
                `${verdict}: ${verdictReason.trim()}`
            );

        } catch (error) {
            setVerdictError(error.message);
        } finally {
            setSavingVerdict(false);
        }
    }
    const investigation = investigationData[incident.id];

    const endpoint = investigation?.endpoint ?? {
        hostname: incident.host,
        operatingSystem: "Windows",
        ipAddress: "Not available",
        loggedInUser: incident.user,
        lastSeen: incident.time,
    };

    const timeline = investigation?.timeline ?? [];
    const processTree = investigation?.processTree ?? [];
    const evidence = investigation?.evidence ?? [];
    const mitre = investigation?.mitre;

    return (
        <section className="investigation-page">
            <button className="investigation-back" onClick={onBack}>
                <ArrowLeft size={16} />
                Back to incidents
            </button>

            {/* Incident header */}
            <div className="investigation-header">
                <div>
                    <div className="investigation-reference">
                        <span className="eyebrow">{incident.id}</span>
                        <span className={`severity-badge severity-${incident.severity.toLowerCase()}`}>
                            {incident.severity}
                        </span>
                    </div>

                    <h1>{incident.name}</h1>
                    <p>{investigation?.summary ?? "No detailed investigation summary is available yet."}</p>
                </div>

                <div className="investigation-status">
                    <span>Status</span>
                    <strong>{incident.status}</strong>
                </div>
            </div>

            {/* Endpoint information */}
            <div className="investigation-section-heading">
                <Monitor size={17} />
                <h2>Endpoint information</h2>
            </div>

            <div className="endpoint-grid">
                <div className="endpoint-card">
                    <span>Hostname</span>
                    <strong>{endpoint.hostname}</strong>
                </div>

                <div className="endpoint-card">
                    <span>Operating system</span>
                    <strong>{endpoint.operatingSystem}</strong>
                </div>

                <div className="endpoint-card">
                    <span>IP address</span>
                    <strong>{endpoint.ipAddress}</strong>
                </div>

                <div className="endpoint-card">
                    <span>Logged-in user</span>
                    <strong>{endpoint.loggedInUser}</strong>
                </div>
            </div>

            {/* Investigation timeline */}
            <div className="investigation-panel">
                <div className="investigation-panel-heading">
                    <div>
                        <Activity size={17} />
                        <h2>Investigation timeline</h2>
                    </div>
                    <span>{timeline.length} events</span>
                </div>

                {timeline.length > 0 ? (
                    <div className="investigation-timeline">
                        {timeline.map((event, index) => (
                            <div className="timeline-event" key={`${event.time}-${index}`}>
                                <div className={`timeline-marker timeline-${event.type}`} />

                                <div className="timeline-event-content">
                                    <div className="timeline-event-top">
                                        <strong>{event.title}</strong>
                                        <span>
                                            <Clock3 size={13} />
                                            {event.time}
                                        </span>
                                    </div>

                                    <p>{event.description}</p>
                                    <small>Source: {event.source}</small>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="investigation-empty">
                        Detailed timeline data has not been added for this incident yet.
                    </p>
                )}
            </div>

            {/* Process tree */}
            <div className="investigation-panel">
                <div className="investigation-panel-heading">
                    <div>
                        <GitBranch size={17} />
                        <h2>Process tree</h2>
                    </div>
                    <span>{processTree.length} processes</span>
                </div>

                {processTree.length > 0 ? (
                    <div className="process-tree">
                        {processTree.map((process) => (
                            <div
                                className={`process-tree-item process-${process.status}`}
                                key={process.pid}
                                style={{ "--process-depth": process.depth }}
                            >
                                <div className="process-tree-content">
                                    <span className="process-tree-icon">
                                        <GitBranch size={15} />
                                    </span>

                                    <div>
                                        <strong>{process.name}</strong>
                                        <small>
                                            PID: {process.pid} · User: {process.user}
                                        </small>
                                    </div>

                                    <span className={`process-state process-state-${process.status}`}>
                                        {process.status}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="investigation-empty">
                        No process telemetry is available for this incident yet.
                    </p>
                )}
            </div>

            {/* Evidence */}
            <div className="investigation-panel">
                <div className="investigation-panel-heading">
                    <div>
                        <FileSearch size={17} />
                        <h2>Collected evidence</h2>
                    </div>
                    <span>{evidence.length} items</span>
                </div>

                {evidenceError && (
                    <p className="error-message">{evidenceError}</p>
                )}

                {loadingEvidence && (
                    <p className="investigation-empty">
                        Loading evidence reviews...
                    </p>
                )}

                {evidence.length > 0 ? (
                    <div className="evidence-list">
                        {evidence.map((item) => (
                            <div className="evidence-item" key={item.id}>
                                <div className="evidence-icon">
                                    <FileSearch size={17} />
                                </div>

                                <div className="evidence-content">
                                    <strong>{item.name}</strong>
                                    <span>{item.type} · {item.time}</span>
                                    <p>{item.description}</p>
                                    <small>Significance: {item.significance}</small>
                                </div>

                                <button
                                    className={`evidence-review-button ${reviewedEvidence.includes(item.id) ? "is-reviewed" : ""
                                        }`}
                                    onClick={() => handleEvidenceReview(item.id)}
                                    disabled={loadingEvidence || savingEvidence.includes(item.id)}
                                >
                                    <CheckCircle2 size={15} />
                                    {savingEvidence.includes(item.id)
                                        ? "Saving..."
                                        : reviewedEvidence.includes(item.id)
                                            ? "Reviewed"
                                            : "Mark reviewed"}
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="investigation-empty">
                        No evidence has been added for this incident yet.
                    </p>
                )}
            </div>

            {/* MITRE ATT&CK */}
            <div className="investigation-panel mitre-panel">
                <div className="investigation-panel-heading">
                    <div>
                        <Shield size={17} />
                        <h2>MITRE ATT&CK mapping</h2>
                    </div>
                </div>

                {mitre ? (
                    <div className="mitre-content">
                        <div className="mitre-technique">
                            <span>TECHNIQUE</span>
                            <strong>{mitre.technique}</strong>
                            <h3>{mitre.name}</h3>
                        </div>

                        <div className="mitre-description">
                            <span>TACTIC: {mitre.tactic}</span>
                            <p>{mitre.description}</p>
                        </div>
                    </div>
                ) : (
                    <p className="investigation-empty">
                        MITRE technique details have not been added yet.
                        Technique ID recorded: {incident.technique}
                    </p>
                )}
            </div>

            <div className="investigation-disclaimer">
                {/* Analyst controls */}
                <div className="investigation-panel">
                    <div className="investigation-panel-heading">
                        <div>
                            <UserCheck size={17} />
                            <h2>Analyst controls</h2>
                        </div>
                        <span>Investigation management</span>
                    </div>

                    <div className="analyst-controls-grid">
                        <label className="analyst-field">
                            <span>Assigned analyst</span>
                            <select
                                value={assignedAnalyst}
                                onChange={handleAssignmentChange}
                                disabled={savingAssignment}
                            >
                                <option value="Unassigned">Unassigned</option>
                                <option value="Alex Morgan">Alex Morgan</option>
                                <option value="Jordan Lee">Jordan Lee</option>
                                <option value="Sam Taylor">Sam Taylor</option>
                            </select>

                            {savingAssignment && (
                                <p>Saving assignment...</p>
                            )}

                            {assignmentError && (
                                <p className="error-message">{assignmentError}</p>
                            )}
                        </label>

                        <label className="analyst-field">
                            <span>Incident status</span>

                            <select
                                value={status}
                                onChange={handleStatusChange}
                                disabled={savingStatus}
                            >
                                <option value="New">New</option>
                                <option value="Under Investigation">
                                    Under Investigation
                                </option>
                                <option value="Resolved">Resolved</option>
                            </select>

                            {savingStatus && (
                                <small>Saving status...</small>
                            )}

                            {statusError && (
                                <small className="status-error">
                                    {statusError}
                                </small>
                            )}
                        </label>
                    </div>

                    <div className="evidence-progress">
                        <div>
                            <span>Evidence reviewed</span>
                            <strong>
                                {reviewedEvidence.length} / {evidence.length}
                            </strong>
                        </div>

                        <div className="evidence-progress-track">
                            <div
                                className="evidence-progress-fill"
                                style={{
                                    width: evidence.length
                                        ? `${(reviewedEvidence.length / evidence.length) * 100}%`
                                        : "0%",
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* Investigation notes */}
                <div className="investigation-panel">
                    <div className="investigation-panel-heading">
                        <div>
                            <MessageSquare size={17} />
                            <h2>Investigation notes</h2>
                        </div>
                        <span>{notes.length} notes</span>
                    </div>

                    <div className="analyst-notes-area">
                        <textarea
                            value={noteDraft}
                            onChange={(event) => setNoteDraft(event.target.value)}
                            placeholder="Document your findings, suspicious behavior, and investigation steps..."
                            rows={4}
                        />

                        <button
                            className="analyst-primary-button"
                            onClick={handleAddNote}
                            disabled={!noteDraft.trim() || savingNote}
                        >
                            {savingNote ? "Saving note..." : "Add investigation note"}
                        </button>

                        {notesError && (
                            <p className="error-message">{notesError}</p>
                        )}

                        <div className="analyst-notes-list">
                            {loadingNotes && (
                                <p className="investigation-empty">
                                    Loading investigation notes...
                                </p>
                            )}

                            {!loadingNotes && notes.map((note) => (
                                <div className="analyst-note" key={note.id}>
                                    <div>
                                        <strong>{note.analyst}</strong>
                                        <span>{note.created_at}</span>
                                    </div>
                                    <p>{note.note}</p>
                                </div>
                            ))}

                            {!loadingNotes && notes.length === 0 && (
                                <p className="investigation-empty">
                                    No investigation notes have been added yet.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Final verdict */}
                <div className="investigation-panel">
                    <div className="investigation-panel-heading">
                        <div>
                            <ClipboardList size={17} />
                            <h2>Investigation verdict</h2>
                        </div>
                        <span>Analyst assessment</span>
                    </div>

                    <div className="analyst-verdict-area">
                        <label className="analyst-field">
                            <span>Verdict</span>
                            <select
                                value={verdict}
                                onChange={(event) => setVerdict(event.target.value)}
                            >
                                <option value="">Select a verdict</option>
                                <option value="True Positive">True Positive</option>
                                <option value="False Positive">False Positive</option>
                                <option value="Inconclusive">Inconclusive</option>
                            </select>
                        </label>

                        <label className="analyst-field">
                            <span>Justification</span>
                            <textarea
                                value={verdictReason}
                                onChange={(event) => setVerdictReason(event.target.value)}
                                placeholder="Explain the evidence supporting your verdict..."
                                rows={3}
                            />
                        </label>

                        <button
                            className="analyst-primary-button"
                            onClick={handleSaveVerdict}
                            disabled={
                                !verdict ||
                                !verdictReason.trim() ||
                                savingVerdict
                            }
                        >
                            {savingVerdict ? "Saving verdict..." : "Record investigation verdict"}
                        </button>

                        {verdictError && (
                            <p className="error-message">{verdictError}</p>
                        )}
                    </div>
                </div>

                {/* Activity log */}
                <div className="investigation-panel">
                    <div className="investigation-panel-heading">
                        <div>
                            <Clock3 size={17} />
                            <h2>Analyst activity log</h2>
                        </div>
                        <span>{activityLog.length} entries</span>
                    </div>

                    <div className="analyst-activity-list">
                        {activityLog.map((entry) => (
                            <div className="analyst-activity-item" key={entry.id}>
                                <div className="analyst-activity-marker" />

                                <div>
                                    <div className="analyst-activity-heading">
                                        <strong>{entry.action}</strong>
                                        <span>{entry.time}</span>
                                    </div>
                                    <p>{entry.details}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <AlertTriangle size={15} />
                This investigation contains synthetic CyberLab training data.
            </div>
        </section>
    );
}
