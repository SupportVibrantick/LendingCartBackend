function toPositiveNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function splitStates(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  return String(value)
    .split(/[,;]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function resolveLenderProfileStatus({
  loanTypes,
  minFunding,
  maxFunding,
  statesSupported,
  existingStatus = "DRAFT",
  markProfileComplete = false,
} = {}) {
  const types = Array.isArray(loanTypes) ? loanTypes.filter(Boolean) : [];
  const min = toPositiveNumber(minFunding);
  const max = toPositiveNumber(maxFunding);
  const states = splitStates(statesSupported);
  const meetsCriteria =
    types.length > 0 && Boolean(min) && Boolean(max) && states.length > 0;

  if (!meetsCriteria) {
    const started =
      types.length > 0 || Boolean(min) || Boolean(max) || states.length > 0;
    if (!started && existingStatus === "DRAFT") {
      return "DRAFT";
    }
    return "INCOMPLETE";
  }

  if (markProfileComplete || existingStatus === "COMPLETED") {
    return "COMPLETED";
  }

  return "INCOMPLETE";
}

function sameLoanTypes(left, right) {
  const a = unique(Array.isArray(left) ? left : []).sort();
  const b = unique(Array.isArray(right) ? right : []).sort();
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function sameNumber(left, right) {
  const a = toPositiveNumber(left);
  const b = toPositiveNumber(right);
  return a === b;
}

function sameStates(left, right) {
  return unique(splitStates(left)).sort().join(",") === unique(splitStates(right)).sort().join(",");
}

async function syncLenderProfileFromProducts(
  prisma,
  lenderOrgId,
  { markProfileComplete = false } = {},
) {
  if (!prisma || !lenderOrgId) {
    return null;
  }

  const [profile, products] = await Promise.all([
    prisma.lenderProfile.findUnique({
      where: { lenderOrgId },
    }),
    prisma.lenderProduct.findMany({
      where: {
        lenderOrgId,
        isActive: true,
      },
      select: {
        loanProductCode: true,
        minLoanAmount: true,
        maxLoanAmount: true,
        statesSupported: true,
      },
    }),
  ]);

  const productTypes = unique(products.map((product) => product.loanProductCode));
  const existingTypes = Array.isArray(profile?.loanTypes) ? profile.loanTypes : [];
  const loanTypes = unique([...existingTypes, ...productTypes]);

  const productMins = products
    .map((product) => toPositiveNumber(product.minLoanAmount))
    .filter(Boolean);
  const productMaxs = products
    .map((product) => toPositiveNumber(product.maxLoanAmount))
    .filter(Boolean);
  const productStates = unique(
    products.flatMap((product) => splitStates(product.statesSupported)),
  );

  const minFunding =
    toPositiveNumber(profile?.minFunding) ||
    (productMins.length ? Math.min(...productMins) : null);
  const maxFunding =
    toPositiveNumber(profile?.maxFunding) ||
    (productMaxs.length ? Math.max(...productMaxs) : null);
  const existingStates = splitStates(profile?.statesSupported);
  const states = existingStates.length ? existingStates : productStates;
  const statesSupported = states.length ? states.join(", ") : null;

  const profileStatus = resolveLenderProfileStatus({
    loanTypes,
    minFunding,
    maxFunding,
    statesSupported,
    existingStatus: profile?.profileStatus || "DRAFT",
    markProfileComplete,
  });
  const isVisible = profileStatus === "COMPLETED";

  const unchanged =
    profile &&
    sameLoanTypes(profile.loanTypes, loanTypes) &&
    sameNumber(profile.minFunding, minFunding) &&
    sameNumber(profile.maxFunding, maxFunding) &&
    sameStates(profile.statesSupported, statesSupported) &&
    profile.profileStatus === profileStatus &&
    profile.isVisible === isVisible;

  if (unchanged) {
    return profile;
  }

  const data = {
    loanTypes,
    minFunding,
    maxFunding,
    statesSupported,
    profileStatus,
    isVisible,
  };

  if (!profile) {
    return prisma.lenderProfile.create({
      data: {
        lenderOrgId,
        ...data,
      },
    });
  }

  return prisma.lenderProfile.update({
    where: { lenderOrgId },
    data,
  });
}

async function syncLenderProfilesFromProducts(prisma, lenderOrgIds = []) {
  const ids = unique(lenderOrgIds);
  const synced = new Map();

  await Promise.all(
    ids.map(async (lenderOrgId) => {
      const profile = await syncLenderProfileFromProducts(prisma, lenderOrgId);
      if (profile) {
        synced.set(lenderOrgId, profile);
      }
    }),
  );

  return synced;
}

module.exports = {
  resolveLenderProfileStatus,
  splitStates,
  syncLenderProfileFromProducts,
  syncLenderProfilesFromProducts,
  toPositiveNumber,
};
