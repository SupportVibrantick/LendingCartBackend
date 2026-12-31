// routes/admin/lenders/update.js

const { adminLogs } = require("../../../services/logger/contextLogger.js");
const bcrypt = require("bcrypt");
const {
  findLenderAdminUser,
  normalizeEmail,
} = require("../../../utils/lender/findLenderAdminUser.js");
const {
  writeExtendedLenderProfileFields,
} = require("../../../services/lender/lenderProfileExtendedFields");
const {
  syncLenderProfileFromProducts,
} = require("../../../utils/lender/syncLenderProfileFromProducts");

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
  "DC",
]);

function optionalText(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value ?? "").trim();
  return trimmed || null;
}

function isValidUSZip(value) {
  return /^\d{5}(-\d{4})?$/.test(String(value || "").trim());
}

function normalizePhoneDigits(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits || "";
}

/** Common stored variants for the same 10-digit US number. */
function phoneMatchVariants(digits) {
  if (!digits) return [];
  const variants = new Set([digits]);
  if (digits.length === 10) {
    variants.add(
      `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`,
    );
    variants.add(`(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`);
    variants.add(`${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`);
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    const local = digits.slice(1);
    variants.add(local);
    variants.add(`+1${local}`);
    variants.add(
      `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`,
    );
  }
  return [...variants];
}

/**
 * @param {import("fastify").FastifyInstance} fastify
 */
async function updateLenderRoutes(fastify) {
  fastify.patch(
    "/:id",
    {
      schema: {
        tags: ["Admin -> Lenders"],
        summary: "Update lender organization & admin",
        description:
          "Update lender organization details, lender admin user and broker access.",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", format: "uuid" },
          },
        },
        body: {
          type: "object",
          properties: {
            organizationName: { type: "string" },
            organizationEmail: { type: "string", format: "email" },
            organizationPhone: { type: "string" },
            organizationStatus: {
              type: "string",
              enum: ["ACTIVE", "INACTIVE"],
            },

            adminFirstName: { type: "string" },
            adminLastName: { type: "string" },
            adminEmail: { type: "string", format: "email" },
            adminPhone: { type: "string" },
            adminStatus: {
              type: "string",
              enum: ["ACTIVE", "INVITED", "DISABLED"],
            },
            adminPassword: { type: "string" },

            brokerOrgId: { type: "string", format: "uuid", nullable: true },

            lenderType: { type: "string", nullable: true },
            website: { type: "string", nullable: true },
            nmls: { type: "string", nullable: true },
            address: { type: "string", nullable: true },
            city: { type: "string", nullable: true },
            state: { type: "string", nullable: true },
            zip: { type: "string", nullable: true },
            summary: { type: "string", nullable: true },
            fundingSpeedDays: {
              anyOf: [
                { type: "integer", minimum: 1, maximum: 365 },
                { type: "null" },
                { type: "string" },
              ],
            },
          },
        },
      },
    },

    async (request, reply) => {
      const prisma = fastify.prisma;
      const lenderOrgId = request.params.id;
      const body = request.body || {};

      try {
        // ===============================
        // CHECK LENDER ORGANIZATION
        // ===============================
        const lenderOrg = await prisma.organization.findFirst({
          where: {
            id: lenderOrgId,
            type: "LENDER",
            isDeleted: { not: true },
          },
        });

        if (!lenderOrg) {
          return reply.status(404).send({
            success: false,
            message: "Lender organization not found.",
          });
        }

        // ===============================
        // BROKER VALIDATION
        // ===============================
        let brokerOrg = null;

        if (body.brokerOrgId) {
          brokerOrg = await prisma.organization.findFirst({
            where: {
              id: body.brokerOrgId,
              type: "BROKER",
              isDeleted: { not: true },
            },
          });

          if (!brokerOrg) {
            return reply.status(400).send({
              success: false,
              message:
                "Invalid brokerOrgId. Broker organization not found or inactive.",
              field: "brokerOrgId",
            });
          }
        }

        // ===============================
        // DUPLICATE CHECKS (ORG)
        // ===============================

        if (body.organizationName) {
          const exists = await prisma.organization.findFirst({
            where: {
              name: body.organizationName,
              id: { not: lenderOrgId },
            },
          });

          if (exists) {
            return reply.status(409).send({
              success: false,
              message: "Organization name already exists.",
              field: "organizationName",
            });
          }
        }

        if (body.organizationEmail) {
          const nextOrgEmail = body.organizationEmail.trim();
          const currentOrgEmail = lenderOrg.email?.trim() || "";

          if (
            normalizeEmail(nextOrgEmail) !== normalizeEmail(currentOrgEmail)
          ) {
            const exists = await prisma.organization.findFirst({
              where: {
                email: {
                  equals: nextOrgEmail,
                  mode: "insensitive",
                },
                id: { not: lenderOrgId },
                isDeleted: { not: true },
              },
            });

            if (exists) {
              return reply.status(409).send({
                success: false,
                message: "Organization email already exists.",
                field: "organizationEmail",
              });
            }
          }
        }

        if (body.organizationPhone) {
          const nextPhone = normalizePhoneDigits(body.organizationPhone);
          const currentPhone = normalizePhoneDigits(lenderOrg.phone);

          // Same number (any formatting) → allow update, like email.
          if (nextPhone && nextPhone !== currentPhone) {
            const variants = phoneMatchVariants(nextPhone);
            const exists = await prisma.organization.findFirst({
              where: {
                id: { not: lenderOrgId },
                isDeleted: { not: true },
                phone: { in: variants },
              },
            });

            if (exists) {
              return reply.status(409).send({
                success: false,
                message: "Organization phone already exists.",
                field: "organizationPhone",
              });
            }
          }
        }

        // ===============================
        // FIND ADMIN USER
        // ===============================
        const adminUser = await findLenderAdminUser(prisma, lenderOrgId);

        if (!adminUser) {
          return reply.status(404).send({
            success: false,
            message: "Lender admin user not found.",
          });
        }

        // ===============================
        // DUPLICATE ADMIN EMAIL
        // ===============================
        if (body.adminEmail) {
          const nextAdminEmail = body.adminEmail.trim();
          const currentAdminEmail = adminUser.email?.trim() || "";

          if (
            normalizeEmail(nextAdminEmail) !== normalizeEmail(currentAdminEmail)
          ) {
            const exists = await prisma.userAccount.findFirst({
              where: {
                email: {
                  equals: nextAdminEmail,
                  mode: "insensitive",
                },
                id: { not: adminUser.id },
                isDeleted: { not: true },
              },
            });

            if (exists) {
              return reply.status(409).send({
                success: false,
                message: "Admin email already in use.",
                field: "adminEmail",
              });
            }
          }
        }

        const state = optionalText(body.state);
        if (state && !US_STATE_CODES.has(state.toUpperCase())) {
          return reply.status(400).send({
            success: false,
            message: "Select a valid US state.",
            field: "state",
          });
        }

        const zip = optionalText(body.zip);
        if (zip && !isValidUSZip(zip)) {
          return reply.status(400).send({
            success: false,
            message: "Enter a valid US ZIP (12345 or 12345-6789).",
            field: "zip",
          });
        }

        let fundingSpeedDays;
        if (body.fundingSpeedDays !== undefined) {
          if (
            body.fundingSpeedDays === null ||
            body.fundingSpeedDays === ""
          ) {
            fundingSpeedDays = null;
          } else {
            const parsed = Number(body.fundingSpeedDays);
            if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
              return reply.status(400).send({
                success: false,
                message: "Funding speed must be between 1 and 365 days.",
                field: "fundingSpeedDays",
              });
            }
            fundingSpeedDays = parsed;
          }
        }

        // ===============================
        // TRANSACTION
        // ===============================

        const result = await prisma.$transaction(async (tx) => {
          let updatedOrg = null;
          let updatedAdmin = null;
          let brokerAccessUpdated = false;

          // -------------------
          // UPDATE ORGANIZATION
          // -------------------

          const orgUpdates = {};

          if (body.organizationName)
            orgUpdates.name = body.organizationName;

          if (body.organizationEmail)
            orgUpdates.email = body.organizationEmail.trim();

          if (body.organizationPhone) {
            orgUpdates.phone =
              normalizePhoneDigits(body.organizationPhone) ||
              body.organizationPhone;
          }

          if (body.organizationStatus)
            orgUpdates.status = body.organizationStatus;

          if (Object.keys(orgUpdates).length) {
            updatedOrg = await tx.organization.update({
              where: { id: lenderOrgId },
              data: orgUpdates,
            });
          }

          // -------------------
          // UPDATE ADMIN
          // -------------------

          const adminUpdates = {};

          if (body.adminFirstName)
            adminUpdates.firstName = body.adminFirstName;

          if (body.adminLastName)
            adminUpdates.lastName = body.adminLastName;

          if (body.adminEmail)
            adminUpdates.email = body.adminEmail.trim();

          if (body.adminPhone)
            adminUpdates.phone = body.adminPhone;

          if (body.adminStatus)
            adminUpdates.status = body.adminStatus;

          if (body.adminPassword) {
            adminUpdates.passwordHash = await bcrypt.hash(
              body.adminPassword,
              12
            );
          }

          if (Object.keys(adminUpdates).length) {
            updatedAdmin = await tx.userAccount.update({
              where: { id: adminUser.id },
              data: adminUpdates,
            });
          }

          // -------------------
          // BROKER ACCESS UPDATE
          // -------------------

          if (body.brokerOrgId !== undefined) {
            await tx.brokerLenderAccess.deleteMany({
              where: { lenderOrgId },
            });

            if (brokerOrg) {
              await tx.brokerLenderAccess.create({
                data: {
                  brokerOrgId: brokerOrg.id,
                  lenderOrgId,
                  source: "PLATFORM_DEFAULT",
                  isActive: true,
                },
              });

              brokerAccessUpdated = true;
            }
          }

          return {
            updatedOrg,
            updatedAdmin,
            brokerAccessUpdated,
          };
        });

        const profileData = {};
        if (body.summary !== undefined) {
          profileData.summary = optionalText(body.summary);
        }
        if (fundingSpeedDays !== undefined) {
          profileData.fundingSpeedDays = fundingSpeedDays;
        }

        if (Object.keys(profileData).length > 0) {
          await prisma.lenderProfile.upsert({
            where: { lenderOrgId },
            create: {
              lenderOrgId,
              ...profileData,
            },
            update: profileData,
          });
        }

        await writeExtendedLenderProfileFields(lenderOrgId, {
          lenderType: optionalText(body.lenderType),
          website: optionalText(body.website),
          nmls: optionalText(body.nmls),
          address: optionalText(body.address),
          city: optionalText(body.city),
          state: state ? state.toUpperCase() : state,
          zip,
        });

        await syncLenderProfileFromProducts(prisma, lenderOrgId);

        adminLogs.info("Lender updated successfully", {
          lenderOrgId,
          adminUserId: adminUser.id,
          brokerAccessUpdated: result.brokerAccessUpdated,
        });

        return reply.send({
          success: true,
          message: "Lender updated successfully.",
          data: result,
        });
      } catch (error) {
        adminLogs.error("Lender update failed", error);

        return reply.status(500).send({
          success: false,
          message: "Server error occurred while updating lender.",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : undefined,
        });
      }
    }
  );
}

module.exports = updateLenderRoutes;