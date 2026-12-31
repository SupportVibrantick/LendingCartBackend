const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resolveLenderProfileStatus,
} = require("../utils/lender/syncLenderProfileFromProducts");

test("configured program fields move a draft profile to incomplete until submit", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: ["FIX_AND_FLIP_LOAN_1_TO_4_UNITS"],
      minFunding: 100000,
      maxFunding: 5000000,
      statesSupported: "CA, TX",
      existingStatus: "DRAFT",
    }),
    "INCOMPLETE",
  );
});

test("empty draft profile stays draft", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: [],
      minFunding: null,
      maxFunding: null,
      statesSupported: null,
      existingStatus: "DRAFT",
    }),
    "DRAFT",
  );
});

test("completed profile stays completed when criteria remain filled", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: ["FIX_AND_FLIP_LOAN_1_TO_4_UNITS"],
      minFunding: 100000,
      maxFunding: 5000000,
      statesSupported: "CA",
      existingStatus: "COMPLETED",
    }),
    "COMPLETED",
  );
});

test("submit on last step marks a complete criteria profile completed", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: ["FIX_AND_FLIP_LOAN_1_TO_4_UNITS"],
      minFunding: 100000,
      maxFunding: 5000000,
      statesSupported: "CA",
      existingStatus: "INCOMPLETE",
      markProfileComplete: true,
    }),
    "COMPLETED",
  );
});
