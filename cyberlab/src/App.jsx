
import { useState } from "react";

import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Dashboard from "./pages/Dashboard";
import Incidents from "./pages/Incidents";
import IncidentDetails from "./pages/IncidentDetails";
import Endpoints from "./pages/Endpoints";
import Alerts from "./pages/Alerts";
import NetworkActivity from "./pages/NetworkActivity";
import Causality from "./pages/Causality";
import XQLExplorer from "./pages/XQLExplorer";
import ThreatHunting from "./pages/ThreatHunting";
import Playbooks from "./pages/Playbooks";

import "./index.css";

export default function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [selectedIncident, setSelectedIncident] = useState(null);

  function handleSelectIncident(incident) {
    setSelectedIncident(incident);
    setActivePage("Incident Details");
  }

  function handleNavigate(page) {
    setSelectedIncident(null);
    setActivePage(page);
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={handleNavigate}
      />

      <main className="main-area">
        <Topbar activePage={activePage} />

        <div className="page-container">
          {activePage === "Overview" && (
            <Dashboard onSelectIncident={handleSelectIncident} />
          )}

          {activePage === "Incidents" && (
            <Incidents onSelectIncident={handleSelectIncident} />
          )}

          {activePage === "Incident Details" && selectedIncident && (
            <IncidentDetails
              key={selectedIncident.id}
              incident={selectedIncident}
              onBack={() => handleNavigate("Incidents")}
            />
          )}

          {activePage === "Endpoints" && (
            <Endpoints />
          )}

          {activePage === "Alerts" && (
            <Alerts />
          )}
          {activePage === "Network Activity" && (
            <NetworkActivity />
          )}
          {activePage === "Causality" && (
            <Causality />
          )}
          {activePage === "XQL Explorer" && (
            <XQLExplorer />
          )}
          {activePage === "Threat Hunting" && (
            <ThreatHunting />
          )}
          {activePage === "Playbooks" && (
            <Playbooks />
          )}

          {activePage !== "Overview" &&
            activePage !== "Incidents" &&
            activePage !== "Endpoints" &&
            activePage !== "Alerts" &&
            activePage !== "Network Activity" &&
            activePage !== "Causality" &&
            activePage !== "XQL Explorer" &&
            activePage !== "Threat Hunting" &&
            activePage !== "Playbooks" &&
            activePage !== "Incident Details" && (
              <div className="placeholder-page">
                <span className="eyebrow">CYBERLAB MODULE</span>
                <h1>{activePage}</h1>
                <p>
                  This module will be implemented in a future
                  development phase.
                </p>
              </div>
            )}
        </div>
      </main>
    </div>
  );
}
