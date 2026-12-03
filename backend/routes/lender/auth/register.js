const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const jwtSecret = require("../../../utils/auth/jwtSecret");
const {
  findInviteByToken,
  splitFullName,
} = require("../../../services/lenderInvites/adminLenderInviteHelpers");
const {
  notifyPlatform,
  PLATFORM_NOTIFICATION_EVENTS,
} = require("../../../services/notifications/platformNotifications");
const {
  createAndSendEmailVerification,
} = require("../../../services/auth/emailVerification");
const {
  checkRateLimit,
  getClientIp,
} = require("../../../utils/security/rateLimit");
const {
  verifyRecaptchaToken,
  isPublicSignupCaptchaRequired,
  getCaptchaSiteKey,
} = require("../../../utils/security/recaptcha");
const {
  notifyLenderSignedUpToGhl,
} = require("../../../services/ghl/notifyLenderLifecycleToGhl");
const {
  SUBJECT_TYPES,
  getPortalAgreementFromBody,
  portalAgreementRequiredResponse,
  recordPortalAgreementAcceptance,
} = require("../../../services/legal/portalAgreement");

function getOptionalAuthenticatedUser(req) {
  const authHeader = req.headers["authorization"] || "";
  const header = String(authHeader).trim();
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header;

  if (!token) return null;

  try {
    const decoded = jwt.verify(token, jwtSecret);
    const userId = decoded.userId ?? decoded.id ?? decoded.user?.id ?? null;
    if (!userId) return null;

    return {
      id: userId,
      organizationId:
        decoded.organizationId ?? decoded.orgId ?? decoded.organization?.id ?? null,
      orgType: decoded.orgType ?? decoded.organization?.type ?? null,
      roles: decoded.roles ?? decoded.role ?? [],
    };
  } catch {
    return null;
  }
}

function issueLenderToken(user, roles) {
  return jwt.sign(
    {
      id: user.id,
      organizationId: user.organizationId,
      orgType: "LENDER",
      roles,
    },
    jwtSecret,
    {
      expiresIn: "7d",
      issuer: "lendingcart",
      audience: "lender-app",
    },
  );
}

/**
 * @param {import("fastify").FastifyInstance} fastify
 */
async function lenderRegisterRoutes(fastify) {
  fastify.get(
    "/public-config",
    {
      schema: {
        tags: ["Lender -> Auth"],
        summary: "Public lender signup config",
      },
    },
    async (_req, reply) => {
      const captchaRequired = isPublicSignupCaptchaRequired();
      const captchaSiteKey = getCaptchaSiteKey();
      return reply.send({
        success: true,
        data: {
          captchaRequired: captchaConfigured,
          captchaSiteKey: captchaConfigured ? getCaptchaSiteKey() : "",
          publicSignupEnabled: true,
        },
      });
    },
  );

  fastify.post(
    "/",
    {
      schema: {
        tags: ["Lender -> Auth"],
        summary: "Lender self registration",
        body: {
          type: "object",
          required: [
            "organizationName",
            "organizationEmail",
            "adminEmail",
            "password",
          ],
          properties: {
            organizationName: { type: "string" },
            organizationEmail: { type: "string" },
            organizationPhone: { type: "string" },
            adminFirstName: { type: "string" },
            adminLastName: { type: "string" },
            adminEmail: { type: "string" },
            password: { type: "string", minLength: 8 },
            inviteToken: { type: "string" },
            source: { type: "string", enum: ["public", "invite", "direct"] },
            captchaToken: { type: "string" },
            acceptedPortalAgreement: { type: "boolean" },
            portalAgreementVersion: { type: "string" },
          },
        },
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;
      const {
        organizationName,
        organizationEmail,
        organizationPhone,
        adminFirstName,
        adminLastName,
        adminEmail,
        password,
        inviteToken,
        captchaToken,
      } = req.body || {};

      const authenticatedUser = getOptionalAuthenticatedUser(req);
      const source = inviteToken ? "invite" : authenticatedUser ? "direct" : "public";

      // Self-service sign-ups (public partner link / invite) must accept the
      // Portal User Agreement. "direct" = an authenticated admin creating the org.
      const agreement = getPortalAgreementFromBody(req.body);
      if (source !== "direct" && !agreement.accepted) {
        return reply.status(400).send(portalAgreementRequiredResponse());
      }

      if (!organizationName || !organizationEmail || !adminEmail || !password) {
        return reply.status(400).send({
          success: false,
          message: "Missing required fields",
        });
      }

      if (String(password).length < 8) {
        return reply.status(400).send({
          success: false,
          message: "Password must be at least 8 characters",
          field: "password",
        });
      }

      const clientIp = getClientIp(req);
      const normalizedOrgEmail = String(organizationEmail).trim().toLowerCase();
      const normalizedAdminEmail = String(adminEmail).trim().toLowerCase();

      if (source === "public") {
        // Rate limit per email (not global/IP), so different emails are not blocked together.
        const limit = await checkRateLimit(
          `lender-public-register:email:${normalizedAdminEmail}`,
          {
            windowMs: 15 * 60 * 1000,
            max: Number(process.env.PUBLIC_SIGNUP_RATE_MAX || 5),
          },
        );
        if (!limit.allowed) {
          reply.header("Retry-After", String(limit.retryAfterSec));
          return reply.status(429).send({
            success: false,
            message: "Too many signup attempts. Please try again later.",
            code: "RATE_LIMITED",
            retryAfterSec: limit.retryAfterSec,
          });
        }

        // try {
        //   const captcha = await verifyRecaptchaToken(captchaToken, clientIp);
        //   if (!captcha.ok) {
        //     req.log.warn(
        //       {
        //         details: captcha.details,
        //         hostname: captcha.hostname,
        //         score: captcha.score,
        //         hasToken: Boolean(captchaToken),
        //         clientIp,
        //       },
        //       "reCAPTCHA verification failed",
        //     );
        //     return reply.status(400).send({
        //       success: false,
        //       message: captcha.message || "Captcha verification failed",
        //       code: "CAPTCHA_FAILED",
        //       details: captcha.details || undefined,
        //       hostname: captcha.hostname || undefined,
        //     });
        //   }
        // } catch (captchaErr) {
        //   req.log.error(captchaErr, "reCAPTCHA verify error");
        //   return reply.status(400).send({
        //     success: false,
        //     message: "Captcha verification failed",
        //     code: "CAPTCHA_FAILED",
        //   });
        // }
      }

      let invite = null;
      if (inviteToken) {
        invite = await findInviteByToken(prisma, inviteToken);

        if (!invite) {
          return reply.status(404).send({
            success: false,
            message: "Invitation not found or invalid",
            code: "NOT_FOUND",
          });
        }

        if (invite.status !== "PENDING") {
          return reply.status(400).send({
            success: false,
            message: `Invitation is not available (status: ${invite.status})`,
            code: invite.status,
          });
        }

        if (invite.tokenUsedAt || invite._tokenAlreadyUsed) {
          return reply.status(409).send({
            success: false,
            message: "This invitation link has already been used",
            code: "TOKEN_USED",
          });
        }

        const inviteEmail = String(invite.email).toLowerCase();
        if (normalizedAdminEmail !== inviteEmail) {
          return reply.status(400).send({
            success: false,
            message: "Registration email must match the invitation email",
            field: "adminEmail",
          });
        }
      }

      const isClaimFlow = Boolean(invite?.lenderOrgId);

      if (!isClaimFlow) {
        const orgExists = await prisma.organization.findFirst({
          where: {
            OR: [{ name: organizationName }, { email: normalizedOrgEmail }],
            isDeleted: false,
          },
        });

        if (orgExists) {
          return reply.status(409).send({
            success: false,
            message: "Organization already exists",
            code: "ORG_EXISTS",
          });
        }
      } else {
        const preCreatedOrg = await prisma.organization.findFirst({
          where: {
            id: invite.lenderOrgId,
            type: "LENDER",
            isDeleted: { not: true },
          },
        });

        if (!preCreatedOrg) {
          return reply.status(404).send({
            success: false,
            message: "Pre-created lender organization not found",
            code: "ORG_NOT_FOUND",
          });
        }

        const existingOrgUser = await prisma.userAccount.findFirst({
          where: {
            organizationId: invite.lenderOrgId,
            isDeleted: false,
          },
          select: { id: true },
        });

        if (existingOrgUser) {
          return reply.status(409).send({
            success: false,
            message: "This lender account has already been claimed",
            code: "ALREADY_CLAIMED",
          });
        }
      }

      const userExists = await prisma.userAccount.findFirst({
        where: { email: normalizedAdminEmail, isDeleted: false },
      });

      if (userExists) {
        return reply.status(409).send({
          success: false,
          message: "Email already registered",
          code: "EMAIL_EXISTS",
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const nameParts = splitFullName(
        [adminFirstName, adminLastName].filter(Boolean).join(" ") ||
          invite?.fullName ||
          "Lender Admin",
      );

      let lenderOrg;
      let adminUser;

      try {
        await prisma.$transaction(async (tx) => {
          if (isClaimFlow) {
            lenderOrg = await tx.organization.findUnique({
              where: { id: invite.lenderOrgId },
            });

            adminUser = await tx.userAccount.create({
              data: {
                organizationId: lenderOrg.id,
                email: normalizedAdminEmail,
                passwordHash,
                firstName: adminFirstName || nameParts.firstName,
                lastName: adminLastName || nameParts.lastName,
                phone: organizationPhone || invite?.phone || lenderOrg.phone || null,
                status: "ACTIVE",
                emailVerifiedAt: new Date(),
                lastLoginAt: new Date(),
              },
            });
          } else {
            lenderOrg = await tx.organization.create({
              data: {
                name: String(organizationName).trim(),
                email: normalizedOrgEmail,
                phone: organizationPhone || invite?.phone || null,
                type: "LENDER",
                status: "ACTIVE",
              },
            });

            adminUser = await tx.userAccount.create({
              data: {
                organizationId: lenderOrg.id,
                email: normalizedAdminEmail,
                passwordHash,
                firstName: adminFirstName || nameParts.firstName,
                lastName: adminLastName || nameParts.lastName,
                phone: organizationPhone || invite?.phone || null,
                status: "ACTIVE",
                emailVerifiedAt: invite ? new Date() : null,
                ...(invite ? { lastLoginAt: new Date() } : {}),
              },
            });

            await tx.lenderProfile.create({
              data: {
                lenderOrgId: lenderOrg.id,
                profileStatus: "DRAFT",
                isVisible: false,
              },
            });
          }

          const role = await tx.role.findFirst({
            where: { name: "LENDER_ADMIN" },
          });

          if (!role) throw new Error("LENDER_ADMIN role missing");

          await tx.userRole.create({
            data: {
              userId: adminUser.id,
              roleId: role.id,
            },
          });

          if (source !== "direct") {
            await recordPortalAgreementAcceptance(tx, {
              subjectType: SUBJECT_TYPES.USER_ACCOUNT,
              subjectId: adminUser.id,
              email: adminUser.email,
              portal: invite ? "lender-invite" : "lender-partner",
              version: agreement.version,
              req,
            });
          }

          if (invite) {
            await tx.adminLenderInvite.update({
              where: { id: invite.id },
              data: {
                status: "ACCEPTED",
                acceptedAt: new Date(),
                tokenUsedAt: new Date(),
                lenderOrgId: lenderOrg.id,
              },
            });
          }
        });
      } catch (error) {
        req.log.error(error, "Lender registration failed");
        return reply.status(500).send({
          success: false,
          message: error.message || "Registration failed",
        });
      }

      const roles = ["LENDER_ADMIN"];

      if (!invite) {
        try {
          await createAndSendEmailVerification(prisma, {
            id: adminUser.id,
            email: adminUser.email,
            firstName: adminUser.firstName,
            lastName: adminUser.lastName,
          });
        } catch (mailErr) {
          req.log.error(mailErr, "Email verification send failed after register");
        }
      }

      try {
        await notifyPlatform(prisma, fastify.io, {
          eventType: PLATFORM_NOTIFICATION_EVENTS.LENDER_REGISTERED,
          category: "ORGANIZATION",
          subject: "New lender registered",
          body: `Lender organization "${organizationName}" registered via ${source === "invite" ? "invitation" : "public partner link"} (${normalizedAdminEmail}).`,
          metadata: {
            organizationId: lenderOrg.id,
            organizationName: String(organizationName).trim(),
            adminEmail: normalizedAdminEmail,
            source: source === "invite" ? "LENDER_INVITE" : "PUBLIC_PARTNER_LINK",
          },
        });
      } catch (notifyErr) {
        req.log.error(notifyErr, "Lender register platform notification failed");
      }

      // Invite/claim: email already verified → notify GHL immediately.
      // Public partner: wait until email verification (see verifyEmail route).
      if (invite || adminUser.emailVerifiedAt) {
        notifyLenderSignedUpToGhl(
          {
            email: adminUser.email,
            firstName: adminUser.firstName,
            lastName: adminUser.lastName,
            phone: adminUser.phone,
            company: lenderOrg.name,
            lenderId: lenderOrg.id,
          },
          { logger: req.log },
        );
      }

      // Hard gate: public signup must verify email before receiving a session token
      if (!invite) {
        return reply.status(201).send({
          success: true,
          message:
            "Account created. Please verify your email before signing in.",
          data: {
            organizationId: lenderOrg.id,
            adminUserId: adminUser.id,
            inviteAccepted: false,
            emailVerified: false,
            emailVerificationRequired: true,
            email: adminUser.email,
          },
        });
      }

      const token = issueLenderToken(adminUser, roles);

      return reply.status(201).send({
        success: true,
        message: isClaimFlow
          ? "Account claimed successfully"
          : "Lender registered successfully",
        data: {
          organizationId: lenderOrg.id,
          adminUserId: adminUser.id,
          inviteAccepted: true,
          emailVerified: true,
          emailVerificationRequired: false,
          claimFlow: isClaimFlow,
          redirectTo: isClaimFlow ? "/profile/edit?onboarding=1" : "/",
          token,
          user: {
            id: adminUser.id,
            email: adminUser.email,
            name: `${adminUser.firstName || ""} ${adminUser.lastName || ""}`.trim(),
            organizationId: lenderOrg.id,
            organizationName: lenderOrg.name,
            roles,
            emailVerified: true,
          },
        },
      });
    },
  );
}

module.exports = lenderRegisterRoutes;
