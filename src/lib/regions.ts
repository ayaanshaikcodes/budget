/** Regions a user can pick as their "main" one. Sets default currency, time zone and number format. */
export type Region = { code: string; name: string; flag: string; currency: string; timezone: string; locale: string };

export const REGIONS: Region[] = [
  { code: "HK", name: "Hong Kong", flag: "🇭🇰", currency: "HKD", timezone: "Asia/Hong_Kong", locale: "en-HK" },
  { code: "SG", name: "Singapore", flag: "🇸🇬", currency: "SGD", timezone: "Asia/Singapore", locale: "en-SG" },
  { code: "MY", name: "Malaysia", flag: "🇲🇾", currency: "MYR", timezone: "Asia/Kuala_Lumpur", locale: "en-MY" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩", currency: "IDR", timezone: "Asia/Jakarta", locale: "id-ID" },
  { code: "PH", name: "Philippines", flag: "🇵🇭", currency: "PHP", timezone: "Asia/Manila", locale: "en-PH" },
  { code: "TH", name: "Thailand", flag: "🇹🇭", currency: "THB", timezone: "Asia/Bangkok", locale: "en-TH" },
  { code: "IN", name: "India", flag: "🇮🇳", currency: "INR", timezone: "Asia/Kolkata", locale: "en-IN" },
  { code: "CN", name: "Mainland China", flag: "🇨🇳", currency: "CNY", timezone: "Asia/Shanghai", locale: "zh-CN" },
  { code: "TW", name: "Taiwan", flag: "🇹🇼", currency: "TWD", timezone: "Asia/Taipei", locale: "zh-TW" },
  { code: "JP", name: "Japan", flag: "🇯🇵", currency: "JPY", timezone: "Asia/Tokyo", locale: "ja-JP" },
  { code: "KR", name: "South Korea", flag: "🇰🇷", currency: "KRW", timezone: "Asia/Seoul", locale: "ko-KR" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪", currency: "AED", timezone: "Asia/Dubai", locale: "en-AE" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦", currency: "SAR", timezone: "Asia/Riyadh", locale: "en-SA" },
  { code: "PK", name: "Pakistan", flag: "🇵🇰", currency: "PKR", timezone: "Asia/Karachi", locale: "en-PK" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", currency: "GBP", timezone: "Europe/London", locale: "en-GB" },
  { code: "EU", name: "Eurozone", flag: "🇪🇺", currency: "EUR", timezone: "Europe/Berlin", locale: "en-IE" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭", currency: "CHF", timezone: "Europe/Zurich", locale: "de-CH" },
  { code: "US", name: "United States", flag: "🇺🇸", currency: "USD", timezone: "America/New_York", locale: "en-US" },
  { code: "CA", name: "Canada", flag: "🇨🇦", currency: "CAD", timezone: "America/Toronto", locale: "en-CA" },
  { code: "AU", name: "Australia", flag: "🇦🇺", currency: "AUD", timezone: "Australia/Sydney", locale: "en-AU" },
  { code: "NZ", name: "New Zealand", flag: "🇳🇿", currency: "NZD", timezone: "Pacific/Auckland", locale: "en-NZ" },
];

export const CURRENCIES = [...new Set(["HKD", "USD", "EUR", "GBP", "SGD", "CNY", "JPY", "INR", "AUD", "CAD", "CHF", "NZD", "MYR", "IDR", "PHP", "THB", "TWD", "KRW", "AED", "SAR", "PKR", "BDT", "LKR", "VND", "ZAR", "BRL", "MXN", "TRY", "SEK", "NOK", "DKK", "PLN", "NGN", "KES", "EGP"])];

export function regionByCode(code: string | null | undefined) {
  return REGIONS.find((r) => r.code === code);
}

/** Best guess from the browser's time zone, falling back to Hong Kong. */
export function guessRegion(): Region {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const hit = REGIONS.find((r) => r.timezone === tz);
    if (hit) return hit;
    if (tz.startsWith("Europe/")) return regionByCode("EU")!;
    if (tz.startsWith("America/")) return regionByCode("US")!;
    if (tz.startsWith("Australia/")) return regionByCode("AU")!;
  } catch {}
  return REGIONS[0];
}

export function timeZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
  } catch {
    return [...new Set(REGIONS.map((r) => r.timezone))];
  }
}
