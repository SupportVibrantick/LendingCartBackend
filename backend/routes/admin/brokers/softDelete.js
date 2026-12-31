const { adminLogs } = require("../../../services/logger/contextLogger");
const { softDeleteBrokerOrg } = require("../../../services/brokers/softDeleteBroker");

/**
 * Soft-delete a broker org. Data stays in the DB for the retention window
 * and can be restored via POST /admin/brokers/restore/:id.
 */
async function softDeleteBrokerRoutes(fastify) {
  fastify.delete(
    "/:brokerOrgId",
    {
      schema: {
        tags: ["Admin -> Brokers"],
        summary: "Soft-delete a broker — data kept, restorable",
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
        const data = await softDeleteBrokerOrg(prisma, brokerOrgId, actor);

        adminLogs.info("Broker soft-deleted", {
          brokerOrgId,
          name: data.name,
          actor: actor.userId ?? actor,
        });

        return reply.send({
          success: true,
          message: `Broker deleted. Data is kept for ${data.retentionDays} days and can be restored from Deleted brokers.`,
          data,
        });
      } catch (error) {
        adminLogs.error("Soft delete broker failed", {
          error,
          brokerOrgId,
        });

        const status = error?.statusCode || 500;
        return reply.status(status).send({
          success: false,
          message: error?.message || "Could not delete broker.",
        });
      }
    },
  );
}

module.exports = softDeleteBrokerRoutes;
