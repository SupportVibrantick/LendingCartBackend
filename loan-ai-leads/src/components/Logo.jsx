export default function Logo({ size = "md", className = "" }) {
  const sizes = {
    sm: { image: "h-8 w-8", title: "text-sm", subtitle: "text-[10px]" },
    md: { image: "h-10 w-10", title: "text-base", subtitle: "text-[11px]" },
    lg: { image: "h-12 w-12", title: "text-lg", subtitle: "text-xs" },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className={`${s.image} shrink-0 overflow-hidden rounded-full ring-2 ring-slate-200 shadow-lg shadow-blue-500/15`}
      >
        <img
          src="/loanAutomation.jpeg"
          alt="Loan Automation"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 text-left">
        <p
          className={`truncate font-semibold tracking-wide text-slate-900 ${s.title}`}
        >
          Loan Automation
        </p>
        <p className={`truncate text-slate-500 ${s.subtitle}`}>
          Brokers &amp; Lenders
        </p>
      </div>
    </div>
  );
}
