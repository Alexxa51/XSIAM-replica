
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { threatActivity } from "../data/mockData";
import { useState } from "react";

export default function ThreatChart() {
  const [visible, setVisible] = useState({
    critical: true,
    high: true,
    medium: true,
  });

  function toggleSeries(name) {
    setVisible((previous) => ({
      ...previous,
      [name]: !previous[name],
    }));
  }

  return (
    <div className="panel chart-panel">
      <div className="panel-header">
        <div>
          <h3>Threat Activity</h3>
          <p>Security events detected over the last 24 hours</p>
        </div>

        <select className="period-select" defaultValue="24h">
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
        </select>
      </div>

      <div className="chart-legend">
        {[
          { name: "critical", label: "Critical" },
          { name: "high", label: "High" },
          { name: "medium", label: "Medium" },
        ].map((item) => (
          <button
            key={item.name}
            className={`legend-item ${visible[item.name] ? "" : "muted"}`}
            onClick={() => toggleSeries(item.name)}
          >
            <span className={`legend-dot ${item.name}`}></span>
            {item.label}
          </button>
        ))}
      </div>

      <div className="chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={threatActivity}>
            <defs>
              <linearGradient id="criticalGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>

              <linearGradient id="highGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>

              <linearGradient id="mediumGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="#252d3b" strokeDasharray="3 3" />

            <XAxis
              dataKey="time"
              stroke="#778397"
              tick={{ fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />

            <YAxis
              stroke="#778397"
              tick={{ fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={30}
            />

            <Tooltip
              contentStyle={{
                background: "#151c28",
                border: "1px solid #303c4f",
                borderRadius: "8px",
                color: "#fff",
              }}
            />

            {visible.medium && (
              <Area
                type="monotone"
                dataKey="medium"
                name="Medium"
                stroke="#3b82f6"
                fill="url(#mediumGradient)"
                strokeWidth={2}
              />
            )}

            {visible.high && (
              <Area
                type="monotone"
                dataKey="high"
                name="High"
                stroke="#f59e0b"
                fill="url(#highGradient)"
                strokeWidth={2}
              />
            )}

            {visible.critical && (
              <Area
                type="monotone"
                dataKey="critical"
                name="Critical"
                stroke="#ef4444"
                fill="url(#criticalGradient)"
                strokeWidth={2}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
