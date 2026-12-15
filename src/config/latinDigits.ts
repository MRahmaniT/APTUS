// Normalize displayed numbers without changing stored CMS values or URLs.
export function latinDigits(value: string): string {
  return value.replace(/[\u06f0-\u06f9\u0660-\u0669]/g, digit =>
    String(digit.charCodeAt(0) - (digit.charCodeAt(0) >= 0x6f0 ? 0x6f0 : 0x660))
  ).replace(/\u066b/g, ".").replace(/\u066c/g, ",");
}
