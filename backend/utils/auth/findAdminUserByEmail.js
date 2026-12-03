const ADMIN_DASHBOARD_ROLES = ["PLATFORM_ADMIN"];

/**
 * Find an active platform-admin user by email (case-insensitive).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} email
 */
async function findAdminUserByEmail(prisma, email) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.userAccount.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
      isDeleted: { not: true },
    },
    include: {
      organization: true,
      roles: {
        include: { role: true },
      },
    },
  });

  if (!user) return null;

  if (user.status !== "ACTIVE") return null;

  if (
    !user.organization ||
    user.organization.type !== "PLATFORM" ||
    user.organization.status !== "ACTIVE"
  ) {
    return null;
  }

  const roles = user.roles.map((r) => r.role.name);
  const hasAccess = roles.some((role) => ADMIN_DASHBOARD_ROLES.includes(role));

  if (!hasAccess) return null;

  return user;
}

module.exports = {
  findAdminUserByEmail,
  ADMIN_DASHBOARD_ROLES,
};
