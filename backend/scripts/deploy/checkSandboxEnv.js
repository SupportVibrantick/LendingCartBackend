// Refuses a sandbox deploy when backend/.env could touch production data or money.
// Usage: node scripts/deploy/checkSandboxEnv.js [productionEnvPath]
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const SANDBOX_PORT = "3102";
const SANDBOX_REDIS_PORT = "6380";

function readEnv(file) {
  return dotenv.parse(fs.readFileSync(file));
}

function databaseTarget(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
  } catch {
    return "";
  }
}

function findProblems(env, prod) {
  const problems = [];
  const value = (key) => String(env[key] || "").trim();

  if (value("PORT") !== SANDBOX_PORT) {
    problems.push(`PORT must be ${SANDBOX_PORT}`);
  }

  if (!/\/[^/]*sandbox[^/]*$/i.test(databaseTarget(value("DATABASE_URL")))) {
    problems.push('DATABASE_URL database name must contain "sandbox"');
  }

  let redisPort = "";
  try {
    redisPort = new URL(value("REDIS_URL")).port;
  } catch {
    // reported below
  }
  if (redisPort !== SANDBOX_REDIS_PORT) {
    problems.push(`REDIS_URL must use the sandbox Redis on port ${SANDBOX_REDIS_PORT}`);
  }

  if (/^(sk|rk)_live_/.test(value("STRIPE_SECRET_KEY"))) {
    problems.push("STRIPE_SECRET_KEY is a LIVE key");
  }

  if (value("GHL_PAYMENTS_LIVE_MODE") !== "false") {
    problems.push("GHL_PAYMENTS_LIVE_MODE must be false (unset means live)");
  }

  if (value("KAFKA_ENABLED") === "true") {
    problems.push("KAFKA_ENABLED must be false (shared topic and consumer group)");
  }

  if (value("STORAGE_PROVIDER") !== "local" && !/sandbox/i.test(value("S3_BUCKET"))) {
    problems.push('Use STORAGE_PROVIDER=local, or an S3_BUCKET containing "sandbox"');
  }

  if (value("SOCKET_CORS_DOMAIN_SUFFIX") || value("CORS_DOMAIN_SUFFIX")) {
    problems.push("Leave SOCKET_CORS_DOMAIN_SUFFIX empty; list sandbox origins explicitly");
  }

  const urlKeys = [
    "APP_URL",
    "API_PUBLIC_URL",
    "FRONTEND_URL",
    "ADMIN_DASHBOARD_URL",
    "BROKER_DASHBOARD_URL",
    "LENDER_DASHBOARD_URL",
    "LOAN_AI_URL",
    "EMBED_APP_URL",
  ];
  for (const key of urlKeys) {
    if (!/sandbox/i.test(value(key))) {
      problems.push(`${key} must be set to a sandbox URL (code falls back to production)`);
    }
  }

  // Real CRM calls are blocked unless a separate GHL test account is being used.
  if (value("SANDBOX_ALLOW_GHL") !== "true") {
    const ghlKeys = Object.keys(env).filter((key) =>
      /^(GHL_API_KEY|GHL_AGENCY_PRIVATE_TOKEN|GHL_OAUTH_CLIENT_SECRET|(GHL|CLM_GHL)_.*WEBHOOK_URL(_2)?)$/.test(key),
    );
    for (const key of ghlKeys) {
      if (value(key)) problems.push(`${key} must be empty (or set SANDBOX_ALLOW_GHL=true)`);
    }
  }

  if (prod) {
    const same = (key) => value(key) && value(key) === String(prod[key] || "").trim();

    // A test-mode Stripe key may be shared; live keys are rejected above.
    for (const key of [
      "JWT_SECRET",
      "STRIPE_WEBHOOK_SECRET",
      "GHL_API_KEY",
      "GHL_AGENCY_PRIVATE_TOKEN",
      "S3_BUCKET",
    ]) {
      // SANDBOX_ALLOW_GHL=true means the GHL account is shared on purpose.
      if (key.startsWith("GHL_") && value("SANDBOX_ALLOW_GHL") === "true") continue;
      if (same(key)) problems.push(`${key} is identical to production`);
    }

    if (databaseTarget(value("DATABASE_URL")) === databaseTarget(prod.DATABASE_URL || "")) {
      problems.push("DATABASE_URL points at the production database");
    }
  }

  return problems;
}

if (require.main === module) {
  const env = readEnv(path.join(__dirname, "..", "..", ".env"));
  const prodPath = process.argv[2];
  const prod = prodPath ? readEnv(prodPath) : null;
  const problems = findProblems(env, prod);

  if (problems.length) {
    console.error("Sandbox .env is not safe:");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }

  console.log("Sandbox .env check passed");
}

module.exports = { findProblems };
