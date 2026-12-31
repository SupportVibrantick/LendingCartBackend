const { adminLogs } = require("../../../services/logger/contextLogger");
const { restoreBrokerOrg } = require("../../../services/brokers/restoreBroker");

/**
 * Restore a soft-deleted broker within the retention window.
 */
async function restoreBrokerRoutes(fastify) {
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
