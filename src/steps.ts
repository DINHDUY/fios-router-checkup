import type { Step } from "./types";

export const STEPS: Step[] = [
  { id: 0, title: "Begin Internal Audit", description: "Guided checklist for Verizon Fios G3100" },
  { id: 1, title: "Login & Firmware", description: "Open https://192.168.1.1 and record the firmware version", path: "https://192.168.1.1" },
  { id: 2, title: "Remote Administration", description: "Must be completely disabled", path: "Advanced → System Settings → Remote Administration" },
  { id: 3, title: "Port Forwarding", description: "Remove unnecessary rules", path: "Advanced → Security & Firewall → Port Forwarding" },
  { id: 4, title: "DMZ Host", description: "Must be disabled", path: "Advanced → Security & Firewall → DMZ Host" },
  { id: 5, title: "UPnP", description: "Turn Universal Plug and Play off", path: "Advanced → Devices → Universal Plug & Play" },
  { id: 6, title: "Local Port Check (Optional)", description: "nmap -Pn -p 80,443,8080,8443,22,23 192.168.1.1" },
  { id: 7, title: "Save & Reboot", description: "Save changes, reboot, and re-verify critical settings" },
];

export const CHECK_NAMES: Record<number, string> = {
  1: "Firmware Version",
  2: "Remote Administration",
  3: "Port Forwarding",
  4: "DMZ Host",
  5: "UPnP",
  6: "Local Port Check",
  7: "Save & Reboot",
};
