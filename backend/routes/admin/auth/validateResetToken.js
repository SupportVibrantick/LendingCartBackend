/**
 * @param {import("fastify").FastifyInstance} fastify
 */
async function adminValidateResetTokenRoutes(fastify) {
  fastify.get(
    "/",
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: "15 minute",
          errorResponseBuilder: () => ({
            statusCode: 429,
            error: "Too Many Requests",
            success: false,
            message: "Too many attempts. Please try again after 15 minutes.",
          }),
        },
      },
      schema: {
        tags: ["Admin Auth"],
        summary: "Validate admin password reset token",
        querystring: {
          type: "object",
          required: ["token"],
          properties: {
            token: { type: "string" },
          },
        },
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;

      try {
        const { token } = req.query;

        if (!token?.trim()) {
          return reply.code(400).send({
            success: false,
            message: "Reset token is required",
          });
        }

        const tokenRecord = await prisma.passwordResetToken.findFirst({
          where: {
            token: token.trim(),
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          include: {
            user: {
              select: {
                email: true,
                status: true,
                isDeleted: true,
                organization: { select: { type: true, status: true } },
              },
            },
          },
        });

        if (
          !tokenRecord ||
          tokenRecord.user.status !== "ACTIVE" ||
          tokenRecord.user.isDeleted ||
          tokenRecord.user.organization?.type !== "PLATFORM" ||
          tokenRecord.user.organization?.status !== "ACTIVE"
        ) {
          return reply.send({ success: true, data: { valid: false } });
        }

        return reply.send({
          success: true,
          data: { valid: true, email: tokenRecord.user.email },
        });
      } catch (error) {
        fastify.log.error(
          { error: error.message },
          "Admin validate reset token error",
        );

        return reply.code(500).send({
          success: false,
          message: "Unable to validate reset link",
        });
      }
    },
  );
}

module.exports = adminValidateResetTokenRoutes;
