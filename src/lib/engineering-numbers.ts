/** Compare complete, signed tokens. Preserve SI prefix case and standard identifiers. */
export function engineeringNumbers(text: string) {
  const tokens = text.match(/(?:[+−±-]\s*)?\d+(?:[.:]\d+)*(?:\s*(?:[µμnumkMG]?(?:V|A|Hz|W|F|Ω|s)\b|minutes?\b|seconds?\b|°C\b|%))?/gu) ?? [];
  return tokens.map(token => token.replace(/\s/g, "").replace("−","-").replace("μ","µ"));
}

export function assertLockedTargets(value: string, narrative: string) {
  const actual = new Set(engineeringNumbers(narrative));
  for (const target of engineeringNumbers(value)) {
    if (/[a-zA-ZΩµ%:]/.test(target) && !actual.has(target)) {
      throw Error("The proposal omits a locked target.");
    }
  }
}
