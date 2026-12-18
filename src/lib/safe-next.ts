/** Only paths on this site may be used as the page to open after signing in. */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])[\w\-./]*$/.test(value)) return "/home";
  return value;
}
