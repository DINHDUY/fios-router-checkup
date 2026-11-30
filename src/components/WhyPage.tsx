import { ArrowLeft, Bot, ExternalLink, ShieldCheck } from "lucide-react";

interface Props {
  onBack: () => void;
}

export default function WhyPage({ onBack }: Props) {
  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <header className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <p className="text-sm font-semibold text-neutral-700">G3100 risk brief</p>
            <h1 className="text-2xl font-bold tracking-tight">Why weak router configuration matters</h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 font-semibold hover:bg-neutral-100"
          >
            <ArrowLeft size={16} /> Back
          </button>
        </header>

        <section className="mt-5 rounded-xl border border-red-200 bg-red-50 p-5" aria-labelledby="automation-risk">
          <div className="flex items-start gap-3">
            <Bot className="mt-1 shrink-0 text-red-800" size={22} />
            <div>
              <h2 id="automation-risk" className="text-lg font-semibold text-red-950">AI can automate routine attacks</h2>
              <p className="mt-2 leading-6 text-red-950">
                Tools marketed as AI-powered security or “hacking” assistants, including tools referred to as Artex, may help an operator scan many routers, identify exposed management features, test common credentials, and prioritize weak targets. AI does not make an unsafe router secure or necessarily make every tool malicious, but it can reduce the time and skill required to repeat known techniques at scale.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-5 grid gap-5 md:grid-cols-2" aria-label="Router risks">
          <div className="rounded-xl border border-neutral-200 p-5">
            <h2 className="text-lg font-semibold">What may be exploited</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-6 text-neutral-800">
              <li>Remote administration left enabled, especially from the internet.</li>
              <li>Default or reused admin passwords that are still active.</li>
              <li>Outdated router software with known vulnerabilities.</li>
              <li>Port-forwarding or DMZ rules that expose a device or service.</li>
              <li>UPnP rules that create unexpected internet-facing access.</li>
              <li>Weak Wi-Fi authentication or credentials shared across too many people.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-neutral-200 p-5">
            <h2 className="text-lg font-semibold">Potential impact</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-6 text-neutral-800">
              <li>Unauthorized changes to DNS, firewall, Wi-Fi, or forwarding settings.</li>
              <li>Internet exposure of cameras, computers, storage, or management services.</li>
              <li>Traffic interception or redirection where a router or device is compromised.</li>
              <li>Loss of network privacy and continued access after the initial discovery.</li>
              <li>Malware distribution or unwanted use of the connection.</li>
            </ul>
          </div>
        </section>

        <section className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 p-5" aria-labelledby="reduce-risk">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 shrink-0" size={22} />
            <div>
              <h2 id="reduce-risk" className="text-lg font-semibold">Reduce the risk</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 leading-6 text-neutral-800">
                <li>Keep G3100 firmware current and apply Verizon-provided updates.</li>
                <li>Use a unique, strong router admin password instead of the printed default.</li>
                <li>Disable remote administration unless there is a specific, managed need.</li>
                <li>Turn off UPnP and remove unused port-forwarding and DMZ rules.</li>
                <li>Use WPA2-AES or WPA3 on Wi-Fi and change weak or shared Wi-Fi passwords.</li>
                <li>Keep guests and untrusted devices away from sensitive systems.</li>
              </ol>
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-xl border border-yellow-300 bg-yellow-50 p-5" aria-labelledby="app-limit">
          <h2 id="app-limit" className="text-lg font-semibold text-yellow-950">What this app does</h2>
          <p className="mt-2 leading-6 text-yellow-950">
            This app is intended to review and document router settings; it does not change router configuration, exploit vulnerabilities, crack passwords, or disable security controls. The automated check only inspects the local G3100 for the items included in this audit.
          </p>
        </section>

        <section className="mt-5 rounded-xl border border-neutral-200 p-5" aria-labelledby="references">
          <h2 id="references" className="text-lg font-semibold">Trusted references</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <a
              href="https://www.cisa.gov/secure-our-world"
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-2 font-semibold underline"
            >
              <ExternalLink className="mt-0.5 shrink-0" size={16} />
              CISA — Secure Our World
            </a>
            <a
              href="https://www.cisa.gov/resources-tools/resources/free-cybersecurity-services-and-tools"
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-2 font-semibold underline"
            >
              <ExternalLink className="mt-0.5 shrink-0" size={16} />
              CISA — Cyber Hygiene Services
            </a>
            <a
              href="https://www.nist.gov/cyberframework"
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-2 font-semibold underline"
            >
              <ExternalLink className="mt-0.5 shrink-0" size={16} />
              NIST Cybersecurity Framework
            </a>
            <a
              href="https://www.verizon.com/support/residential/internet/"
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-2 font-semibold underline"
            >
              <ExternalLink className="mt-0.5 shrink-0" size={16} />
              Verizon residential internet support
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
