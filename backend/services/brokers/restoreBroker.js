const {
  isWithinBrokerRestoreWindow,
  getDeletedBrokerRetentionDays,
} = require("./deletedBrokerRetention");

/**
 * Restore a soft-deleted broker org within the retention window.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} brokerOrgId
 * @param {{ userId?: string|null, orgId?: string|null }} [actor]
 */
async function restoreBrokerOrg(prisma, brokerOrgId, actor = {}) {
  const broker = await prisma.organization.findFirst({
    where: {
      id: brokerOrgId,
      type: "BROKER",
      isDeleted: true,
    },
    select: {
      id: true,
      name: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!broker) {
    const err = new Error("Deleted broker not found.");
    err.statusCode = 404;
    throw err;
  }

  if (!isWithinBrokerRestoreWindow(broker.deletedAt)) {
    const err = new Error(
      `This broker can no longer be restored. The ${getDeletedBrokerRetentionDays()}-day return window has ended.`,
    );
    err.statusCode = 410;
    throw err;
  }

  await prisma.$transaction(async (tx) => {
    await tx.organization.update({
      where: { id: brokerOrgId },
      data: {
        isDeleted: false,
        deletedAt: null,
        status: "ACTIVE",
      },
    });

    await tx.userAccount.updateMany({
      where: {
        organizationId: brokerOrgId,
        status: "DISABLED",
        isDeleted: { not: true },
      },
      data: { status: "ACTIVE" },
    });

    const clients = await tx.client.findMany({
      where: { primaryBrokerOrgId: brokerOrgId, isDeleted: { not: true } },
      select: { id: true },
    });
    const clientIds = clients.map((c) => c.id);
    if (clientIds.length) {
      await tx.client.updateMany({
        where: { id: { in: clientIds } },
        data: { isActive: true },
      });
      await tx.clientPortalUser.updateMany({
        where: { clientId: { in: clientIds } },
        data: { isActive: true },
      });
    }

    await tx.brokerLenderAccess.updateMany({
      where: { brokerOrgId },
      data: { isActive: true },
    });

    await tx.affiliateLink.updateMany({
      where: { brokerOrgId },
      data: { isActive: true },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: actor.userId ?? null,
        actorOrgId: actor.orgId ?? null,
        dashboard: "PLATFORM",
        category: "USER_MANAGEMENT",
        action: "BROKER_ORG_RESTORED",
        entityType: "Organization",
        entityId: brokerOrgId,
        oldValueJson: JSON.stringify({
          status: broker.status,
          isDeleted: true,
          deletedAt: broker.deletedAt,
        }),
        newValueJson: JSON.stringify({
          status: "ACTIVE",
          isDeleted: false,
          name: broker.name,
        }),
      },
    });
  });

  return { id: broker.id, name: broker.name };
}

/**
 * Restore many soft-deleted brokers. Continues on per-id failures.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string[]} ids
 * @param {{ userId?: string|null, orgId?: string|null }} [actor]
 */
async function restoreBrokersBulk(prisma, ids, actor = {}) {
  const uniqueIds = [...new Set((ids || []).map(String).filter(Boolean))];
  const restored = [];
  const failed = [];

  for (const id of uniqueIds) {
    try {
      const row = await restoreBrokerOrg(prisma, id, actor);
      restored.push(row);
    } catch (error) {
      failed.push({
        id,
        message: error?.message || "Could not restore broker.",
      });
    }
  }

  return {
    requested: uniqueIds.length,
    restored,
    failed,
  };
}

module.exports = {
  restoreBrokerOrg,
  restoreBrokersBulk,
};
