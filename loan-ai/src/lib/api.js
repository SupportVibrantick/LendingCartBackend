export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

/**
 * Fetch active subscription packages for public pricing pages.
 * @returns {Promise<{ packages: import('../types/pricing').SubscriptionPackage[], addOns: import('../types/pricing').SubscriptionAddOn[] }>}
 */
export async function fetchSubscriptionPackages() {
  const res = await fetch(`${API_BASE}/common/subscriptions`);

  const json = await res.json();

  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load pricing");
  }

  return {
    packages: json.data || [],
    addOns: json.addOns || [],
  };
}

/**
 * Submit a book-demo request from the Loan AI marketing site.
 */
export async function submitBookDemoRequest(payload) {
  const res = await fetch(`${API_BASE}/public/landing-leads/loan-ai-book-demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const json = await res.json();

  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to submit demo request");
  }

  return json;
}

/**
 * Submit a broker/lender pricing lead (no account) → GHL contact.
 */
export async function submitPricingLead(payload) {
  const res = await fetch(
    `${API_BASE}/public/landing-leads/loan-ai-pricing-lead`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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
