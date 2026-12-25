/** Listing confirms presence only. Hash verification is separate. */
export function originalAvailability(filename: string, result: {
  data: readonly { name: string }[] | null;
  error: unknown;
}) {
  const checkFailed = !!result.error || !result.data || !filename;
  return {
    checkFailed,
    originalAvailable: !checkFailed && !!result.data?.some(item => item.name === filename),
  };
}
