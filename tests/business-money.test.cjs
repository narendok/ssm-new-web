const test = require("node:test");
const assert = require("node:assert/strict");

test("formats numeric and numeric-string business amounts", async () => {
  const { formatBusinessMoney } = await import("../src/lib/business-money.ts");
  assert.equal(formatBusinessMoney(12500), "12,500");
  assert.equal(formatBusinessMoney("12500"), "12,500");
  assert.equal(formatBusinessMoney("12500.5"), "12,500.5");
  assert.equal(formatBusinessMoney(0), "0");
});

test("uses an unavailable marker for missing or invalid amounts", async () => {
  const { formatBusinessMoney } = await import("../src/lib/business-money.ts");
  assert.equal(formatBusinessMoney(undefined), "—");
  assert.equal(formatBusinessMoney(""), "—");
  assert.equal(formatBusinessMoney("not-money"), "—");
  assert.equal(formatBusinessMoney(Number.POSITIVE_INFINITY), "—");
});

test("writes settled amounts in Indian place-value words without dropping paise", async () => {
  const { amountInIndianWords } = await import("../src/lib/business-money.ts");
  assert.equal(amountInIndianWords(123456.78, "INR"), "one lakh twenty-three thousand four hundred fifty-six Rupees and seventy-eight Paise only");
  assert.equal(amountInIndianWords(1, "INR"), "one Rupee only");
  assert.equal(amountInIndianWords(0, "USD"), "zero US Dollars only");
  assert.throws(() => amountInIndianWords(Number.POSITIVE_INFINITY, "INR"), /INVALID_AMOUNT/);
});
