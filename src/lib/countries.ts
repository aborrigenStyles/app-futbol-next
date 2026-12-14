/**
 * Nacionalidades para la carta del jugador (código ISO 3166-1 alfa-2 en minúsculas).
 * Primero las más habituales en la liga; el resto en orden alfabético.
 */
const COMMON = ["es", "co", "ve", "ar", "ec", "pe", "bo", "uy", "py", "cl", "mx", "do", "cu", "br", "ma", "ro", "it", "fr", "pt", "gb"];

const OTHERS = [
  "de", "dz", "us", "ca", "cr", "pa", "hn", "sv", "gt", "ni", "pr", "nl", "be", "ch", "at", "ie", "pl", "ua", "ru",
  "bg", "rs", "hr", "al", "gr", "tr", "se", "no", "dk", "fi", "sn", "ng", "gh", "cm", "ci", "ml", "gn", "gq", "eg",
  "tn", "mr", "cn", "jp", "kr", "in", "pk", "bd", "ph", "au", "nz", "ge", "am", "md", "lt", "lv", "ee", "cz", "sk", "hu",
];

let displayNames: Intl.DisplayNames | null = null;

export function countryName(code?: string | null) {
  if (!code) return "";
  try {
    displayNames ??= new Intl.DisplayNames(["es"], { type: "region" });
    return displayNames.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export const COUNTRIES = [
  ...COMMON.map((code) => ({ code, name: countryName(code) })),
  ...OTHERS.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, "es")),
];

/** Bandera como imagen (los emojis de bandera no se ven en Windows). */
export function flagUrl(code: string, width: 40 | 80 | 160 = 80) {
  return `https://flagcdn.com/w${width}/${code.toLowerCase()}.png`;
}
