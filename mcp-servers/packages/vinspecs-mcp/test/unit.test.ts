import test from "node:test";
import assert from "node:assert/strict";
import { validateVinCheckDigit } from "../src/vin.js";

test("validateVinCheckDigit passes canonical valid US VIN", () => {
  const res = validateVinCheckDigit("11111111111111111");
  assert.equal(res.valid, true);
  assert.equal(res.expectedCheckDigit, "1");
  assert.equal(res.wmi, "111");
});

test("validateVinCheckDigit rejects invalid letters and check digit mismatch", () => {
  assert.equal(validateVinCheckDigit("1HGCM82633A00435I").valid, false);
  const bad = validateVinCheckDigit("11111111211111111");
  assert.equal(bad.valid, false);
  assert.equal(bad.expectedCheckDigit, "1");
  assert.equal(bad.actualCheckDigit, "2");
});
