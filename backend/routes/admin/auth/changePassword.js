const bcrypt = require("bcrypt");

const MIN_PASSWORD_LENGTH = 8;

module.exports = async function adminChangePasswordRoute(fastify) {
  const preHandler = async (req, reply) => {
    if (typeof fastify.authenticate !== "function") {
      return reply.code(500).send({ ok: false, message: "Auth middleware missing" });
    }
    await fastify.authenticate(req, reply);
    if (reply.sent) return;
    const roleChecker = fastify.requireRole(["PLATFORM_ADMIN"]);
    return roleChecker(req, reply);
  };

  fastify.put(
    "/password",
    {
      preHandler: [preHandler],
      schema: {
        tags: ["Admin -> Auth"],
        summary: "Change the signed-in admin's password",
        body: {
          type: "object",
          required: ["currentPassword", "newPassword"],
          properties: {
            currentPassword: { type: "string", minLength: 1 },
            newPassword: { type: "string", minLength: MIN_PASSWORD_LENGTH },
          },
        },
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;

      try {
        const userId = req.user?.userId || req.user?.id;
        if (!userId) {
          return reply.code(401).send({ ok: false, message: "Unauthorized" });
        }

        const { currentPassword, newPassword } = req.body;

        const user = await prisma.userAccount.findUnique({
          where: { id: userId },
          select: { id: true, passwordHash: true },
        });
        if (!user) {
          return reply.code(404).send({ ok: false, message: "User not found" });
        }

        const matches = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!matches) {
          return reply
            .code(400)
            .send({ ok: false, message: "Current password is incorrect" });
        }

        if (currentPassword === newPassword) {
          return reply.code(400).send({
            ok: false,
            message: "New password must be different from the current password",
          });
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);
        await prisma.userAccount.update({
          where: { id: userId },
          data: { passwordHash },
        });

        return reply.send({ ok: true, message: "Password updated successfully" });
      } catch (err) {
        fastify.log.error(err);
        return reply
          .code(500)
          .send({ ok: false, message: "Failed to update password" });
      }
    },
  );
};
