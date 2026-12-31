// backend/routes/admin/auth/login.js
const { loginSchema } = require("../../../schemas/admin/login/login.schema.js");
const jwt = require("jsonwebtoken");
const jwtSecret = require("../../../utils/auth/jwtSecret");
// const prisma = require("../config/prisma.js");
const { comparePassword } = require("../../../utils/auth/password.js");
const { logAuthEvent } = require("../../../services/logger/auditLogger");

module.exports = async function adminLoginRoute(fastify, opts) {
  fastify.post(
    "/login",
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: "10 minute",
          errorResponseBuilder: (request, context) => {
            return {
              statusCode: 429,
              error: "Too Many Requests",
              success: false,
              message: "Too many login attempts. try after 10 minutes.",
            };
          },
        },
      },
      schema: {
        tags: ["Admin Auth"],
        summary: "Admin login",
        description:
          "Authenticate an admin user and return a JWT token along with basic user info and roles.",
        body: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email", minLength: 3 },
            password: { type: "string", minLength: 6 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;
      try {
        const validationResult = loginSchema.safeParse(request.body);

        if (!validationResult.success) {
          fastify.log.error(`Invalid data for admin login`, {
            error: validationResult.error,
          });

          return reply.status(400).send({
            success: false,
            message: "Invalid data for auth.",
            error:
              process.env.NODE_ENV === "development"
                ? validationResult.error.issues // Show full validation error in development
                : "Invalid credentials", // Generic message in production
          });
        }

        const { email, password } = validationResult.data;
        const normalizedEmail = String(email || "").trim().toLowerCase();

        const user = await prisma.userAccount.findFirst({
          where: {
            email: { equals: normalizedEmail, mode: "insensitive" },
            isDeleted: { not: true },
          },
          include: {
            roles: { include: { role: true } },
            organization: true,
          },
        });

        if (!user) {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "PLATFORM",
            action: "LOGIN_FAILED",
            status: "FAILED",
            email,
            reason: "user_not_found",
          });
          return reply.status(401).send({
            success: false,
            message: "Invalid email or password",
          });
        }

        const match = await comparePassword(password, user.passwordHash);

        if (!match) {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "PLATFORM",
            action: "LOGIN_FAILED",
            status: "FAILED",
            actorUserId: user.id,
            actorOrgId: user.organizationId,
            email,
            reason: "bad_password",
          });
          return reply.status(401).send({
            success: false,
            message: "Invalid email or password",
          });
        }

        await prisma.userAccount.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        const dbRoles = user.roles?.map((r) => r.role.name) ?? [];

        let permissions = [];
        try {
          const {
            resolveUserPermissions,
          } = require("../../../services/auth/adminUserPermissions.js");
          permissions = await resolveUserPermissions(prisma, user.id, dbRoles);
        } catch (permErr) {
          fastify.log.warn(
            "Failed to resolve admin permissions:",
            permErr?.message || permErr,
          );
        }

        const token = jwt.sign(
          {
            userId: user.id,
            orgId: user.organizationId,
            roles: dbRoles,
            permissions,
          },
          jwtSecret,
          { expiresIn: "7d" },
        );

        const customPermCount = await prisma.userPermission.count({
          where: { userId: user.id },
        });

        await logAuthEvent({
          prisma,
          req: request,
          dashboard: "PLATFORM",
          action: "LOGIN_SUCCESS",
          status: "SUCCESS",
          actorUserId: user.id,
          actorOrgId: user.organizationId,
          email: user.email,
          roles: dbRoles,
          entityId: user.id,
        });

        return reply.send({
          ok: true,
          token,
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            phone: user.phone,
            profileImage: user.profileImage,
            orgId: user.organizationId,
            dbRoles,
            permissions,
            hasFullAccess:
              dbRoles.includes("PLATFORM_ADMIN") && customPermCount === 0,
          },
        });
      } catch (err) {
        // Zod validation errors come with .issues
        if (err && err.issues) {
          return reply.code(400).send({ ok: false, errors: err.issues });
        }
        fastify.log.error(err);
        return reply.code(500).send({ ok: false, message: "Server error" });
      }
    },
  );
};
