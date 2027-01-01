const fp = require("fastify-plugin");
const crypto = require("crypto");
const {
  buildSubmissionFieldsPayload,
  loadProductFieldIdMap,
} = require("../../../../services/applications/staticSubmissionFields");
const {
  notifyBroker,
  BROKER_NOTIFICATION_EVENTS,
} = require("../../../../services/notifications/brokerNotifications");
const {
  createClientPortalToken,
  sendClientPortalAccessEmail,
} = require("../../../../services/emails/clientPortalAccessEmail");
const {
  resolveBorrowerNameParts,
  resolveClientDisplayName,
  resolveBorrowerEmail,
} = require("../../../../utils/applications/resolveBorrowerIdentity");
const {
  resolveSubmitLoanProduct,
} = require("../../../../utils/applications/resolveSubmitLoanProduct");
const {
  SOURCE_PORTALS,
  resolvePublicApplicationLinkByToken,
  touchPublicApplicationLink,
  buildLoanApplicationProvenanceFromLink,
} = require("../../../../services/applications/publicApplicationLink");
const {
  findOrCreateBorrowerClient,
} = require("../../../../services/clientPortal/findOrCreateBorrowerClient");
const {
  findOrCreateClientOfficerConversation,
  syncClientBrokerTeamParticipants,
} = require("../../../../services/messaging/brokerOfficerConversation");
const {
  autoAssignLoanOfficerCoBrokers,
} = require("../../../../services/broker/autoAssignLoanOfficerCoBrokers");
const {
  autoAssignSubBrokerLoanOfficers,
} = require("../../../../services/broker/autoAssignSubBrokerLoanOfficers");

async function submitApplication(fastify) {
  fastify.post(
    "/submit",
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
          errorResponseBuilder: () => ({
            statusCode: 429,
            error: "Too Many Requests",
            success: false,
            message: "Too many application submissions. Please slow down.",
          }),
        },
      },
    },
    async (req, reply) => {
    const {
      applicationId: brokerApplicationId,
      applicationProductId,
      loanProductCode,
      brokerOrgId: bodyBrokerOrgId,
      ref: bodyRef,
      fields,
      market: requestedMarket,
      currency: requestedCurrency,
    } = req.body || {};

    const isCanadianSubmission =
      String(requestedMarket || "").trim().toUpperCase() === "CA" ||
      String(loanProductCode || "").trim().toUpperCase().startsWith("CA_");
    const resolvedMarket = isCanadianSubmission ? "CA" : "US";
    const resolvedCurrency = isCanadianSubmission
      ? String(requestedCurrency || "CAD").trim().toUpperCase() === "USD"
        ? "USD"
        : "CAD"
      : String(requestedCurrency || "USD").trim().toUpperCase() === "CAD"
        ? "CAD"
        : "USD";

    if (!Array.isArray(fields)) {
      return reply.code(400).send({
        success: false,
        message: "Invalid payload",
      });
    }

    let resolvedLoanProductCode;
    let resolvedApplicationProductId = null;
    let brokerOrgId;
    let publicLink = null;
    let provenance = buildLoanApplicationProvenanceFromLink(null);

    const refToken = String(bodyRef || "").trim();

    if (refToken) {
      const resolved = await resolvePublicApplicationLinkByToken(
        fastify.prisma,
        refToken,
      );

      if (!resolved.ok) {
        return reply.code(resolved.status).send({
          success: false,
          code: resolved.code,
          message: resolved.message,
        });
      }

      // Prefer token ownership; never trust body brokerOrgId when ref is present.
      brokerOrgId = resolved.brokerOrganizationId;
      publicLink = resolved.link;
      provenance = buildLoanApplicationProvenanceFromLink(resolved.link);

      if (!provenance.brokerUserId && resolved.link?.createdByUserId) {
        const creator = await fastify.prisma.userAccount.findFirst({
          where: {
            id: resolved.link.createdByUserId,
            organizationId: brokerOrgId,
            isDeleted: false,
            roles: {
              some: { role: { name: "BROKER_OFFICER" } },
            },
          },
          select: {
            id: true,
            roles: { select: { role: { select: { name: true } } } },
          },
        });

        if (creator) {
          const roleNames = creator.roles.map((entry) => entry.role.name);
          const isBrokerAdminLink =
            resolved.link.sourcePortal === SOURCE_PORTALS.BROKER &&
            roleNames.includes("BROKER_ADMIN");
          if (!isBrokerAdminLink) {
            provenance.brokerUserId = creator.id;
          }
        }
      }

      if (!loanProductCode && !(brokerApplicationId && applicationProductId)) {
        return reply.code(400).send({
          success: false,
          message:
            "Provide loanProductCode with ref, or applicationId + applicationProductId",
        });
      }

      if (loanProductCode) {
        const resolvedProduct = await resolveSubmitLoanProduct(fastify.prisma, {
          loanProductCode,
        });

        if (resolvedProduct.error) {
          return reply.code(resolvedProduct.error.status).send({
            success: false,
            message: resolvedProduct.error.message,
          });
        }

        resolvedLoanProductCode = resolvedProduct.loanProductCode;
        resolvedApplicationProductId = null;
      } else {
        const brokerProduct =
          await fastify.prisma.brokerApplicationProduct.findFirst({
            where: {
              id: applicationProductId,
              isActive: true,
              brokerApplication: {
                id: brokerApplicationId,
                isActive: true,
                brokerOrgId,
              },
            },
            select: {
              id: true,
              loanProductCode: true,
            },
          });

        if (!brokerProduct) {
          return reply.code(404).send({
            success: false,
            message: "Invalid application product",
          });
        }

        resolvedLoanProductCode = brokerProduct.loanProductCode;
        resolvedApplicationProductId = brokerProduct.id;
      }
    } else if (loanProductCode && bodyBrokerOrgId) {
      const resolvedProduct = await resolveSubmitLoanProduct(fastify.prisma, {
        loanProductCode,
      });

      if (resolvedProduct.error) {
        return reply.code(resolvedProduct.error.status).send({
          success: false,
          message: resolvedProduct.error.message,
        });
      }

      const org = await fastify.prisma.organization.findFirst({
        where: {
          id: bodyBrokerOrgId,
          type: "BROKER",
          isDeleted: { not: true },
        },
        select: { id: true },
      });

      if (!org) {
        return reply.code(404).send({
          success: false,
          message: "Invalid broker organization",
        });
      }

      resolvedLoanProductCode = resolvedProduct.loanProductCode;
      resolvedApplicationProductId = null;
      brokerOrgId = org.id;
      provenance = {
        publicApplicationLinkId: null,
        publicSourcePortal: SOURCE_PORTALS.LEGACY,
        publicCreatedByUserId: null,
        brokerUserId: null,
        assignCoBrokerId: null,
      };
    } else if (brokerApplicationId && applicationProductId) {
      // Legacy Application Builder path
      const brokerProduct =
        await fastify.prisma.brokerApplicationProduct.findFirst({
          where: {
            id: applicationProductId,
            isActive: true,
            brokerApplication: {
              id: brokerApplicationId,
              isActive: true,
            },
          },
          select: {
            id: true,
            loanProductCode: true,
            brokerApplication: {
              select: { brokerOrgId: true },
            },
          },
        });

      if (!brokerProduct) {
        return reply.code(404).send({
          success: false,
          message: "Invalid application product",
        });
      }

      resolvedLoanProductCode = brokerProduct.loanProductCode;
      resolvedApplicationProductId = brokerProduct.id;
      brokerOrgId = brokerProduct.brokerApplication.brokerOrgId;
      provenance = {
        publicApplicationLinkId: null,
        publicSourcePortal: SOURCE_PORTALS.LEGACY,
        publicCreatedByUserId: null,
        brokerUserId: null,
        assignCoBrokerId: null,
      };
    } else {
      return reply.code(400).send({
        success: false,
        message:
          "Provide ref + loanProductCode, loanProductCode + brokerOrgId, or applicationId + applicationProductId",
      });
    }

    const {
      assertPublicLoanAccess,
      getPublicLoanEntitlements,
    } = require("../../../../utils/applications/publicLoanEntitlements");
    const loanDenied = await assertPublicLoanAccess(
      fastify.prisma,
      brokerOrgId,
      {
        loanProductCode: resolvedLoanProductCode,
        fields,
      },
    );
    if (loanDenied) {
      return reply.code(loanDenied.status).send({
        success: false,
        message: loanDenied.message,
      });
    }

    const {
      getFeeAgreementRequestError,
      tryAttachFeeAgreementIfRequested,
    } = require("../../../../services/feeAgreement/attachFeeAgreementToApplication");
    const wantsFeeAgreement = req.body?.feeAgreement?.include === true;
    if (wantsFeeAgreement) {
      const loanEntitlements = await getPublicLoanEntitlements(
        fastify.prisma,
        brokerOrgId,
      );
      if (!loanEntitlements.feeAgreementEnabled) {
        return reply.code(403).send({
          success: false,
          message: "Fee agreement is not available on this broker's plan",
        });
      }
      const feeAgreementError = getFeeAgreementRequestError(req.body);
      if (feeAgreementError) {
        return reply.code(400).send({
          success: false,
          message: feeAgreementError,
        });
      }
    }

    const {
      assertApplicationQuotaAvailable,
    } = require("../../../../services/subscription/subscriptionBilling");
    const quota = await assertApplicationQuotaAvailable(
      fastify.prisma,
      brokerOrgId,
    );
    if (!quota.ok) {
      return reply.code(quota.statusCode || 403).send({
        success: false,
        code: quota.code,
        message: quota.message,
      });
    }

    let result;
    try {
      result = await fastify.prisma.$transaction(async (tx) => {
        const borrowerEmail = resolveBorrowerEmail(fields);
        const { firstName, lastName, displayName } =
          resolveBorrowerNameParts(fields);

        if (!borrowerEmail) {
          throw new Error("Email is required");
        }

        const {
          client,
          email: normalizedEmail,
          warnings: clientWarnings,
        } = await findOrCreateBorrowerClient(tx, {
          brokerOrgId,
          email: borrowerEmail,
          firstName,
          lastName,
          displayName,
          logger: fastify.log,
        });

        const loanApplication = await tx.loanApplication.create({
          data: {
            id: crypto.randomUUID(),
            applicationNumber: `APP-${Date.now()}`,
            brokerOrgId,
            clientId: client.id,
            loanProductCode: resolvedLoanProductCode,
            market: resolvedMarket,
            currency: resolvedCurrency,
            status: "CLIENT_PENDING",
            brokerUserId: provenance.brokerUserId || null,
            publicApplicationLinkId: provenance.publicApplicationLinkId,
            publicSourcePortal: provenance.publicSourcePortal,
            publicCreatedByUserId: provenance.publicCreatedByUserId,
            ...(provenance.brokerUserId
              ? {
                  loanOfficerAssignments: {
                    create: {
                      loanOfficerId: provenance.brokerUserId,
                      assignedById: provenance.brokerUserId,
                    },
                  },
                }
              : {}),
          },
        });

        const submission = await tx.applicationSubmission.create({
          data: {
            applicationId: loanApplication.id,
            ...(resolvedApplicationProductId
              ? { applicationProductId: resolvedApplicationProductId }
              : {}),
            status: "CLIENT_PENDING",
          },
        });

        const fieldIdByKey = await loadProductFieldIdMap(
          tx,
          resolvedApplicationProductId,
        );

        const normalizedFields = buildSubmissionFieldsPayload(
          fields,
          fieldIdByKey,
        );

        const submissionFields = normalizedFields.map((f) => ({
          submissionId: submission.id,
          ...f,
        }));

        if (submissionFields.length > 0) {
          await tx.applicationSubmissionField.createMany({
            data: submissionFields,
          });
        }

        if (provenance.assignCoBrokerId) {
          await tx.subBrokerApplication.create({
            data: {
              loanApplicationId: loanApplication.id,
              subBrokerId: provenance.assignCoBrokerId,
              assignedById: provenance.assignCoBrokerId,
            },
          });
        }

        if (publicLink?.id) {
          await touchPublicApplicationLink(tx, publicLink.id);
        }

        const portalToken = await createClientPortalToken(tx, {
          loanApplicationId: loanApplication.id,
          clientId: client.id,
        });

        return {
          submission,
          loanApplication,
          client,
          brokerOrgId,
          borrowerEmail: normalizedEmail,
          portalToken,
          sourcePortal: provenance.publicSourcePortal,
          assignedLoanOfficerId: provenance.brokerUserId || null,
          assignedCoBrokerId: provenance.assignCoBrokerId || null,
          warnings: clientWarnings,
          clientDisplayName: resolveClientDisplayName({
            client,
            contacts: client.contacts,
            fields,
          }),
        };
      });
    } catch (error) {
      fastify.log.error(error);
      return reply.code(400).send({
        success: false,
        message: error.message || "Failed to submit application",
      });
    }

    try {
      const brokerOrg = await fastify.prisma.organization.findUnique({
        where: { id: result.brokerOrgId },
        select: { name: true },
      });

      await sendClientPortalAccessEmail({
        prisma: fastify.prisma,
        to: result.borrowerEmail,
        clientName: result.clientDisplayName,
        applicationNumber: result.loanApplication.applicationNumber,
        brokerName: brokerOrg?.name,
        brokerOrgId: result.brokerOrgId,
        portalToken: result.portalToken,
        idempotencyKey: `public-submit-portal:${result.loanApplication.id}`,
      });

      fastify.log.info(
        {
          borrowerEmail: result.borrowerEmail,
          applicationId: result.loanApplication.id,
        },
        "Client portal access email enqueued after public application submit",
      );
    } catch (mailErr) {
      fastify.log.error(
        {
          error: mailErr.message,
          applicationId: result.loanApplication.id,
          borrowerEmail: result.borrowerEmail,
        },
        "Failed to send client portal email after public application submit",
      );
    }

    try {
      const existingTeamThread = await fastify.prisma.conversation.findFirst({
        where: {
          loanApplicationId: result.loanApplication.id,
          type: "CLIENT_BROKER",
        },
        select: { id: true },
      });

      if (!existingTeamThread) {
        await fastify.prisma.conversation.create({
          data: {
            loanApplicationId: result.loanApplication.id,
            type: "CLIENT_BROKER",
          },
        });
      }

      await syncClientBrokerTeamParticipants(fastify.prisma, {
        loanApplicationId: result.loanApplication.id,
        brokerOrgId: result.brokerOrgId,
      });

      if (result.assignedLoanOfficerId) {
        await autoAssignLoanOfficerCoBrokers(fastify.prisma, fastify, {
          loanApplicationId: result.loanApplication.id,
          loanOfficerId: result.assignedLoanOfficerId,
          brokerOrgId: result.brokerOrgId,
          assignedByUserId: result.assignedLoanOfficerId,
        });
      }

      if (result.assignedCoBrokerId) {
        await autoAssignSubBrokerLoanOfficers(fastify.prisma, fastify, {
          loanApplicationId: result.loanApplication.id,
          subBrokerId: result.assignedCoBrokerId,
          brokerOrgId: result.brokerOrgId,
          assignedByUserId: result.assignedCoBrokerId,
        });
      }

      if (result.assignedLoanOfficerId && result.client?.id) {
        await findOrCreateClientOfficerConversation(fastify.prisma, {
          loanApplicationId: result.loanApplication.id,
          loanOfficerId: result.assignedLoanOfficerId,
          clientId: result.client.id,
        });
      }
    } catch (conversationErr) {
      fastify.log.error(
        {
          error: conversationErr.message,
          applicationId: result.loanApplication.id,
        },
        "Failed to sync broker team conversation after public application submit",
      );
    }

    const notifyMetadata = {
      applicationId: result.loanApplication.id,
      applicationNumber: result.loanApplication.applicationNumber,
      clientName: result.clientDisplayName,
      source: "PUBLIC_FORM",
      sourcePortal: result.sourcePortal,
      assignedLoanOfficerId: result.assignedLoanOfficerId,
    };

    await notifyBroker(fastify.prisma, fastify.io, {
      brokerOrgId: result.brokerOrgId,
      eventType: BROKER_NOTIFICATION_EVENTS.APPLICATION_SUBMITTED,
      category: "APPLICATION",
      subject: "New Application Submitted",
      body: `New application ${result.loanApplication.applicationNumber} submitted via public form`,
      metadata: notifyMetadata,
    });

    if (result.assignedLoanOfficerId) {
      await notifyBroker(fastify.prisma, fastify.io, {
        brokerOrgId: result.brokerOrgId,
        recipientUserId: result.assignedLoanOfficerId,
        eventType: BROKER_NOTIFICATION_EVENTS.APPLICATION_SUBMITTED,
        category: "APPLICATION",
        subject: "New Application Assigned To You",
        body: `New application ${result.loanApplication.applicationNumber} was submitted from your share link`,
        metadata: notifyMetadata,
      });
    }

    const feeAgreementWarning = wantsFeeAgreement
      ? await tryAttachFeeAgreementIfRequested(
          fastify,
          result.loanApplication.id,
          req.body,
        )
      : null;
    const warnings = [
      ...(result.warnings || []),
      ...(feeAgreementWarning ? [feeAgreementWarning] : []),
    ];

    return reply.code(201).send({
      success: true,
      message: "Application submitted successfully",
      data: {
        submissionId: result.submission.id,
        loanApplicationId: result.loanApplication.id,
        sourcePortal: result.sourcePortal,
        ...(warnings.length ? { warnings } : {}),
      },
    });
  });
}

module.exports = fp(submitApplication);
