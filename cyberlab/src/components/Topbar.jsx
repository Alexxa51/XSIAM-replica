
import {
  Search,
  Bell,
  ChevronDown,
  Command,
} from "lucide-react";

export default function Topbar({ activePage }) {
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>CyberLab</span>
        <span className="breadcrumb-divider">/</span>
        <strong>{activePage}</strong>
      </div>

      <div className="topbar-actions">
        <button className="search-button">
          <Search size={16} />
          <span>Search anything...</span>
          <kbd><Command size={11} /> K</kbd>
        </button>

        <button className="notification-button">
          <Bell size={19} />
          <span className="notification-dot"></span>
        </button>

        <button className="topbar-user">
          <div className="user-avatar">SA</div>
          <ChevronDown size={15} />
        </button>
      </div>
    </header>
  );
}
