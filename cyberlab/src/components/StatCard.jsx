
import {
  ShieldAlert,
  Bell,
  Monitor,
  Siren,
} from "lucide-react";

const icons = {
  "shield-alert": ShieldAlert,
  bell: Bell,
  monitor: Monitor,
  siren: Siren,
};

export default function StatCard({ stat }) {
  const Icon = icons[stat.icon];

  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{stat.title}</span>

        <div className={`stat-icon ${stat.status}`}>
          <Icon size={19} />
        </div>
      </div>

      <div className="stat-value">{stat.value}</div>

      <div className="stat-change">
        <span className={`status-dot ${stat.status}`}></span>
        {stat.change}
      </div>
    </div>
  );
}
