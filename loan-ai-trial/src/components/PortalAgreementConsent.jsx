import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  PORTAL_AGREEMENT_APPLIES_TO,
  PORTAL_AGREEMENT_CLOSING,
  PORTAL_AGREEMENT_INTRO,
  PORTAL_AGREEMENT_SECTIONS,
  PORTAL_AGREEMENT_TITLE,
  getPortalAgreementEffectiveDate,
} from "../lib/portalAgreement";

/** Render `**bold**` segments inside a plain string. */
function RichText({ text }) {
  return text.split("**").map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-slate-900 dark:text-white">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function AgreementBody() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <p className="font-semibold text-slate-900 dark:text-white">
        {PORTAL_AGREEMENT_APPLIES_TO}
      </p>
      <p>
        <strong className="font-semibold text-slate-900 dark:text-white">
          Effective Date:
        </strong>{" "}
        {getPortalAgreementEffectiveDate()}
      </p>

      {PORTAL_AGREEMENT_INTRO.map((text) => (
        <p key={text}>
          <RichText text={text} />
        </p>
      ))}

      {PORTAL_AGREEMENT_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-2.5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {section.title}
          </h3>
          {section.blocks.map((block, idx) =>
            block.items ? (
              block.ordered ? (
                <ol key={idx} className="list-decimal space-y-1.5 pl-5">
                  {block.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              ) : (
                <ul key={idx} className="list-disc space-y-1.5 pl-5">
                  {block.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )
            ) : (
              <p key={idx}>
                <RichText text={block.text} />
              </p>
            ),
          )}
        </section>
      ))}

      <p className="border-t border-slate-200 pt-4 text-xs font-bold uppercase tracking-wide text-slate-900 dark:border-white/10 dark:text-white">
        {PORTAL_AGREEMENT_CLOSING}
      </p>
    </div>
  );
}

function AgreementModal({ onClose, onAgree }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-agreement-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0f1428]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h2
            id="portal-agreement-title"
            className="text-lg font-bold uppercase tracking-wide text-slate-900 dark:text-white"
          >
            {PORTAL_AGREEMENT_TITLE}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <AgreementBody />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-5 py-4 sm:flex-row sm:justify-end dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onAgree}
            className="rounded-xl bg-linear-to-r from-blue-500 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:from-blue-600 hover:to-indigo-600"
          >
            I Agree &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Acceptance checkbox + "read full agreement" modal, used once at sign-up.
 */
export default function PortalAgreementConsent({
  checked,
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
        <input
          id="portal-agreement-checkbox"
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        />
        <label htmlFor="portal-agreement-checkbox" className="cursor-pointer">
          I have read and agree to the{" "}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setOpen(true);
            }}
            className="font-semibold text-blue-600 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {PORTAL_AGREEMENT_TITLE}
          </button>
          .
        </label>
      </div>

      {open && (
        <AgreementModal
          onClose={() => setOpen(false)}
          onAgree={() => {
            onChange(true);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
