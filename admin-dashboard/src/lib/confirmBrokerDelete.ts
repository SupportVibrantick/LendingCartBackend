import Swal from "sweetalert2";

function escapeHtml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Triple confirmation before deleting a broker organization.
 * Returns true only if the admin completes all three steps.
 */
export async function confirmBrokerDelete(
  brokerName: string,
  retentionDays = 90,
): Promise<boolean> {
  const safeName = escapeHtml(brokerName || "this broker");

  const first = await Swal.fire({
    title: "Delete this broker?",
    icon: "warning",
    html: `
      <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
        <p style="margin:0 0 12px">
          Remove <strong style="color:#0f172a">${safeName}</strong> from the active broker list?
        </p>
        <ul style="margin:0;padding-left:18px;color:#475569">
          <li>Broker, staff, and client logins turn off</li>
          <li>Broker information stays in the database for <strong>${retentionDays} days</strong></li>
          <li>They can come back if you restore them from Deleted</li>
        </ul>
      </div>
    `,
    showCancelButton: true,
    focusCancel: true,
    reverseButtons: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "Continue",
    cancelButtonText: "Cancel",
    customClass: { popup: "swal-high-z" },
  });

  if (!first.isConfirmed) return false;

  const second = await Swal.fire({
    title: "Are you sure?",
    icon: "warning",
    html: `
      <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
        <p style="margin:0">
          This is the second confirmation. <strong>${safeName}</strong> will be hidden from All Brokers
          and all organization users will be signed out of the broker portal.
        </p>
      </div>
    `,
    showCancelButton: true,
    focusCancel: true,
    reverseButtons: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "Yes, I understand",
    cancelButtonText: "Go back",
    customClass: { popup: "swal-high-z" },
  });

  if (!second.isConfirmed) return false;

  const third = await Swal.fire({
    title: "Final confirmation",
    icon: "warning",
    html: `
      <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
        <p style="margin:0 0 10px">
          Type <strong style="color:#dc2626;letter-spacing:0.04em">DELETE</strong> to permanently confirm.
        </p>
        <p style="margin:0;font-size:13px;color:#64748b">
          Data is kept for ${retentionDays} days so ${safeName} can be restored if they return.
        </p>
      </div>
    `,
    input: "text",
    inputPlaceholder: "Type DELETE",
    inputAttributes: {
      autocapitalize: "off",
      autocomplete: "off",
      spellcheck: "false",
      "aria-label": "Type DELETE to confirm",
    },
    showCancelButton: true,
    focusCancel: true,
    reverseButtons: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "Delete broker",
    cancelButtonText: "Cancel",
    customClass: {
      popup: "swal-high-z",
      input: "swal2-input",
    },
    inputValidator: (value) => {
      if ((value || "").trim() !== "DELETE") {
        return "Type DELETE in all caps to confirm";
      }
      return null;
    },
  });

  return Boolean(third.isConfirmed);
}

/**
 * Triple confirmation before deleting multiple broker organizations.
 * Returns true only if the admin completes all three steps.
 */
export async function confirmBrokerBulkDelete(
  brokerNames: string[],
  retentionDays = 90,
): Promise<boolean> {
  const names = (brokerNames || [])
    .map((name) => String(name || "").trim())
    .filter(Boolean);
  const count = names.length;
  if (count === 0) return false;

  const preview = names
    .slice(0, 8)
    .map((name) => `<li>${escapeHtml(name)}</li>`)
    .join("");
  const extra =
    count > 8
      ? `<li>and ${count - 8} more</li>`
      : "";
  const label = `${count} broker${count === 1 ? "" : "s"}`;

  const first = await Swal.fire({
    title: `Delete ${label}?`,
    icon: "warning",
    html: `
      <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
        <p style="margin:0 0 12px">
          Remove <strong style="color:#0f172a">${label}</strong> from the active broker list?
        </p>
        <ul style="margin:0 0 12px;padding-left:18px;color:#0f172a">
          ${preview}${extra}
        </ul>
        <ul style="margin:0;padding-left:18px;color:#475569">
          <li>Broker, staff, and client logins turn off</li>
          <li>Broker information stays in the database for <strong>${retentionDays} days</strong></li>
          <li>They can come back if you restore them from Deleted</li>
        </ul>
      </div>
    `,
    showCancelButton: true,
    focusCancel: true,
    reverseButtons: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "Continue",
    cancelButtonText: "Cancel",
    customClass: { popup: "swal-high-z" },
  });

  if (!first.isConfirmed) return false;

  const second = await Swal.fire({
    title: "Are you sure?",
    icon: "warning",
    html: `
      <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
        <p style="margin:0">
          This is the second confirmation. <strong>${label}</strong> will be hidden from All Brokers
          and all organization users will be signed out of the broker portal.
        </p>
      </div>
    `,
    showCancelButton: true,
    focusCancel: true,
    reverseButtons: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "Yes, I understand",
    cancelButtonText: "Go back",
    customClass: { popup: "swal-high-z" },
  });

  if (!second.isConfirmed) return false;

  const third = await Swal.fire({
    title: "Final confirmation",
    icon: "warning",
    html: `
      <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
        <p style="margin:0 0 10px">
          Type <strong style="color:#dc2626;letter-spacing:0.04em">DELETE</strong> to permanently confirm.
        </p>
        <p style="margin:0;font-size:13px;color:#64748b">
          Data is kept for ${retentionDays} days so these brokers can be restored if they return.
        </p>
      </div>
    `,
    input: "text",
    inputPlaceholder: "Type DELETE",
    inputAttributes: {
      autocapitalize: "off",
      autocomplete: "off",
      spellcheck: "false",
      "aria-label": "Type DELETE to confirm",
    },
    showCancelButton: true,
    focusCancel: true,
    reverseButtons: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: `Delete ${count}`,
    cancelButtonText: "Cancel",
    customClass: {
      popup: "swal-high-z",
      input: "swal2-input",
    },
    inputValidator: (value) => {
      if ((value || "").trim() !== "DELETE") {
        return "Type DELETE in all caps to confirm";
      }
      return null;
    },
  });

  return Boolean(third.isConfirmed);
}
