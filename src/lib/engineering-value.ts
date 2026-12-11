// Base-unit shifts for explicitly supported SI quantities. Letter case is significant.
const units: Readonly<Record<string, readonly [string, number]>> = {
  mV: ["V", -3], V: ["V", 0], kV: ["V", 3],
  "μA": ["A", -6], uA: ["A", -6], mA: ["A", -3], A: ["A", 0],
  "μs": ["s", -6], us: ["s", -6], ms: ["s", -3], s: ["s", 0],
  Hz: ["Hz", 0], kHz: ["Hz", 3], MHz: ["Hz", 6], GHz: ["Hz", 9],
  bps: ["bit/s", 0], kbps: ["bit/s", 3], Mbps: ["bit/s", 6], Gbps: ["bit/s", 9],
  "bit/s": ["bit/s", 0], "kbit/s": ["bit/s", 3], "Mbit/s": ["bit/s", 6], "Gbit/s": ["bit/s", 9],
  Ω: ["Ω", 0], kΩ: ["Ω", 3], MΩ: ["Ω", 6],
};

export function engineeringValueKey(input: string) {
  const text = input.trim();
  const match = /^(-?)(\d{1,24})(?:\.(\d{1,24}))?\s*([\p{L}µ]+(?:\/[\p{L}µ]+)?)$/u.exec(text);
  const symbol = match?.[4]?.replaceAll("µ", "μ") ?? "";
  const unit = Object.hasOwn(units, symbol) ? units[symbol] : undefined;
  if (match && unit) {
    const fraction = match[3] ?? "";
    const digits = `${match[2]}${fraction}`.replace(/^0+/, "");
    const significant = digits.replace(/0+$/, "");
    const exponent = unit[1] - fraction.length + digits.length - significant.length;
    return `${unit[0]}:${significant ? `${match[1]}${significant}e${exponent}` : "0"}`;
  }

  // Keep unknown quantities, qualifiers and range notation literal.
  return `text:${/^[+-]?(?:\d|\.\d)/.test(text) ? text : text.toLowerCase()}`;
}
