import { CheckCircle2, ReceiptText, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/src/components/layout/Logo";

const FEATURES = [
  { icon: ReceiptText, title: "Invoices in seconds", text: "Line items, live totals and exact paise maths." },
  { icon: CheckCircle2, title: "Know who has paid", text: "Paid, unpaid and overdue at a glance." },
  { icon: Zap, title: "Stay in the loop", text: "Notifications whenever an invoice is created." },
];

/** Split screen: denim brand panel (desktop) + the form. Doubles as Billora's landing page. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section
        aria-label="About Billora"
        className="relative hidden overflow-hidden bg-[#0f2747] p-12 text-white lg:flex lg:flex-col xl:p-16"
      >
        {/* denim texture: soft diagonal stitching + glow */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, #fff 0 1px, transparent 1px 7px), repeating-linear-gradient(-45deg, #fff 0 1px, transparent 1px 9px)",
          }}
        />
        <div aria-hidden className="absolute -top-32 -right-32 size-[28rem] rounded-full bg-[#2f7de0]/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-[#1560bd]/50 blur-3xl" />

        <div className="relative">
          <Logo textClassName="text-white text-xl" />
        </div>

        <div className="relative my-auto max-w-lg py-12">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#c9d6ea] ring-1 ring-white/15">
            <ShieldCheck className="size-3.5" aria-hidden /> Simple, secure billing
          </p>
          <h1 className="font-display text-4xl leading-tight font-bold xl:text-5xl">
            Billing that feels as easy as your favourite jeans.
          </h1>
          <p className="mt-4 text-lg text-[#c9d6ea]">
            Create invoices, manage customers and track every rupee, all in one place.
          </p>

          <ul className="mt-10 space-y-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-[#a9b9d1]">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-[#a9b9d1]">© {2026} Billora</p>
      </section>

      <main className="flex items-center justify-center bg-surface/60 px-4 py-10 sm:px-8">{children}</main>
    </div>
  );
}
