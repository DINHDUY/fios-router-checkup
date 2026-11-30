import { ArrowLeft, ExternalLink, ShieldAlert } from "lucide-react";

interface Props {
  onBack: () => void;
}

export default function HowToPage({ onBack }: Props) {
  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <header className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <p className="text-sm font-semibold text-neutral-700">G3100 help</p>
            <h1 className="text-2xl font-bold tracking-tight">Find and use the router admin password</h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 font-semibold hover:bg-neutral-100"
          >
            <ArrowLeft size={16} /> Back
          </button>
        </header>

        <section className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_280px]" aria-labelledby="find-label">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
            <h2 id="find-label" className="text-lg font-semibold">1. Find the printed password</h2>
            <ol className="mt-3 list-decimal space-y-3 pl-5 leading-6 text-neutral-800">
              <li>Turn the G3100 over or look at the lower side of the router.</li>
              <li>Find the manufacturer label. Look for the field labeled <strong>Admin Password</strong>.</li>
              <li>Copy it exactly, including any letters or numbers that are easy to confuse.</li>
            </ol>
            <p className="mt-3 rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2 text-sm text-yellow-900">
              Do not confuse the admin password with the Wi-Fi name (SSID) or Wi-Fi password.
            </p>
          </div>
          <figure className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
            <img
              src="/verizon/g3100-label.png"
              alt="Official Verizon G3100 router label area showing the model information and rear ports"
              className="h-auto w-full"
            />
            <figcaption className="border-t border-neutral-200 px-3 py-2 text-xs text-neutral-600">
              Official Verizon G3100 datasheet excerpt
            </figcaption>
          </figure>
        </section>

        <section className="mt-5 rounded-xl border border-neutral-200 p-5" aria-labelledby="sign-in">
          <h2 id="sign-in" className="text-lg font-semibold">2. Sign in to the router</h2>
          <ol className="mt-3 list-decimal space-y-3 pl-5 leading-6 text-neutral-800">
            <li>Connect to the G3100 over Wi-Fi or Ethernet.</li>
            <li>
              Open <a className="font-semibold text-neutral-950 underline" href="https://192.168.1.1" target="_blank" rel="noreferrer">https://192.168.1.1</a> in a separate browser window.
            </li>
            <li>Enter <strong>admin</strong> as the username if the sign-in page asks for one.</li>
            <li>Enter the <strong>Admin Password</strong> printed on the router label.</li>
          </ol>
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-neutral-300 bg-neutral-50 p-3">
            <ShieldAlert className="mt-0.5 shrink-0" size={18} />
            <p className="text-sm leading-5 text-neutral-700">
              Never enter the password in this audit app or in an email or chat. If Verizon or this app does not open the page, verify that you are connected to the G3100 and try again.
            </p>
          </div>
        </section>

        <section className="mt-5 grid gap-5 md:grid-cols-2" aria-label="Password troubleshooting and reference">
          <div className="rounded-xl border border-neutral-200 p-5">
            <h2 className="text-lg font-semibold">If the printed password does not work</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-6 text-neutral-800">
              <li>The admin password may have been changed previously.</li>
              <li>Check any approved password manager or administrator record.</li>
              <li>Do not guess repeatedly. Recovery or factory-reset options may vary by router firmware.</li>
              <li>If a reset is necessary, understand that it may restore router defaults and may require reconnection or reactivation.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-neutral-200 p-5">
            <h2 className="text-lg font-semibold">References</h2>
            <div className="mt-3 space-y-3">
              <a
                href="https://www.verizon.com/content/dam/verizon/support/consumer/documents/internet/fios-router-datasheet.pdf"
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-2 font-semibold text-neutral-950 underline"
              >
                <ExternalLink className="mt-0.5 shrink-0" size={16} />
                Verizon Fios Router G3100 official datasheet
              </a>
              <a
                href="https://www.verizon.com/support/residential/internet/"
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-2 font-semibold text-neutral-950 underline"
              >
                <ExternalLink className="mt-0.5 shrink-0" size={16} />
                Verizon residential internet support
              </a>
            </div>
          </div>
        </section>

        <figure className="mt-5 overflow-hidden rounded-xl border border-neutral-200">
          <img
            src="/verizon/g3100-official-datasheet.png"
            alt="Official Verizon Fios Router G3100 product image and rear panel"
            className="mx-auto max-h-[520px] w-full object-contain"
          />
          <figcaption className="border-t border-neutral-200 bg-neutral-50 px-4 py-2 text-sm text-neutral-600">
            Official Verizon product illustration: Fios Router model G3100.
          </figcaption>
        </figure>
      </main>
    </div>
  );
}
