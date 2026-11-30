import type { AuditData, Status } from "./types";
import { CHECK_NAMES } from "./steps";

export function overallStatus(data: AuditData): "PASS" | "PARTIAL" | "FAIL" {
  const checks = [1, 2, 3, 4, 5, 7];
  const fails = checks.filter((i) => data.statuses[i] === "fail").length;
  const passes = checks.filter((i) => data.statuses[i] === "pass").length;
  if (fails > 0) return "FAIL";
  if (passes < checks.length) return "PARTIAL";
  return "PASS";
}

export function statusLabel(status: Status | undefined): string {
  return status === "pass" ? "PASS" : status === "fail" ? "FAIL"
    : status === "review" ? "NEEDS REVIEW" : status === "na" ? "SKIPPED" : "NOT CHECKED";
}

export function generateMarkdown(data: AuditData): string {
  const date = data.date ? new Date(data.date).toLocaleString() : new Date().toLocaleString();
  let md = `# Fios Router Checkup Report\n\n`;
  md += `**Router:** Verizon Fios Home Router G3100  \n`;
  md += `**Date:** ${date}  \n`;
  if (data.auditor) md += `**Auditor:** ${data.auditor}  \n`;
  md += `**Firmware:** ${data.firmware || "Not recorded"}  \n\n`;
  md += `**Overall:** ${overallStatus(data)}  \n\n`;
  md += `| Check | Status | Details |\n|-------|--------|--------|\n`;

  for (let i = 1; i <= 7; i++) {
    const st = statusLabel(data.statuses[i]);
    const detail = i === 3
      ? `${data.rulesLeft ? data.rulesLeft + " rules left. " : ""}${data.notes[i] || ""}`.trim()
      : data.notes[i] || (i === 1 ? data.firmware : "—");
    md += `| ${CHECK_NAMES[i]} | ${st} | ${detail || "—"} |\n`;
  }
  return md;
}

export function generateJson(data: AuditData): string {
  return JSON.stringify({ ...data, overall: overallStatus(data) }, null, 2);
}
