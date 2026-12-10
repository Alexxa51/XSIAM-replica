
export const investigationData = {
  "INC-2026-001": {
    summary:
      "Microsoft Word launched PowerShell, followed by suspicious command-line activity. The endpoint detection system generated a critical alert.",

    endpoint: {
      hostname: "WORKSTATION-04",
      operatingSystem: "Windows 11",
      ipAddress: "192.168.10.44",
      loggedInUser: "employee01",
      lastSeen: "09:42:18",
    },

    mitre: {
      tactic: "Execution",
      technique: "T1059.001",
      name: "PowerShell",
      description:
        "Adversaries may abuse PowerShell commands and scripts to execute actions on a system.",
    },

    timeline: [
      {
        time: "09:41:52",
        title: "User session activity",
        description:
          "An interactive session was active under employee01.",
        type: "info",
        source: "Windows Security Log",
      },
      {
        time: "09:42:03",
        title: "Microsoft Word launched PowerShell",
        description:
          "WINWORD.EXE created a child process named powershell.exe.",
        type: "warning",
        source: "Endpoint Process Telemetry",
      },
      {
        time: "09:42:08",
        title: "Suspicious command-line arguments",
        description:
          "PowerShell was observed with encoded-command related arguments.",
        type: "danger",
        source: "Endpoint Process Telemetry",
      },
      {
        time: "09:42:18",
        title: "Critical detection generated",
        description:
          "The endpoint detection engine flagged the process chain for investigation.",
        type: "danger",
        source: "CyberLab Detection Engine",
      },
    ],

    processTree: [
      {
        name: "explorer.exe",
        pid: 4120,
        user: "employee01",
        depth: 0,
        status: "normal",
      },
      {
        name: "WINWORD.EXE",
        pid: 6384,
        user: "employee01",
        depth: 1,
        status: "normal",
      },
      {
        name: "powershell.exe",
        pid: 7216,
        user: "employee01",
        depth: 2,
        status: "suspicious",
      },
    ],

    evidence: [
      {
        id: "EV-001",
        name: "Process creation event",
        type: "Process telemetry",
        time: "09:42:03",
        description:
          "WINWORD.EXE started powershell.exe.",
        significance: "Suspicious parent-child process relationship",
      },
      {
        id: "EV-002",
        name: "PowerShell command-line metadata",
        type: "Command-line telemetry",
        time: "09:42:08",
        description:
          "Encoded-command related arguments were observed.",
        significance: "Requires further investigation",
      },
      {
        id: "EV-003",
        name: "Detection alert",
        type: "Detection event",
        time: "09:42:18",
        description:
          "A critical detection was generated for the process chain.",
        significance: "Incident trigger",
      },
    ],
  },
};
