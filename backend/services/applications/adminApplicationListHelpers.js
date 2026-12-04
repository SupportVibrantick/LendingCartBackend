const { loanApplicationListInclude } = require("./loanApplicationSearch");

const VALID_APPLICATION_STATUSES = new Set([
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "AUTO_APPROVED",
  "AUTO_DECLINED",
  "LENDER_SELECTED",
  "LENDER_APPROVED",
  "LENDER_DECLINED",
  "FUNDED",
  "WITHDRAWN",
  "CLIENT_PENDING",
  "SUSPENDED",
]);

/** Map UI filter aliases to Prisma LoanApplicationStatus values. */
function resolveStatusFilter(rawStatus) {
  const status = String(rawStatus || "").trim().toUpperCase();
  if (!status) return null;

  if (status === "APPROVED") {
    return { in: ["LENDER_APPROVED", "AUTO_APPROVED", "FUNDED"] };
  }
  if (status === "DECLINED" || status === "REJECTED") {
    return { in: ["LENDER_DECLINED", "AUTO_DECLINED"] };
  }
  if (VALID_APPLICATION_STATUSES.has(status)) {
    return status;
  }
  return null;
}

function bucketStatusCounts(statusGroups = []) {
  const statusCounts = {};
  let countsTotal = 0;

  for (const group of statusGroups) {
    const key = group.status;
    const count = group._count._all;
    statusCounts[key] = (statusCounts[key] || 0) + count;
    countsTotal += count;
  }

  // UI chips use simplified Approved / Rejected labels.
  statusCounts.APPROVED =
    (statusCounts.LENDER_APPROVED || 0) +
    (statusCounts.AUTO_APPROVED || 0) +
    (statusCounts.FUNDED || 0);
  statusCounts.DECLINED =
    (statusCounts.LENDER_DECLINED || 0) + (statusCounts.AUTO_DECLINED || 0);

  return {
    statusCounts,
    countsTotal,
    inReviewCount:
      (statusCounts.IN_REVIEW || 0) + (statusCounts.SUBMITTED || 0),
    approvedCount: statusCounts.APPROVED,
  };
}

/** List include + the lenders each application was sent to. */
const applicationListIncludeWithLenders = {
  ...loanApplicationListInclude,
  applicationLenders: {
    include: {
      lender: { select: { id: true, name: true } },
      lenderProduct: { select: { loanProductCode: true } },
    },
  },
};

function formatApplicationLenders(app) {
  return (app.applicationLenders || []).map((al) => ({
    lenderOrgId: al.lenderOrgId,
    lenderName: al.lender?.name,
    lenderProduct: al.lenderProduct?.loanProductCode,
    lenderStatus: al.status,
    sentAt: al.sentAt,
  }));
}

/**
 * Shared pagination/summary query used by the admin "assigned applications"
 * endpoints (loan officer, co-broker, client).
 * `baseWhere` = ownership + search; the status filter is layered on top.
 */
async function queryAdminApplicationList(prisma, {
  baseWhere,
  rawStatus,
  skip,
  take,
  page,
  limit,
  format,
}) {
  const statusFilter = resolveStatusFilter(rawStatus);
  if (String(rawStatus || "").trim() && !statusFilter) {
    const err = new Error("Invalid status filter");
    err.statusCode = 400;
    throw err;
  }

  const where = statusFilter ? { ...baseWhere, status: statusFilter } : baseWhere;

  const [applications, total, amountAgg, statusGroups] =
    await prisma.$transaction([
      prisma.loanApplication.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: applicationListIncludeWithLenders,
      }),
      prisma.loanApplication.count({ where }),
      prisma.loanApplication.aggregate({
        where,
        _sum: { amountRequested: true },
      }),
      prisma.loanApplication.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { _all: true },
      }),
    ]);

  const buckets = bucketStatusCounts(statusGroups);

  return {
    data: applications.map(format),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
    summary: {
      totalAmount:
        amountAgg._sum.amountRequested != null
          ? Number(amountAgg._sum.amountRequested)
          : 0,
      statusCounts: buckets.statusCounts,
      countsTotal: buckets.countsTotal,
      inReviewCount: buckets.inReviewCount,
      approvedCount: buckets.approvedCount,
    },
  };
}

module.exports = {
  VALID_APPLICATION_STATUSES,
  resolveStatusFilter,
  bucketStatusCounts,
  applicationListIncludeWithLenders,
  formatApplicationLenders,
  queryAdminApplicationList,
};
