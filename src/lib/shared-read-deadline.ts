export async function sharedRead<T>(
  read: (options: {signal: AbortSignal}) => Promise<T>,
  label: string,
  parent: AbortSignal,
  ms = 60_000,
): Promise<T> {
  parent.throwIfAborted();
  const controller = new AbortController();
  const cancel = () => controller.abort(parent.reason);
  parent.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(() => {
    controller.abort(new Error(`${label} timed out. Retry the shared sync.`));
  }, ms);
  try {
    const {signal} = controller;
    const cancelled = new Promise<never>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
    return await Promise.race([read({signal}), cancelled]);
  } finally {
    clearTimeout(timer);
    parent.removeEventListener("abort", cancel);
  }
}
