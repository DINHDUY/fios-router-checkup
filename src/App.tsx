import { useRef, useState } from "react";
import { Channel, invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { AlertCircle, Check, Circle, ClipboardCheck, ExternalLink, HelpCircle, LoaderCircle, ShieldCheck, ShieldAlert } from "lucide-react";
import type { AuditData, Status } from "./types";
import { STEPS } from "./steps";
import { generateMarkdown, generateJson } from "./report";
import ReportView from "./components/ReportView";
import HowToPage from "./components/HowToPage";
import WhyPage from "./components/WhyPage";

const EMPTY: AuditData = { auditor: "", firmware: "", rulesLeft: "", statuses: {}, notes: {} };
const CHECK_MAP: Record<string, number> = {
  firmware: 1, "remote-admin": 2, "port-forwarding": 3, dmz: 4, upnp: 5, "port-check": 6,
};
const AUTOMATED_CHECKS = ["firmware", "remote-admin", "port-forwarding", "dmz", "upnp"];

type TimelineStatus = "pending" | "running" | "pass" | "fail" | "review" | "skip";
interface Finding {
  check: string;
  status: "pass" | "fail" | "skip" | "unknown";
  detail: string;
  firmware?: string;
  rules_left?: number | null;
}
type AuditEvent =
  | { type: "progress"; message: string; check?: string }
  | ({ type: "finding" } & Finding);
interface SidecarReport {
  firmware: string;
  rules_left: number | null;
  findings: Finding[];
}

const STEP_TEXT: Record<number, { title: string; description: string; guidance: string }> = {
  1: { title: "Router software", description: "Find the software version running on your router.", guidance: "Compare this version with the latest version provided by Verizon." },
  2: { title: "Remote access", description: "Check whether your router can be managed from outside your home.", guidance: "In your router settings, turn off remote administration for both IPv4 and IPv6." },
  3: { title: "Port forwarding", description: "Look for rules that allow outside connections to your devices.", guidance: "Review each rule and remove only those you know you no longer need." },
  4: { title: "DMZ host", description: "Check whether a device is exposed to the internet.", guidance: "In your router settings, turn off the DMZ host." },
  5: { title: "UPnP", description: "Check whether devices can automatically open connections.", guidance: "In your router settings, turn off UPnP and apply the change. Some games and devices may need it." },
  6: { title: "Extra connection check", description: "Optional: ask someone with network experience to check open ports.", guidance: "This check is not run automatically." },
  7: { title: "Save and check again", description: "If you made changes, save them and check the settings again.", guidance: "Restart the router only if needed. This app does not change settings or restart your router." },
};

const STATUS_LABEL: Record<TimelineStatus, string> = {
  pending: "Not checked", running: "Checking", pass: "Passed", fail: "Failed",
  review: "Needs review", skip: "Skipped",
};
const STATUS_STYLE: Record<TimelineStatus, string> = {
  pending: "border-neutral-300 bg-neutral-100 text-neutral-700",
  running: "border-neutral-500 bg-neutral-100 text-neutral-900",
  pass: "border-green-300 bg-green-50 text-green-800",
  fail: "border-red-300 bg-red-50 text-red-800",
  review: "border-yellow-400 bg-yellow-50 text-yellow-900",
  skip: "border-neutral-300 bg-neutral-100 text-neutral-700",
};

function findingStatus(status: Finding["status"]): TimelineStatus {
  return status === "unknown" ? "review" : status;
}

export default function App() {
  const [data, setData] = useState<AuditData>(EMPTY);
  const [showReport, setShowReport] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runMessage, setRunMessage] = useState<string | null>(null);
  const [routerWindowOpen, setRouterWindowOpen] = useState(false);
  const [routerMessage, setRouterMessage] = useState("");
  const [routerError, setRouterError] = useState<string | null>(null);
  const [progressMessage, setProgressMessage] = useState("");
  const [timeline, setTimeline] = useState<Record<number, TimelineStatus>>({});
  const [selectedStep, setSelectedStep] = useState(1);
  const followProgress = useRef(true);
  const [autoDetails, setAutoDetails] = useState<Record<number, string>>({});

  const statusFor = (id: number): TimelineStatus => {
    if (timeline[id]) return timeline[id];
    const status = data.statuses[id];
    return status === "pass" ? "pass" : status === "fail" ? "fail" : status === "review" ? "review" : status === "na" ? "skip" : "pending";
  };
  const setStatus = (id: number, status: Status) => {
    setData((prev) => ({ ...prev, statuses: { ...prev.statuses, [id]: status } }));
    setTimeline((prev) => ({ ...prev, [id]: status === "pass" ? "pass" : status === "fail" ? "fail" : "skip" }));
  };
  const applyFinding = (finding: Finding) => {
    const id = CHECK_MAP[finding.check];
    if (id === undefined) return;
    const status = findingStatus(finding.status);
    setTimeline((prev) => ({ ...prev, [id]: status }));
    setAutoDetails((prev) => ({ ...prev, [id]: finding.detail }));
    setData((prev) => ({
      ...prev,
      firmware: finding.firmware || prev.firmware,
      rulesLeft: finding.rules_left != null ? String(finding.rules_left) : prev.rulesLeft,
      statuses: { ...prev.statuses, [id]: finding.status === "unknown" ? "review" : finding.status === "skip" ? "na" : finding.status },
    }));
  };

  const runAutomation = async () => {
    setRunning(true);
    setRunError(null);
    setRouterError(null);
    setRunMessage(null);
    setProgressMessage("Opening a sign-in window...");
    followProgress.current = true;
    setSelectedStep(1);
    setData((prev) => ({
      ...prev,
      firmware: "",
      rulesLeft: "",
      statuses: { ...prev.statuses, ...Object.fromEntries(AUTOMATED_CHECKS.map((check) => [CHECK_MAP[check], null])) },
    }));
    setTimeline((prev) => ({ ...prev, ...Object.fromEntries(AUTOMATED_CHECKS.map((check) => [CHECK_MAP[check], "pending"])) }));
    setAutoDetails((prev) => Object.fromEntries(
      Object.entries(prev).filter(([id]) => !AUTOMATED_CHECKS.some((check) => CHECK_MAP[check] === Number(id))),
    ));
    let activeCheck: number | undefined;
    try {
      const received = new Set<string>();
      const onEvent = new Channel<AuditEvent>((event) => {
        if (event.type === "progress") {
          setProgressMessage(event.check ? `Checking ${STEP_TEXT[CHECK_MAP[event.check]]?.title ?? "your router"}...`
            : "Sign in to your router in the separate window. Do not enter your password here.");
          if (event.check && CHECK_MAP[event.check] !== undefined) {
            const id = CHECK_MAP[event.check];
            activeCheck = id;
            setTimeline((prev) => ({ ...prev, [id]: "running" }));
            if (followProgress.current) setSelectedStep(id);
          }
        } else if (event.type === "finding") {
          received.add(event.check);
          if (CHECK_MAP[event.check] === activeCheck) activeCheck = undefined;
          applyFinding(event);
        }
      });
      const raw = await invoke<string>("run_audit", { router: "https://192.168.1.1", checks: AUTOMATED_CHECKS, onEvent });
      const report = JSON.parse(raw) as SidecarReport;
      if (!Array.isArray(report.findings) || !report.findings.length ||
          report.findings.some((finding) => !["pass", "fail", "skip", "unknown"].includes(finding.status))) {
        throw new Error("The audit returned an invalid report.");
      }
      for (const finding of report.findings) {
        if (!received.has(finding.check)) {
          applyFinding({ ...finding, firmware: report.firmware, rules_left: report.rules_left });
        }
      }
      const attention = report.findings.find((finding) => finding.status === "fail")
        ?? report.findings.find((finding) => finding.status === "unknown");
      if (attention && followProgress.current && CHECK_MAP[attention.check] !== undefined) {
        setSelectedStep(CHECK_MAP[attention.check]);
      }
      setRunMessage(attention ? "Finished. Some checks need your attention." : "Finished. Your automatic checks are complete.");
    } catch (error) {
      setRunError(String(error));
      if (activeCheck !== undefined) {
        const id = activeCheck;
        setTimeline((prev) => ({ ...prev, [id]: "review" }));
        setData((prev) => ({ ...prev, statuses: { ...prev.statuses, [id]: "review" } }));
      }
    } finally {
      setProgressMessage("");
      setRunning(false);
    }
  };

  const openRouterCheck = async (check: string) => {
    setRouterWindowOpen(true);
    setRouterError(null);
    setRunError(null);
    setRunMessage(null);
    setRouterMessage("Opening the router sign-in window...");
    try {
      const onEvent = new Channel<{ stage?: string }>((event) => {
        setRouterMessage(event.stage === "ready"
          ? "The settings page is open. Close the browser window when you’re done."
          : "Sign in to your router in the separate browser window. Never enter your password in this app.");
      });
      await invoke("open_router_check", { check, onEvent });
      setRouterMessage("");
    } catch (error) {
      setRouterMessage("");
      setRouterError(String(error));
    } finally {
      setRouterWindowOpen(false);
    }
  };

  const reportNotes = { ...data.notes };
  for (const [id, detail] of Object.entries(autoDetails)) {
    if (detail) reportNotes[Number(id)] = [detail, data.notes[Number(id)]].filter(Boolean).join(" ");
  }
  const reportData = { ...data, notes: reportNotes };
  const exportFile = async (kind: "md" | "json") => {
    const content = kind === "md" ? generateMarkdown(reportData) : generateJson(reportData);
    const path = await save({
      defaultPath: `fios-router-checkup-${new Date().toISOString().slice(0, 10)}.${kind}`,
      filters: [{ name: kind === "md" ? "Markdown" : "JSON", extensions: [kind] }],
    });
    if (path) await writeTextFile(path, content);
  };

  if (showHowTo) {
    return <HowToPage onBack={() => setShowHowTo(false)} />;
  }

  if (showWhy) {
    return <WhyPage onBack={() => setShowWhy(false)} />;
  }

  if (showReport) {
    return <ReportView data={reportData} onExportMarkdown={() => exportFile("md")}
      onExportJson={() => exportFile("json")}
      onRestart={() => { setShowReport(false); setData(EMPTY); setTimeline({}); setSelectedStep(1); setAutoDetails({}); setRunError(null); setRunMessage(null); setRouterError(null); setRouterMessage(""); }} />;
  }

  const finished = AUTOMATED_CHECKS.filter((check) => CHECK_MAP[check] in autoDetails).length;
  const step = STEPS[selectedStep];
  const id = step.id;
  const status = statusFor(id);
  const info = STEP_TEXT[id];
  return (
    <div className="flex min-h-screen flex-col bg-white px-4 py-4 text-neutral-950 sm:px-6">
      <main className="mx-auto w-full max-w-6xl flex-1">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-neutral-50 text-neutral-900"><ShieldCheck size={21} /></div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Fios Router Checkup</h1>
              <p className="text-base text-neutral-700">Reduce the risk of AI-assisted hacking tools targeting your home router.</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => setShowHowTo(true)}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold hover:bg-neutral-100">
              <HelpCircle size={16} /> How-to
            </button>
            <button type="button" onClick={() => setShowWhy(true)}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold hover:bg-neutral-100">
              <ShieldAlert size={16} /> Why
            </button>
            <button type="button" onClick={runAutomation} disabled={running || routerWindowOpen}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:cursor-not-allowed disabled:opacity-60">
              {running ? <LoaderCircle size={16} className="animate-spin" /> : <ClipboardCheck size={16} />}
              {running ? "Checking..." : "Run automated check"}
            </button>
          </div>
        </header>

        {running && <p role="status" className="mt-3 text-sm text-neutral-800">{progressMessage || "Working..."}</p>}
        {routerMessage && <p role="status" className="mt-3 text-sm text-neutral-800">{routerMessage}</p>}
        {routerError && <div role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
          <p>We couldn’t open the settings page. Check your connection and try again.</p>
          <details className="mt-2"><summary className="cursor-pointer">Technical details</summary><p className="mt-1 break-words">{routerError}</p></details>
        </div>}
        {runError && <div role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
            <p>We couldn’t finish the check. Make sure you’re connected to your router, then try again or complete the remaining steps manually.</p>
            <details className="mt-2"><summary className="cursor-pointer">Technical details</summary><p className="mt-1 break-words">{runError}</p></details>
          </div>}
        {runMessage && <p role="status" className="mt-3 text-sm text-neutral-800">{runMessage}</p>}

        <section className="mt-3" aria-labelledby="steps-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="steps-heading" className="text-lg font-semibold">Checkup steps</h2>
          <span className="text-sm text-neutral-700">{finished} of 5 automatic checks finished</span>
        </div>
        <div role="progressbar" aria-label="Automatic check progress" aria-valuemin={0} aria-valuemax={5} aria-valuenow={finished}
          aria-valuetext={`${finished} of 5 automatic checks finished`} className="mb-2 h-1 overflow-hidden rounded-full bg-neutral-200">
          <div className="h-full rounded-full bg-neutral-900 transition-[width] duration-300" style={{ width: `${finished / 5 * 100}%` }} />
        </div>
        <div className="overflow-x-auto rounded-xl bg-neutral-100 p-2" aria-label="Scroll to see all checkup steps">
          <ol className="grid min-w-[1030px] grid-cols-7 gap-2">
            {STEPS.slice(1).map((item) => {
              const itemStatus = statusFor(item.id);
              const selected = selectedStep === item.id;
              return (
                <li key={item.id} className="min-w-0">
                  <button type="button" aria-pressed={selected} aria-controls={selected ? "step-details" : undefined}
                    onClick={() => { followProgress.current = false; setSelectedStep(item.id); }}
                    className={`step-card flex h-full min-h-24 w-full flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${selected ? "step-card-selected border-neutral-800" : "border-neutral-300"}`}>
                    <span className="text-sm text-neutral-700">Step {item.id}{item.id >= 6 ? " · Manual" : ""}</span>
                    <span className="min-h-10 text-base font-semibold leading-5">{STEP_TEXT[item.id].title}</span>
                    <span className={`mt-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-sm font-medium ${STATUS_STYLE[itemStatus]}`}>
                      <span aria-hidden="true">{itemStatus === "pass" ? <Check size={12} /> : itemStatus === "fail" || itemStatus === "review" ? <AlertCircle size={12} /> : itemStatus === "running" ? <LoaderCircle size={12} className="animate-spin" /> : <Circle size={10} />}</span>
                      {STATUS_LABEL[itemStatus]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="mt-1 text-sm text-neutral-700">Select a step for details.<span className="min-[1100px]:hidden"> Scroll sideways to see all steps.</span></p>
        <div id="step-details" className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-base">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">Step {id}: {info.title}</h3>
            <span className={`rounded-full border px-2.5 py-1 text-sm font-semibold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2 md:gap-8">
          <div>
          <p className="leading-6 text-neutral-800">{info.description}</p>
          {autoDetails[id] && <p className="mt-2 rounded-lg bg-white px-3 py-2 text-neutral-800"><span className="font-semibold">Result:</span> {autoDetails[id]}</p>}
          <p className="mt-2 leading-6 text-neutral-800">{info.guidance}</p>
          {step.path && <p className="mt-2 text-sm leading-5 text-neutral-700">Where to find it: {step.path}</p>}
          <div className="mt-3">
            <button type="button" disabled={running || routerWindowOpen || id > AUTOMATED_CHECKS.length}
              onClick={() => openRouterCheck(AUTOMATED_CHECKS[id - 1])}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-2 font-semibold hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50">
              <ExternalLink size={16} /> Take me there
            </button>
            {id === 6 && <p className="mt-2 text-sm text-neutral-700">This optional check is performed outside the router settings.</p>}
            {id === 7 && <p className="mt-2 text-sm text-neutral-700">Save changes on each settings page, then check those settings again.</p>}
          </div>
          </div>
          <div>
          {id === 1 && <div><label htmlFor="firmware" className="mb-1 block font-medium">Software version</label><input id="firmware" disabled={running} value={data.firmware} onChange={(e) => setData((prev) => ({ ...prev, firmware: e.target.value }))} placeholder="Enter the version" className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2" /></div>}
          {id === 3 && <div><label htmlFor="rules-left" className="mb-1 block font-medium">Rules remaining</label><input id="rules-left" disabled={running} value={data.rulesLeft} onChange={(e) => setData((prev) => ({ ...prev, rulesLeft: e.target.value }))} placeholder="Enter the number" className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2" /></div>}
          <div className={id === 1 || id === 3 ? "mt-3" : ""}><p className="mb-2 font-medium">Update this step manually</p><div className="flex flex-wrap gap-2">
            <button type="button" disabled={running} aria-pressed={data.statuses[id] === "pass"} onClick={() => setStatus(id, "pass")} className={`rounded-lg border px-3 py-2 disabled:opacity-50 ${data.statuses[id] === "pass" ? "border-green-600 bg-green-50 text-green-800" : "border-neutral-300 bg-white hover:bg-neutral-100"}`}>Mark passed</button>
            <button type="button" disabled={running} aria-pressed={data.statuses[id] === "fail"} onClick={() => setStatus(id, "fail")} className={`rounded-lg border px-3 py-2 disabled:opacity-50 ${data.statuses[id] === "fail" ? "border-red-600 bg-red-50 text-red-800" : "border-neutral-300 bg-white hover:bg-neutral-100"}`}>Mark failed</button>
            {id === 6 && <button type="button" disabled={running} aria-pressed={data.statuses[id] === "na"} onClick={() => setStatus(id, "na")} className={`rounded-lg border px-3 py-2 disabled:opacity-50 ${data.statuses[id] === "na" ? "border-neutral-900 bg-neutral-200" : "border-neutral-300 bg-white hover:bg-neutral-100"}`}>Skip</button>}
          </div></div>
          <label htmlFor={`notes-${id}`} className="mb-1 mt-2 block font-medium">Notes <span className="font-normal text-neutral-700">(optional)</span></label>
          <textarea id={`notes-${id}`} disabled={running} rows={2} value={data.notes[id] || ""} onChange={(e) => setData((prev) => ({ ...prev, notes: { ...prev.notes, [id]: e.target.value } }))} className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2" />
          </div>
          </div>
        </div>
        </section>
      </main>
      <div className="mx-auto mt-2 flex w-full max-w-6xl justify-end">
        <button type="button" disabled={running || routerWindowOpen} onClick={() => { setData((prev) => ({ ...prev, date: new Date().toISOString() })); setShowReport(true); }}
          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold hover:bg-neutral-100 disabled:opacity-50">View report</button>
      </div>
    </div>
  );
}
