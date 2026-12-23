const path = require("path");

// Sandbox processes on the same server as production. Names must stay different
// from ecosystem.config.cjs, otherwise PM2 would replace the production apps.
// PORT, DATABASE_URL, REDIS_URL etc. come from the sandbox checkout's backend/.env.
module.exports = {
  apps: [
    {
      name: "lendingcart-sandbox-backend",
      script: path.join(__dirname, "bin/www"),
      exec_mode: "fork",
      instances: 1,
      cwd: __dirname,
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        ENABLE_CRONS: "false",
      },
    },
    {
      name: "lendingcart-sandbox-worker",
      script: path.join(__dirname, "bin/worker.js"),
      exec_mode: "fork",
      instances: 1,
      cwd: __dirname,
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        ENABLE_CRONS: "true",
      },
    },
  ],
};
