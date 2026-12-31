const { adminLogs } = require("../../../services/logger/contextLogger");
const {
  restoreBrokerOrg,
  restoreBrokersBulk,
} = require("../../../services/brokers/restoreBroker");

const MAX_BULK = 50;

/**
 * Restore a soft-deleted broker within the retention window.
 */
async function restoreBrokerRoutes(fastify) {
  // Bulk first so "/bulk" is not captured by "/:brokerOrgId"
  fastify.post(
    "/bulk",
    {
      schema: {
        tags: ["Admin -> Brokers"],
        summary: "Restore multiple deleted brokers (bulk)",
        body: {
          type: "object",
          required: ["ids"],
          properties: {
            ids: {
              type: "array",
              minItems: 1,
              maxItems: MAX_BULK,
              items: { type: "string", format: "uuid" },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;
      const actor = request.user || {};
      const ids = request.body?.ids;

      if (!Array.isArray(ids) || ids.length === 0) {
        return reply.status(400).send({
          success: false,
          message: "ids is required and must be a non-empty array",
        });
      }

      if (ids.length > MAX_BULK) {
        return reply.status(400).send({
          success: false,
          message: `You can restore at most ${MAX_BULK} brokers at once.`,
        });
      }

      try {
        const result = await restoreBrokersBulk(prisma, ids, actor);

        adminLogs.info("Brokers bulk restored", {
          requested: result.requested,
          restoredCount: result.restored.length,
          failedCount: result.failed.length,
          actor: actor.userId ?? actor,
        });

        if (result.restored.length === 0) {
          return reply.status(404).send({
            success: false,
            message: "No brokers were restored.",
            data: result,
          });
        }

        return reply.send({
          success: true,
          message: `${result.restored.length} broker${
            result.restored.length === 1 ? "" : "s"
          } restored.`,
          data: result,
        });
      } catch (error) {
        adminLogs.error("Bulk restore brokers failed", { error, ids });
        return reply.status(500).send({
          success: false,
          message: error?.message || "Could not restore brokers.",
        });
      }
    },
  );

  fastify.post(
    "/:brokerOrgId",
    {
      schema: {
        tags: ["Admin -> Brokers"],
        summary: "Restore a deleted broker",
        params: {
          type: "object",
          required: ["brokerOrgId"],
          properties: {
            brokerOrgId: { type: "string", format: "uuid" },
          },
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;
      const { brokerOrgId } = request.params;
      const actor = request.user || {};

      try {
        const data = await restoreBrokerOrg(prisma, brokerOrgId, actor);

        adminLogs.info("Broker restored from soft-delete", {
          brokerOrgId,
          name: data.name,
          actor: actor.userId ?? actor,
        });

        return reply.send({
          success: true,
          message: "Broker restored. Login access is re-enabled.",
          data,
        });
      } catch (error) {
        adminLogs.error("Restore broker failed", {
          error,
          brokerOrgId,
        });

        const status = error?.statusCode || 500;
        return reply.status(status).send({
          success: false,
          message: error?.message || "Could not restore broker.",
        });
      }
    },
  );
}

module.exports = restoreBrokerRoutes;
