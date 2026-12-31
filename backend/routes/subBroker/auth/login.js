const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { loginSchema } = require("../../../schemas/subBroker/auth/login.schema");

const prisma = require("../../../config/prisma");
const { ZodError } = require("zod");
const {
  resolveCoBrokerBranding,
} = require("../../../utils/broker/resolveCoBrokerBranding");

const jwtSecret = require("../../../utils/auth/jwtSecret");
const { logAuthEvent } = require("../../../services/logger/auditLogger");

async function loginRoute(fastify, options) {
  fastify.post(
    "/login",
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "15 minute",
          errorResponseBuilder: (request, context) => {
            return {
              statusCode: 429,
              error: "Too Many Requests",
              success: false,
              message:
                "Too many login attempts. Please try again after 15 minutes.",
            };
          },
        },
      },
    },

    async (request, reply) => {
      try {
        const validatedData = loginSchema.parse(request.body);

        const { email, password } = validatedData;

        // FIND USER
        const user = await prisma.userAccount.findFirst({
          where: {
            email,
            isDeleted: false,
          },

          include: {
            organization: true,
            roles: {
              include: {
                role: true,
              },
            },
          },
        });

        // USER NOT FOUND
        if (!user) {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "BROKER",
            action: "LOGIN_FAILED",
            status: "FAILED",
            email,
            reason: "user_not_found",
          });
          return reply.code(401).send({
            success: false,
            message: "Invalid credentials",
          });
        }

        // CHECK ROLE
        const isSubBroker = user.roles.some(
          (r) => r.role?.name === "SUB_BROKER",
        );

        if (!isSubBroker) {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "BROKER",
            action: "LOGIN_FAILED",
            status: "FAILED",
            actorUserId: user.id,
            actorOrgId: user.organizationId,
            email,
            reason: "not_sub_broker",
          });
          return reply.code(403).send({
            success: false,
            message: "Unauthorized access",
          });
        }

        // PASSWORD
        const isPasswordValid = await bcrypt.compare(
          password,
          user.passwordHash,
        );

        if (!isPasswordValid) {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "BROKER",
            action: "LOGIN_FAILED",
            status: "FAILED",
            actorUserId: user.id,
            actorOrgId: user.organizationId,
            email,
            roles: ["SUB_BROKER"],
            reason: "bad_password",
          });
          return reply.code(401).send({
            success: false,
            message: "Invalid credentials",
          });
        }

        if (user.status !== "ACTIVE") {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "BROKER",
            action: "LOGIN_FAILED",
            status: "FAILED",
            actorUserId: user.id,
            actorOrgId: user.organizationId,
            email,
            roles: ["SUB_BROKER"],
            reason: "inactive_user",
          });
          return reply.code(403).send({
            success: false,
            message: "Account is inactive",
          });
        }

        if (
          !user.organization ||
          user.organization.type !== "BROKER" ||
          user.organization.status !== "ACTIVE" ||
          user.organization.isDeleted === true
        ) {
          await logAuthEvent({
            prisma,
            req: request,
            dashboard: "BROKER",
            action: "LOGIN_FAILED",
            status: "FAILED",
            actorUserId: user.id,
            actorOrgId: user.organizationId,
            email,
            roles: ["SUB_BROKER"],
            reason: "invalid_broker_org",
          });
          return reply.code(403).send({
            success: false,
            message: "Invalid broker organization",
          });
        }

        await logAuthEvent({
          prisma,
          req: request,
          dashboard: "BROKER",
          action: "LOGIN_SUCCESS",
          status: "SUCCESS",
          actorUserId: user.id,
          actorOrgId: user.organizationId,
          email: user.email,
          roles: ["SUB_BROKER"],
          entityId: user.id,
        });

        // TOKEN
        const token = jwt.sign(
          {
            userId: user.id,
            id: user.id,
            roles: ["SUB_BROKER"],
            organizationId: user.organizationId || null,
            orgType: "BROKER",
            email: user.email,
          },

          jwtSecret,

          {
            expiresIn: "7d",
          },
        );

        const branding = await resolveCoBrokerBranding(
          prisma,
          user.id,
          user.organizationId || null,
        );

        return reply.code(200).send({
          success: true,

          token,

          user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            organizationId: user.organizationId || null,
          },

          branding,
        });
      } catch (err) {
        // ZOD VALIDATION ERROR
        if (err instanceof ZodError) {
          return reply.code(400).send({
            success: false,
            message: "Validation failed",

            errors: err.errors.map((e) => ({
              field: e.path[0],
              message: e.message,
            })),
          });
        }

        console.error(err);

        return reply.code(500).send({
          success: false,
          message: err.message || "Something went wrong",
        });
      }
    },
  );
}

module.exports = loginRoute;
