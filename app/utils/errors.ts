/**
 * The message of a failed promise, from the `error` of `getPromiseState`.
 * `fallback` is for an error without a message.
 */
export function messageOf(
  error: { original?: unknown } | null | undefined,
  fallback?: string,
): string | undefined {
  if (!error) return undefined;

  return (error.original as Error | undefined)?.message ?? fallback;
}
