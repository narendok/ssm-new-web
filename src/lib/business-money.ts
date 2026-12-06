/** Format numeric JSON values from the shared business workspace. */
export function formatBusinessMoney(value: unknown): string {
  const amount = typeof value === "number"
    ? value
    : typeof value === "string" && value.trim() !== ""
      ? Number(value)
      : Number.NaN;

  return Number.isFinite(amount)
    ? amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "—";
}

const smallNumberWords = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const tensWords = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function underThousandWords(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  if (hundreds) parts.push(`${smallNumberWords[hundreds]} hundred`);
  if (remainder < 20 && remainder > 0) parts.push(smallNumberWords[remainder]!);
  else if (remainder >= 20) {
    const tens = tensWords[Math.floor(remainder / 10)]!;
    const ones = remainder % 10;
    parts.push(ones ? `${tens}-${smallNumberWords[ones]}` : tens);
  }
  return parts.join(" ");
}

function indianIntegerWords(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("AMOUNT_OUT_OF_RANGE");
  if (value === 0) return "zero";
  const scales: Array<[number, string]> = [
    [1_000_000_000_000_000, "padma"],
    [10_000_000_000_000, "neel"],
    [100_000_000_000, "kharab"],
    [1_000_000_000, "arab"],
    [10_000_000, "crore"],
    [100_000, "lakh"],
    [1_000, "thousand"],
  ];
  let remainder = value;
  const parts: string[] = [];
  for (const [scale, label] of scales) {
    const group = Math.floor(remainder / scale);
    if (group) {
      parts.push(`${underThousandWords(group)} ${label}`);
      remainder %= scale;
    }
  }
  if (remainder) parts.push(underThousandWords(remainder));
  return parts.join(" ");
}

/** Indian place-value words for a non-negative settled currency amount. */
export function amountInIndianWords(amount: number, currency: string): string {
  if (!Number.isFinite(amount) || amount < 0 || !currency.trim()) throw new Error("INVALID_AMOUNT");
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents)) throw new Error("AMOUNT_OUT_OF_RANGE");
  const whole = Math.floor(cents / 100);
  const paise = cents % 100;
  const code = currency.trim().toUpperCase();
  const [majorSingular, majorPlural, minorSingular, minorPlural] = code === "INR"
    ? ["Rupee", "Rupees", "Paise", "Paise"]
    : code === "USD"
      ? ["US Dollar", "US Dollars", "Cent", "Cents"]
      : code === "EUR"
        ? ["Euro", "Euros", "Cent", "Cents"]
        : code === "GBP"
          ? ["Pound Sterling", "Pounds Sterling", "Penny", "Pence"]
          : [code, code, "Minor unit", "Minor units"];
  const major = `${indianIntegerWords(whole)} ${whole === 1 ? majorSingular : majorPlural}`;
  const minor = paise ? ` and ${indianIntegerWords(paise)} ${paise === 1 ? minorSingular : minorPlural}` : "";
  return `${major}${minor} only`;
}
