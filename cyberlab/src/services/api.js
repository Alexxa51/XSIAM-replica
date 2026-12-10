const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export async function getIncidents() {
  const response = await fetch(`${API_URL}/incidents`);

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error("Could not retrieve incidents.");
  }

  return data.incidents.map((incident) => ({
    ...incident,
    user: incident.username,
  }));
}

export async function updateIncidentStatus(id, status) {
  const response = await fetch(
    `${API_URL}/incidents/${id}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to update incident.");
  }

  return {
    ...data.incident,
    user: data.incident.username,
  };
}

export async function updateIncidentAssignment(id, analyst) {
  const response = await fetch(
    `${API_URL}/incidents/${id}/assignment`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ analyst }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to assign analyst.");
  }

  return {
    ...data.incident,
    user: data.incident.username,
  };
}

// Get investigation notes
export async function getInvestigationNotes(incidentId) {
  const response = await fetch(
    `${API_URL}/incidents/${incidentId}/notes`
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Failed to retrieve investigation notes."
    );
  }

  return data.notes;
}

// Add an investigation note
export async function addInvestigationNote(
  incidentId,
  analyst,
  note
) {
  const response = await fetch(
    `${API_URL}/incidents/${incidentId}/notes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ analyst, note }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Failed to add investigation note."
    );
  }

  return data.note;
}

// Get evidence review statuses
export async function getEvidenceReviews(incidentId) {
  const response = await fetch(
    `${API_URL}/incidents/${incidentId}/evidence`
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Failed to retrieve evidence reviews."
    );
  }

  return data.evidence;
}

// Update evidence review status
export async function updateEvidenceReview(
  incidentId,
  evidenceId,
  reviewed,
  analyst
) {
  const response = await fetch(
    `${API_URL}/incidents/${incidentId}/evidence/${evidenceId}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reviewed, analyst }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Failed to update evidence review."
    );
  }

  return data.evidence;
}

// Save investigation verdict
export async function updateIncidentVerdict(
  incidentId,
  verdict,
  verdictReason
) {
  const response = await fetch(
    `${API_URL}/incidents/${incidentId}/verdict`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        verdict,
        verdictReason,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Failed to save investigation verdict."
    );
  }

  return data.incident;
}