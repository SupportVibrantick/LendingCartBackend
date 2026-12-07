export const API_BASE =
  import.meta.env.VITE_API_BASE || "http://localhost:4000";

/**
 * Submit a broker/lender lead (no account) → GHL contact.
 */
export async function submitPricingLead(payload) {
  const res = await fetch(
    `${API_BASE}/public/landing-leads/loan-ai-pricing-lead`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        source: payload?.source || "loan-ai-leads-landing",
      }),
    },
  );

  const json = await res.json().catch(() => ({}));

  if (!res.ok || !json.success) {
    const err = new Error(json.message || "Failed to submit lead");
    err.status = res.status;
    err.field = json.field || null;
    err.existingRole = json.existingRole || null;
    throw err;
  }

  return json;
}
