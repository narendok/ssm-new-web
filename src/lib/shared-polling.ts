/** TEST uses explicit refresh, mutation invalidation and refocus instead of idle downloads. */
export function sharedPollInterval(interval: number, url: string = import.meta.env?.["VITE_SUPABASE_URL"] ?? ""): number | false {
  return /^https:\/\/nbmsfpdwpbfawxnfcdlo\.supabase\.co(?:\/|$)/i.test(url) ? false : interval;
}

/** Share TEST snapshots between mounted views; saves still refresh through query invalidation. */
export function sharedQueryStaleTime(url: string = import.meta.env?.["VITE_SUPABASE_URL"] ?? ""): number {
  return sharedPollInterval(60_000, url) === false ? 60_000 : 0;
}
