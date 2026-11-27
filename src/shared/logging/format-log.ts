/** Formats a log line as `event key=value`, quoting values when needed. */
export function formatLog(
  event: string,
  fields: Record<string, string | number> = {},
): string {
  const pairs = Object.entries(fields).map(([key, value]) => {
    const text = String(value);
    return `${key}=${text === '' || /[\s="]/.test(text) ? JSON.stringify(text) : text}`;
  });
  return [event, ...pairs].join(' ');
}
