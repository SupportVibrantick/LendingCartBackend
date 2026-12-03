const { adminLogs } = require("../../../services/logger/contextLogger.js");
const {
  resolvePeriod,
  createTrendBuckets,
  bucketKeyForDate,
  changePercent,
} = require("../../../utils/broker/dashboardPeriodAnalytics");

const LEAD_SOURCES = [
  { key: "commercialMastery", label: "Commercial Mastery", model: "commercialLendingMasteryLead" },
  { key: "landingPage", label: "CLM Landing Page", model: "clmLandingPageLead" },
  { key: "bookDemo", label: "Loan AI Demo", model: "loanAiBookDemoLead" },
  { key: "adminManual", label: "Admin Manual", model: "adminManualLead" },
];

const ACTIVE_SUBSCRIPTION_STATUSES = ["ACTIVE", "TRIAL", "PAST_DUE"];

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Build bucket scaffold ({ key, label, ...series }) for the resolved period. */
function buildBuckets(period, seriesKeys) {
  return createTrendBuckets(period).map(({ key, label }) => {
    const bucket = { key, label };
    for (const seriesKey of seriesKeys) bucket[seriesKey] = 0;
    return bucket;
  });
}

function fillBuckets(buckets, rows, period, seriesKey, getDate, getValue) {
  const lookup = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const row of rows) {
    const key = bucketKeyForDate(getDate(row), period.granularity);
    const bucket = key ? lookup.get(key) : null;
    if (!bucket) continue;
    bucket[seriesKey] += getValue ? getValue(row) : 1;
  }
}

function comparison(current, previous) {
  return {
    current,
    previous,
    changePercent: changePercent(current, previous),
  };
}

function groupToMap(rows, field) {
  const map = {};
  for (const row of rows) {
    const raw = row._count;
    map[row[field] ?? "UNKNOWN"] =
      typeof raw === "number" ? raw : toNumber(raw?._all);
  }
  return map;
}

function userName(user) {
  if (!user) return "Unknown";
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return name || user.email || "Unknown";
}

/**
 * @param {import("fastify").FastifyInstance} fastify
 */
async function adminStatsModulesRoutes(fastify) {
  fastify.get(
    "/modules",
    {
      schema: {
        tags: ["Admin -> Dashboard Stats"],
        summary: "Per-module analytics (brokers, lenders, officers, clients, contacts, subscriptions)",
        querystring: {
          type: "object",
          properties: {
            period: { type: "string", enum: ["7d", "30d", "90d", "12m"] },
          },
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;

      try {
        const period = resolvePeriod(request.query?.period);
        const current = { gte: period.start, lte: period.end };
        const previous = { gte: period.previousStart, lte: period.previousEnd };

        const officerWhere = {
          isDeleted: false,
          roles: { some: { role: { name: "BROKER_OFFICER" } } },
        };
        const subBrokerWhere = {
          isDeleted: false,
          roles: { some: { role: { name: "SUB_BROKER" } } },
        };

        const [
          brokerRows,
          brokerTotals,
          brokerPrevCount,
          lenderRows,
          lenderTotals,
          lenderPrevCount,
          lenderProfileStatus,
          lenderReviewStatus,
          lenderProductsByType,
          officerRows,
          officerStatus,
          officerPrevCount,
          subBrokerRows,
          subBrokerTotal,
          clientRows,
          clientTotals,
          clientPrevCount,
          topBrokerGroups,
          topOfficerGroups,
          leadPeriodRows,
          leadStatusGroups,
          leadPrevCounts,
          subscriptionStatus,
          subscriptionPackages,
          liveSubscriptions,
          newSubscriptionRows,
          subscriptionPrevCount,
          paidInvoiceRows,
          paidInvoicePrev,
          invoiceStatus,
          packages,
        ] = await Promise.all([
          // Brokers
          prisma.organization.findMany({
            where: { type: "BROKER", isDeleted: false, createdAt: current },
            select: { createdAt: true },
          }),
          prisma.organization.groupBy({
            by: ["status"],
            where: { type: "BROKER", isDeleted: false },
            _count: { _all: true },
          }),
          prisma.organization.count({
            where: { type: "BROKER", isDeleted: false, createdAt: previous },
          }),
          // Lenders
          prisma.organization.findMany({
            where: { type: "LENDER", isDeleted: false, createdAt: current },
            select: { createdAt: true },
          }),
          prisma.organization.groupBy({
            by: ["status"],
            where: { type: "LENDER", isDeleted: false },
            _count: { _all: true },
          }),
          prisma.organization.count({
            where: { type: "LENDER", isDeleted: false, createdAt: previous },
          }),
          prisma.lenderProfile.groupBy({
            by: ["profileStatus"],
            _count: { _all: true },
          }),
          prisma.lenderReview.groupBy({
            by: ["reviewStatus"],
            _count: { _all: true },
          }),
          prisma.lenderProduct.groupBy({
            by: ["loanProductCode"],
            where: { isActive: true },
            _count: { _all: true },
          }),
          // Officers + co-brokers
          prisma.userAccount.findMany({
            where: { ...officerWhere, createdAt: current },
            select: { createdAt: true },
          }),
          prisma.userAccount.groupBy({
            by: ["status"],
            where: officerWhere,
            _count: { _all: true },
          }),
          prisma.userAccount.count({
            where: { ...officerWhere, createdAt: previous },
          }),
          prisma.userAccount.findMany({
            where: { ...subBrokerWhere, createdAt: current },
            select: { createdAt: true },
          }),
          prisma.userAccount.count({ where: subBrokerWhere }),
          // Clients
          prisma.client.findMany({
            where: { isDeleted: false, createdAt: current },
            select: { createdAt: true },
          }),
          prisma.client.groupBy({
            by: ["isActive"],
            where: { isDeleted: false },
            _count: { _all: true },
          }),
          prisma.client.count({
            where: { isDeleted: false, createdAt: previous },
          }),
          // Leaderboards (by applications created in period)
          prisma.loanApplication.groupBy({
            by: ["brokerOrgId"],
            where: { createdAt: current },
            _count: { _all: true },
            orderBy: { _count: { brokerOrgId: "desc" } },
            take: 6,
          }),
          prisma.loanApplication.groupBy({
            by: ["brokerUserId"],
            where: { createdAt: current, brokerUserId: { not: null } },
            _count: { _all: true },
            orderBy: { _count: { brokerUserId: "desc" } },
            take: 6,
          }),
          // Contacts / leads
          Promise.all(
            LEAD_SOURCES.map((source) =>
              prisma[source.model].findMany({
                where: { createdAt: current },
                select: { createdAt: true },
              }),
            ),
          ),
          Promise.all(
            LEAD_SOURCES.map((source) =>
              prisma[source.model].groupBy({
                by: ["status"],
                _count: { _all: true },
              }),
            ),
          ),
          Promise.all(
            LEAD_SOURCES.map((source) =>
              prisma[source.model].count({ where: { createdAt: previous } }),
            ),
          ),
          // Subscriptions
          prisma.organizationSubscription.groupBy({
            by: ["status"],
            _count: { _all: true },
          }),
          prisma.organizationSubscription.groupBy({
            by: ["packageId"],
            where: { status: { in: ACTIVE_SUBSCRIPTION_STATUSES } },
            _count: { _all: true },
          }),
          prisma.organizationSubscription.findMany({
            where: { status: { in: ["ACTIVE", "PAST_DUE"] } },
            select: {
              billingCycle: true,
              package: { select: { priceMonthly: true, priceYearly: true } },
            },
          }),
          prisma.organizationSubscription.findMany({
            where: { createdAt: current },
            select: { createdAt: true },
          }),
          prisma.organizationSubscription.count({
            where: { createdAt: previous },
          }),
          prisma.subscriptionInvoice.findMany({
            where: { status: "PAID", paidAt: current },
            select: { paidAt: true, amount: true },
          }),
          prisma.subscriptionInvoice.findMany({
            where: { status: "PAID", paidAt: previous },
            select: { amount: true },
          }),
          prisma.subscriptionInvoice.groupBy({
            by: ["status"],
            _count: { _all: true },
          }),
          prisma.subscriptionPackage.findMany({
            select: { id: true, name: true, code: true, sortOrder: true },
            orderBy: { sortOrder: "asc" },
          }),
        ]);

        // ---------- Brokers ----------
        const brokerBuckets = buildBuckets(period, ["count"]);
        fillBuckets(brokerBuckets, brokerRows, period, "count", (r) => r.createdAt);
        const brokerStatus = groupToMap(brokerTotals, "status");
        const brokerTotal = Object.values(brokerStatus).reduce((a, b) => a + b, 0);

        const topBrokerOrgIds = topBrokerGroups.map((row) => row.brokerOrgId);
        const topBrokerOrgs = topBrokerOrgIds.length
          ? await prisma.organization.findMany({
              where: { id: { in: topBrokerOrgIds } },
              select: { id: true, name: true },
            })
          : [];
        const brokerNameById = new Map(topBrokerOrgs.map((o) => [o.id, o.name]));

        // ---------- Lenders ----------
        const lenderBuckets = buildBuckets(period, ["count"]);
        fillBuckets(lenderBuckets, lenderRows, period, "count", (r) => r.createdAt);
        const lenderStatus = groupToMap(lenderTotals, "status");
        const lenderTotal = Object.values(lenderStatus).reduce((a, b) => a + b, 0);

        // ---------- Officers ----------
        const officerBuckets = buildBuckets(period, ["officers", "coBrokers"]);
        fillBuckets(officerBuckets, officerRows, period, "officers", (r) => r.createdAt);
        fillBuckets(officerBuckets, subBrokerRows, period, "coBrokers", (r) => r.createdAt);
        const officerStatusMap = groupToMap(officerStatus, "status");
        const officerTotal = Object.values(officerStatusMap).reduce((a, b) => a + b, 0);

        const topOfficerIds = topOfficerGroups.map((row) => row.brokerUserId);
        const topOfficerUsers = topOfficerIds.length
          ? await prisma.userAccount.findMany({
              where: { id: { in: topOfficerIds } },
              select: { id: true, firstName: true, lastName: true, email: true },
            })
          : [];
        const officerById = new Map(topOfficerUsers.map((u) => [u.id, u]));

        // ---------- Clients ----------
        const clientBuckets = buildBuckets(period, ["count"]);
        fillBuckets(clientBuckets, clientRows, period, "count", (r) => r.createdAt);
        const clientActive = clientTotals.find((r) => r.isActive === true)?._count?._all ?? 0;
        const clientInactive = clientTotals.find((r) => r.isActive === false)?._count?._all ?? 0;

        // ---------- Contacts / leads ----------
        const leadBuckets = buildBuckets(
          period,
          LEAD_SOURCES.map((s) => s.key),
        );
        LEAD_SOURCES.forEach((source, index) => {
          fillBuckets(
            leadBuckets,
            leadPeriodRows[index],
            period,
            source.key,
            (r) => r.createdAt,
          );
        });
        const leadStatusTotals = {};
        const leadBySource = LEAD_SOURCES.map((source, index) => {
          const statusMap = groupToMap(leadStatusGroups[index], "status");
          for (const [status, count] of Object.entries(statusMap)) {
            leadStatusTotals[status] = (leadStatusTotals[status] || 0) + count;
          }
          return {
            key: source.key,
            label: source.label,
            total: Object.values(statusMap).reduce((a, b) => a + b, 0),
            inPeriod: leadPeriodRows[index].length,
          };
        });
        const leadTotal = leadBySource.reduce((sum, s) => sum + s.total, 0);
        const leadInPeriod = leadBySource.reduce((sum, s) => sum + s.inPeriod, 0);
        const leadPrev = leadPrevCounts.reduce((sum, n) => sum + n, 0);
        const leadConverted = leadStatusTotals.CONVERTED || 0;

        // ---------- Subscriptions ----------
        const packageById = new Map(packages.map((p) => [p.id, p]));
        const subscriptionStatusMap = groupToMap(subscriptionStatus, "status");
        const subscriptionTotal = Object.values(subscriptionStatusMap).reduce((a, b) => a + b, 0);
        const byPlan = subscriptionPackages
          .map((row) => {
            const pkg = packageById.get(row.packageId);
            return {
              code: pkg?.code ?? "UNKNOWN",
              name: pkg?.name ?? "Unknown",
              sortOrder: pkg?.sortOrder ?? 999,
              count: row._count?._all ?? 0,
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);

        const mrr = liveSubscriptions.reduce((sum, sub) => {
          const monthly = toNumber(sub.package?.priceMonthly);
          const yearly = toNumber(sub.package?.priceYearly);
          if (sub.billingCycle === "YEARLY") {
            return sum + (yearly > 0 ? yearly / 12 : monthly);
          }
          return sum + monthly;
        }, 0);

        const subscriptionBuckets = buildBuckets(period, ["newSubscriptions", "revenue"]);
        fillBuckets(
          subscriptionBuckets,
          newSubscriptionRows,
          period,
          "newSubscriptions",
          (r) => r.createdAt,
        );
        fillBuckets(
          subscriptionBuckets,
          paidInvoiceRows,
          period,
          "revenue",
          (r) => r.paidAt,
          (r) => toNumber(r.amount),
        );
        subscriptionBuckets.forEach((bucket) => {
          bucket.revenue = Number(bucket.revenue.toFixed(2));
        });
        const revenueInPeriod = paidInvoiceRows.reduce((sum, r) => sum + toNumber(r.amount), 0);
        const revenuePrev = paidInvoicePrev.reduce((sum, r) => sum + toNumber(r.amount), 0);

        adminLogs.info("Admin module analytics fetched", { period: period.key });

        return reply.status(200).send({
          success: true,
          data: {
            period: {
              key: period.key,
              granularity: period.granularity,
              start: period.start,
              end: period.end,
            },
            brokers: {
              total: brokerTotal,
              active: brokerStatus.ACTIVE || 0,
              inactive: brokerStatus.INACTIVE || 0,
              newInPeriod: brokerRows.length,
              comparison: comparison(brokerRows.length, brokerPrevCount),
              trend: brokerBuckets,
              topByApplications: topBrokerGroups.map((row) => ({
                id: row.brokerOrgId,
                name: brokerNameById.get(row.brokerOrgId) || "Unknown broker",
                applications: row._count?._all ?? 0,
              })),
            },
            lenders: {
              total: lenderTotal,
              active: lenderStatus.ACTIVE || 0,
              inactive: lenderStatus.INACTIVE || 0,
              newInPeriod: lenderRows.length,
              comparison: comparison(lenderRows.length, lenderPrevCount),
              trend: lenderBuckets,
              profileStatus: groupToMap(lenderProfileStatus, "profileStatus"),
              reviewStatus: groupToMap(lenderReviewStatus, "reviewStatus"),
              productsByType: lenderProductsByType
                .map((row) => ({
                  code: row.loanProductCode,
                  count: row._count?._all ?? 0,
                }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 8),
            },
            officers: {
              total: officerTotal,
              coBrokers: subBrokerTotal,
              status: officerStatusMap,
              newInPeriod: officerRows.length,
              comparison: comparison(officerRows.length, officerPrevCount),
              trend: officerBuckets,
              topByApplications: topOfficerGroups.map((row) => ({
                id: row.brokerUserId,
                name: userName(officerById.get(row.brokerUserId)),
                applications: row._count?._all ?? 0,
              })),
            },
            clients: {
              total: clientActive + clientInactive,
              active: clientActive,
              inactive: clientInactive,
              newInPeriod: clientRows.length,
              comparison: comparison(clientRows.length, clientPrevCount),
              trend: clientBuckets,
            },
            contacts: {
              total: leadTotal,
              inPeriod: leadInPeriod,
              converted: leadConverted,
              conversionRate: leadTotal
                ? Number(((leadConverted / leadTotal) * 100).toFixed(1))
                : 0,
              comparison: comparison(leadInPeriod, leadPrev),
              bySource: leadBySource,
              byStatus: leadStatusTotals,
              sources: LEAD_SOURCES.map(({ key, label }) => ({ key, label })),
              trend: leadBuckets,
            },
            subscriptions: {
              total: subscriptionTotal,
              status: subscriptionStatusMap,
              byPlan,
              mrr: Number(mrr.toFixed(2)),
              revenueInPeriod: Number(revenueInPeriod.toFixed(2)),
              revenueComparison: comparison(revenueInPeriod, revenuePrev),
              newInPeriod: newSubscriptionRows.length,
              newComparison: comparison(newSubscriptionRows.length, subscriptionPrevCount),
              invoiceStatus: groupToMap(invoiceStatus, "status"),
              trend: subscriptionBuckets,
            },
          },
        });
      } catch (error) {
        adminLogs.error("Fetching admin module analytics failed", error);
        return reply.status(500).send({
          success: false,
          message: "Server error while retrieving module analytics",
          details:
            process.env.NODE_ENV === "development" ? error.message : undefined,
        });
      }
    },
  );
}

module.exports = adminStatsModulesRoutes;
