
import { useState } from "react";

import {
  dashboardStats,
  recentActivity,
} from "../data/mockData";

import StatCard from "../components/StatCard";
import ThreatChart from "../components/ThreatChart";
import IncidentTable from "../components/IncidentTable";

import {
  ArrowUpRight,
  Activity,
  ShieldCheck,
  Clock,
} from "lucide-react";

export default function Dashboard({ onSelectIncident }) {
  const [activityFilter, setActivityFilter] = useState("All");

  const activities = activityFilter === "All"
    ? recentActivity
    : recentActivity.filter(
        (item) => item.severity === activityFilter
      );

  return (
    <div className="dashboard">

      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <Activity size={14} />
            SECURITY OPERATIONS
          </div>

          <h1>Security Overview</h1>

          <p>
            Monitor your security environment and investigate
            potential threats.
          </p>
        </div>

        <div className="heading-actions">
          <div className="system-status">
            <span className="live-dot"></span>
            All systems operational
          </div>

          <button className="primary-button">
            <ArrowUpRight size={16} />
            Generate Report
          </button>
        </div>
      </div>

      <div className="welcome-banner">
        <div className="welcome-icon">
          <ShieldCheck size={25} />
        </div>

        <div>
          <strong>Welcome to CyberLab Security Operations</strong>
          <p>
            You are viewing a simulated security environment.
            All events and metrics are fictional training data.
          </p>
        </div>

        <span className="training-label">TRAINING MODE</span>
      </div>

      <div className="section-heading">
        <h2>Environment Overview</h2>
        <span>Simulated environment metrics</span>
      </div>

      <div className="stats-grid">
        {dashboardStats.map((stat) => (
          <StatCard key={stat.title} stat={stat} />
        ))}
      </div>

      <div className="dashboard-grid">
        <ThreatChart />

        <div className="panel activity-panel">
          <div className="panel-header">
            <div>
              <h3>Recent Activity</h3>
              <p>Latest environment events</p>
            </div>

            <Clock size={17} className="muted-icon" />
          </div>

          <div className="activity-filter">
            <select
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
            >
              <option value="All">All activity</option>
              <option value="danger">Critical</option>
              <option value="warning">Warnings</option>
              <option value="info">Information</option>
              <option value="success">Resolved</option>
            </select>
          </div>

          <div className="activity-list">
            {activities.map((item) => (
              <div className="activity-item" key={item.id}>
                <span className={`activity-indicator ${item.severity}`}>
                  <span></span>
                </span>

                <div className="activity-content">
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                  <span>{item.time}</span>
                </div>
              </div>
            ))}

            {activities.length === 0 && (
              <p className="empty-state">No activity to display.</p>
            )}
          </div>
        </div>
      </div>

      <IncidentTable onSelectIncident={onSelectIncident} />

      <footer className="dashboard-footer">
        <span>CYBERLAB // SECURITY OPERATIONS PLATFORM</span>
        <span>SIMULATED DATA · VERSION 0.1.0</span>
      </footer>

    </div>
  );
}
