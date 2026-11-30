import { Download, FileJson, Printer, RotateCcw } from "lucide-react";
import type { AuditData } from "../types";
import { CHECK_NAMES } from "../steps";
import { overallStatus, statusLabel } from "../report";

interface Props {
  data: AuditData;
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onRestart: () => void;
}

export default function ReportView({ data, onExportMarkdown, onExportJson, onRestart }: Props) {
  const overall = overallStatus(data);
  const badge =
    overall === "PASS"
      ? "border-green-300 text-green-800"
      : overall === "PARTIAL"
        ? "border-yellow-400 text-yellow-900"
        : "border-red-300 text-red-800";

  return (
    <div className="min-h-screen bg-white text-neutral-950 p-6">
      <div className="max-w-3xl mx-auto">
        <header className="text-center mb-6">
          <h1 className="text-2xl font-bold">Fios Router Checkup Report</h1>
          <p className="text-neutral-600 text-sm mt-1">Verizon Fios · Desktop Edition</p>
        </header>

        <div className={`text-center py-3 rounded-xl border bg-neutral-50 font-bold text-lg mb-6 ${badge}`}>
          Overall: {overall}
        </div>

        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5 mb-6 text-sm space-y-1">
          <div><span className="text-neutral-600">Date:</span> {data.date ? new Date(data.date).toLocaleString() : new Date().toLocaleString()}</div>
          {data.auditor && <div><span className="text-neutral-600">Auditor:</span> {data.auditor}</div>}
          <div><span className="text-neutral-600">Firmware:</span> {data.firmware || "Not recorded"}</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl overflow-x-auto mb-6">
          <table className="w-full text-sm">
            <thead className="bg-neutral-100 text-neutral-700">
              <tr>
                <th className="text-left px-4 py-2">Check</th>
                <th className="text-left px-4 py-2">Status</th>
                <th className="text-left px-4 py-2">Details</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5, 6, 7].map((i) => {
                const st = data.statuses[i];
                const detail = i === 3
                  ? `${data.rulesLeft ? data.rulesLeft + " rules left. " : ""}${data.notes[i] || ""}`.trim()
                  : data.notes[i] || (i === 1 ? data.firmware : "—");
                const color =
                  st === "pass" ? "text-green-800" : st === "fail" ? "text-red-800" : st === "review" ? "text-yellow-900" : "text-neutral-600";
                return (
                  <tr key={i} className="border-t border-neutral-200">
                    <td className="px-4 py-2">{CHECK_NAMES[i]}</td>
                    <td className={`px-4 py-2 font-semibold uppercase ${color}`}>{statusLabel(st)}</td>
                    <td className="px-4 py-2 text-neutral-700">{detail || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-3">
          <button onClick={onExportMarkdown} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-700 font-medium">
            <Download size={16} /> Save Markdown
          </button>
          <button onClick={onExportJson} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 font-medium">
            <FileJson size={16} /> Save JSON
          </button>
          <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 font-medium">
            <Printer size={16} /> Print
          </button>
          <button onClick={onRestart} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 font-medium">
            <RotateCcw size={16} /> Start New Audit
          </button>
        </div>
      </div>
    </div>
  );
}
