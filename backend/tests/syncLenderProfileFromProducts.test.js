const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resolveLenderProfileStatus,
} = require("../utils/lender/syncLenderProfileFromProducts");

test("configured program fields mark a draft profile complete", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: ["FIX_AND_FLIP_LOAN_1_TO_4_UNITS"],
      minFunding: 100000,
      maxFunding: 5000000,
      statesSupported: "CA, TX",
      existingStatus: "DRAFT",
    }),
    "COMPLETED",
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

test("filled criteria mark an incomplete profile complete", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: ["BRIDGE_LOAN_1_TO_4_UNITS"],
      minFunding: 100000,
      maxFunding: 5000000,
      statesSupported: "AL, AZ, CA",
      existingStatus: "INCOMPLETE",
    }),
    "COMPLETED",
  );
});

test("program without states stays incomplete", () => {
  assert.equal(
    resolveLenderProfileStatus({
      loanTypes: ["BRIDGE_LOAN_1_TO_4_UNITS"],
      minFunding: 100000,
      maxFunding: 5000000,
      statesSupported: "",
      existingStatus: "INCOMPLETE",
    }),
    "INCOMPLETE",
  );
});
