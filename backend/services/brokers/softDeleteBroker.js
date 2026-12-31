const {
  getDeletedBrokerRetentionDays,
} = require("./deletedBrokerRetention");

/**
 * Soft-delete a broker org: hide it, disable logins, keep all records.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} brokerOrgId
 * @param {{ userId?: string|null, orgId?: string|null }} [actor]
 */
async function softDeleteBrokerOrg(prisma, brokerOrgId, actor = {}) {
  const broker = await prisma.organization.findFirst({
    where: {
      id: brokerOrgId,
      type: "BROKER",
      isDeleted: { not: true },
    },
    select: { id: true, name: true, status: true },
  });

  if (!broker) {
    const err = new Error("Broker not found or already deleted.");
    err.statusCode = 404;
    throw err;
  }

  await prisma.$transaction(async (tx) => {
    await tx.organization.update({
      where: { id: brokerOrgId },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: "INACTIVE",
      },
    });

    await tx.userAccount.updateMany({
      where: { organizationId: brokerOrgId },
      data: { status: "DISABLED" },
    });

    const clients = await tx.client.findMany({
      where: { primaryBrokerOrgId: brokerOrgId },
      select: { id: true },
    });
    const clientIds = clients.map((c) => c.id);
    if (clientIds.length) {
      await tx.client.updateMany({
        where: { id: { in: clientIds } },
        data: { isActive: false },
      });
      await tx.clientPortalUser.updateMany({
        where: { clientId: { in: clientIds } },
        data: { isActive: false },
      });
    }

    await tx.brokerLenderAccess.updateMany({
      where: { brokerOrgId },
      data: { isActive: false },
    });

    await tx.affiliateLink.updateMany({
      where: { brokerOrgId },
      data: { isActive: false },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId ?? null,
        actorOrgId: actor.orgId ?? null,
        dashboard: "PLATFORM",
        category: "USER_MANAGEMENT",
        action: "BROKER_ORG_ARCHIVED",
        entityType: "Organization",
        entityId: brokerOrgId,
        oldValueJson: JSON.stringify({
          status: broker.status,
          isDeleted: false,
        }),
        newValueJson: JSON.stringify({
          status: "INACTIVE",
          isDeleted: true,
          name: broker.name,
        }),
      },
    });
  });

  return {
    id: broker.id,
    name: broker.name,
    retentionDays: getDeletedBrokerRetentionDays(),
  };
}

/**
 * Soft-delete many brokers. Continues on per-id failures.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string[]} ids
 * @param {{ userId?: string|null, orgId?: string|null }} [actor]
 */
async function softDeleteBrokersBulk(prisma, ids, actor = {}) {
  const uniqueIds = [...new Set((ids || []).map(String).filter(Boolean))];
  const deleted = [];
  const failed = [];

  for (const id of uniqueIds) {
    try {
      const row = await softDeleteBrokerOrg(prisma, id, actor);
      deleted.push(row);
    } catch (error) {
      failed.push({
        id,
        message: error?.message || "Could not delete broker.",
      });
    }
  }

  return {
    requested: uniqueIds.length,
    deleted,
    failed,
    retentionDays: getDeletedBrokerRetentionDays(),
  };
}

module.exports = {
  softDeleteBrokerOrg,
  softDeleteBrokersBulk,
};
