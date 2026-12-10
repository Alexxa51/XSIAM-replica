
import {
  LayoutDashboard,
  ShieldAlert,
  Bell,
  Monitor,
  Network,
  GitBranch,
  Terminal,
  Crosshair,
  Workflow,
  Swords,
  GraduationCap,
  BookOpen,
  Settings,
  ChevronLeft,
  ShieldCheck,
} from "lucide-react";

const navigation = [
  {
    label: "WORKSPACE",
    items: [
      { name: "Overview", icon: LayoutDashboard },
      { name: "Incidents", icon: ShieldAlert },
      { name: "Alerts", icon: Bell, count: "18" },
      { name: "Endpoints", icon: Monitor },
      { name: "Network Activity", icon: Network },
    ],
  },
  {
    label: "INVESTIGATION",
    items: [
      { name: "Causality", icon: GitBranch },
      { name: "XQL Explorer", icon: Terminal },
      { name: "Threat Hunting", icon: Crosshair },
      { name: "Playbooks", icon: Workflow },
    ],
  },
  {
    label: "LEARNING",
    items: [
      { name: "Attack Simulator", icon: Swords },
      { name: "Training Scenarios", icon: GraduationCap },
      { name: "Reports", icon: BookOpen },
    ],
  },
];

export default function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <ShieldCheck size={23} />
        </div>

        <div>
          <h2>CYBER<span>LAB</span></h2>
          <p>SECURITY OPERATIONS</p>
        </div>

        <button className="collapse-button" title="Collapse sidebar">
          <ChevronLeft size={17} />
        </button>
      </div>

      <div className="environment">
        <span className="live-dot"></span>
        <span>TRAINING ENVIRONMENT</span>
      </div>

      <nav className="sidebar-navigation">
        {navigation.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-label">{group.label}</p>

            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.name;

              return (
                <button
                  key={item.name}
                  className={`nav-item ${active ? "active" : ""}`}
                  onClick={() => setActivePage(item.name)}
                >
                  <Icon size={18} strokeWidth={1.8} />

                  <span>{item.name}</span>

                  {item.count && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button className="nav-item">
          <Settings size={18} />
          <span>Settings</span>
        </button>

        <div className="user-profile">
          <div className="user-avatar">SA</div>
          <div>
            <strong>Security Analyst</strong>
            <p>Training Account</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
