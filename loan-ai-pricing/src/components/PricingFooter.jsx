export default function PricingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white px-6 py-8 text-center text-sm text-slate-500 transition-colors dark:border-white/10 dark:bg-[#07101f] dark:text-slate-400">
      © {new Date().getFullYear()} Loan Automation. All rights reserved.
    </footer>
  );
}
