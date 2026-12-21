/**
 * The register's label for a street, in plain words. "Max-Brauer-Allee (OT 0202, OT 0203), Hamburg (22765, 22769)"
 * → "22765, 22769 Hamburg": postcodes tell two streets of the same name apart, Ortsteil numbers tell nobody anything.
 */
export function streetHint(label: string | null): string | null {
  if (!label) return null
  const codes = label.match(/\((\d{5}(?:,\s*\d{5})*)\)/)?.[1]
  return codes ? `${codes} Hamburg` : label.replace(/\s*\(OT[^)]*\)/, "")
}
