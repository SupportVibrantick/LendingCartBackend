const { loadTemplate } = require("../../utils/email/loadTemplate");
const { buildAdminSignInUrl } = require("../../utils/email/emailBranding");
const { enqueueAndFlushEmail } = require("../email");

async function sendAdminPasswordResetEmail({
  firstName,
  email,
  resetToken,
  prisma,
}) {
  const baseUrl = buildAdminSignInUrl().replace(/\/signin$/i, "");
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const expiryHours = process.env.PASSWORD_RESET_EXPIRY_HOURS || "1";
  const name = firstName || "there";

  const html = loadTemplate("admin/passwordReset", {
    name,
    email,
    resetUrl,
    expiryHours,
    currentYear: new Date().getFullYear(),
  });

  const subject = "Reset your super admin dashboard password";
  const text = `Hi ${name},

We received a request to reset your super admin dashboard password for ${email}.

Reset your password here (expires in ${expiryHours} hour(s)):
${resetUrl}

If you did not request this, you can ignore this email.

— Loan Automation`;

  return enqueueAndFlushEmail({
    prisma,
    to: email,
    subject,
    text,
    html,
    idempotencyKey: `admin-password-reset:${resetToken}`,
    provider: "SMTP",
  });
}

module.exports = { sendAdminPasswordResetEmail };
