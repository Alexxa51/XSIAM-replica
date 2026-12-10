
import { useState } from "react";
import { incidents } from "../data/mockData";
import {
  ChevronRight,
  ExternalLink,
} from "lucide-react";

export default function IncidentTable({ onSelectIncident }) {
  const [filter, setFilter] = useState("All");

  const filteredIncidents =
    filter === "All"
      ? incidents
      : incidents.filter(
          (incident) => incident.severity === filter
        );

  return (
    <div className="panel incident-panel">
      <div className="panel-header">
        <div>
          <h3>Recent Incidents</h3>
          <p>Latest security incidents requiring attention</p>
        </div>

        <button className="text-button">
          View all <ExternalLink size={14} />
        </button>
      </div>

      <div className="filter-bar">
        {["All", "Critical", "High", "Medium", "Low"].map(
          (severity) => (
            <button
              key={severity}
              className={`filter-button ${
                filter === severity ? "selected" : ""
              }`}
              onClick={() => setFilter(severity)}
            >
              {severity}
            </button>
          )
        )}
      </div>

      <div className="table-scroll">
        <table className="incident-table">
          <thead>
            <tr>
              <th>INCIDENT</th>
              <th>HOST</th>
              <th>SEVERITY</th>
              <th>STATUS</th>
              <th>TIME</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {filteredIncidents.map((incident) => (
              <tr
                key={incident.id}
                onClick={() => onSelectIncident(incident)}
              >
                <td>
                  <div className="incident-name">
                    <strong>{incident.name}</strong>
                    <span>{incident.id}</span>
                  </div>
                </td>

                <td>{incident.host}</td>

                <td>
                  <span
                    className={`severity ${incident.severity.toLowerCase()}`}
                  >
                    <span className="severity-dot"></span>
                    {incident.severity}
                  </span>
                </td>

                <td>
                  <span className="incident-status">
                    {incident.status}
                  </span>
                </td>

                <td className="time-cell">{incident.time}</td>

                <td>
                  <ChevronRight size={17} />
                </td>
              </tr>
            ))}

            {filteredIncidents.length === 0 && (
              <tr>
                <td colSpan="6" className="empty-state">
                  No incidents found for this severity.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
