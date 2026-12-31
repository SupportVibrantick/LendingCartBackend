const { adminLogs } = require("../../../services/logger/contextLogger");
const {
  softDeleteBrokerOrg,
  softDeleteBrokersBulk,
} = require("../../../services/brokers/softDeleteBroker");

const MAX_BULK = 50;

/**
 * Soft-delete a broker org. Data stays in the DB for the retention window
 * and can be restored via POST /admin/brokers/restore/:id.
 */
async function softDeleteBrokerRoutes(fastify) {
  // Bulk first so "/bulk" is not captured by "/:brokerOrgId"
  fastify.post(
    "/bulk",
    {
      schema: {
        tags: ["Admin -> Brokers"],
        summary: "Soft-delete multiple brokers (bulk)",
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
          message: `You can delete at most ${MAX_BULK} brokers at once.`,
        });
      }

      try {
        const result = await softDeleteBrokersBulk(prisma, ids, actor);

        adminLogs.info("Brokers bulk soft-deleted", {
          requested: result.requested,
          deletedCount: result.deleted.length,
          failedCount: result.failed.length,
          actor: actor.userId ?? actor,
        });

        if (result.deleted.length === 0) {
          return reply.status(404).send({
            success: false,
            message: "No brokers were deleted. They may already be deleted.",
            data: result,
          });
        }

        return reply.send({
          success: true,
          message: `${result.deleted.length} broker${
            result.deleted.length === 1 ? "" : "s"
          } deleted. Data is kept for ${result.retentionDays} days.`,
          data: result,
        });
      } catch (error) {
        adminLogs.error("Bulk soft delete brokers failed", { error, ids });
        return reply.status(500).send({
          success: false,
          message: error?.message || "Could not delete brokers.",
        });
      }
    },
  );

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
