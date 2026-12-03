import { useEffect, useState } from "react";
import {
  PORTAL_AGREEMENT_APPLIES_TO,
  PORTAL_AGREEMENT_CLOSING,
  PORTAL_AGREEMENT_INTRO,
  PORTAL_AGREEMENT_SECTIONS,
  PORTAL_AGREEMENT_TITLE,
  getPortalAgreementEffectiveDate,
} from "../../lib/portalAgreement";

/** Render `**bold**` segments inside a plain string. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) =>
        i % 2 === 1 ? (
          <strong
            key={i}
            className="font-semibold text-gray-900 dark:text-white"
          >
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function AgreementBody() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
      <p className="font-semibold text-gray-900 dark:text-white">
        {PORTAL_AGREEMENT_APPLIES_TO}
      </p>
      <p>
        <strong className="font-semibold text-gray-900 dark:text-white">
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
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            {section.title}
          </h3>
          {section.blocks.map((block, idx) => {
            if (block.items) {
              const ListTag = block.ordered ? "ol" : "ul";
              return (
                <ListTag
                  key={idx}
                  className={`space-y-1.5 pl-5 ${
                    block.ordered ? "list-decimal" : "list-disc"
                  }`}
                >
                  {block.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ListTag>
              );
            }
            return (
              <p key={idx}>
                <RichText text={block.text || ""} />
              </p>
            );
          })}
        </section>
      ))}

      <p className="border-t border-gray-200 pt-4 text-xs font-bold uppercase tracking-wide text-gray-900 dark:border-gray-700 dark:text-white">
        {PORTAL_AGREEMENT_CLOSING}
      </p>
    </div>
  );
}

function AgreementModal({
  onClose,
  onAgree,
}: {
  onClose: () => void;
  onAgree: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-agreement-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4 dark:border-gray-700">
          <h2
            id="portal-agreement-title"
            className="text-lg font-bold uppercase tracking-wide text-gray-900 dark:text-white"
          >
            {PORTAL_AGREEMENT_TITLE}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <AgreementBody />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-gray-200 px-5 py-4 sm:flex-row sm:justify-end dark:border-gray-700">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onAgree}
            className="rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            I Agree &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

/**
 * Acceptance checkbox + "read full agreement" modal, used once at sign-up.
 */
export default function PortalAgreementConsent({
  checked,
  onChange,
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex items-start gap-2.5 text-sm text-gray-600 dark:text-gray-400">
        <input
          id="portal-agreement-checkbox"
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 text-brand-500 focus:ring-brand-500"
        />
        <label htmlFor="portal-agreement-checkbox" className="cursor-pointer">
          I have read and agree to the{" "}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setOpen(true);
            }}
            className="font-semibold text-brand-500 underline underline-offset-2 hover:text-brand-600"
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
