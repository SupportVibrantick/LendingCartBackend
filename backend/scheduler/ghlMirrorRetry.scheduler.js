const cron = require("node-cron");
const { runCronJob } = require("../services/jobs");
const {
  retryMissingGhlMirrors,
} = require("../services/ghl/syncStripePaymentToGhl.service");

const JOB_NAME = "ghl-mirror-retry";
const LOCK_TTL_MS = 14 * 60 * 1000;

/**
 * Retries Stripe→GHL invoice mirrors that never landed (transient GHL
 * failures, env hiccups, webhook background tasks lost on restart) and
 * re-records payments for invoices stuck as Draft in GHL.
 * Runs every 15 minutes (worker process only).
 */
function runGhlMirrorRetryScheduler(fastify) {
  fastify.log.info("GHL mirror retry scheduler initialized");

  cron.schedule("*/15 * * * *", async () => {
    try {
      await runCronJob({
        prisma: fastify.prisma,
        log: fastify.log,
        jobName: JOB_NAME,
        ttlMs: LOCK_TTL_MS,
        handler: () =>
          retryMissingGhlMirrors(fastify.prisma, { logger: fastify.log }),
      });
    } catch (error) {
      fastify.log.error({ err: error }, "GHL mirror retry scheduler failed");
    }
  });
}

module.exports = runGhlMirrorRetryScheduler;
