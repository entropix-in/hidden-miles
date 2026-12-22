import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { countries, countryByIso, DEFAULT_COUNTRY, type Country } from "@/lib/countries";

export type PhoneParts = { country: Country; national: string };

export type PhoneValidationOptions = {
  /** Reject an empty value when true. */
  required?: boolean;
  /** What the field is called in messages. */
  noun?: string;
  /** Country used when the value has no leading "+". */
  defaultCountry?: string;
};

/** Splits a stored phone value into the selected country and national digits. */
export function splitPhone(value: string, fallbackIso = DEFAULT_COUNTRY): PhoneParts {
  const trimmed = value.trim();
  if (!trimmed) return { country: countryByIso(fallbackIso), national: "" };

  if (trimmed.startsWith("+")) {
    const parsed = parsePhoneNumberFromString(trimmed);
    if (parsed?.country) {
      return { country: countryByIso(parsed.country), national: parsed.nationalNumber };
    }
    // Partial input while typing: match the longest known calling code prefix.
    const allDigits = trimmed.replace(/\D/g, "");
    const fallback = countryByIso(fallbackIso);
    for (const length of [3, 2, 1]) {
      const dialCode = allDigits.slice(0, length);
      const matches = countries.filter((country) => country.dialCode === dialCode);
      if (matches.length) {
        const match = matches.find((country) => country.iso === fallback.iso) ?? matches[0];
        return { country: match, national: allDigits.slice(length) };
      }
    }
    return { country: fallback, national: allDigits };
  }

  const parsed = parsePhoneNumberFromString(trimmed, fallbackIso as CountryCode);
  if (parsed) {
    return {
      country: countryByIso(parsed.country ?? fallbackIso),
      national: parsed.nationalNumber,
    };
  }
  return { country: countryByIso(fallbackIso), national: trimmed.replace(/\D/g, "") };
}

/** Builds the stored value from a country and its national digits. Empty stays empty. */
export function joinPhone(country: Country, national: string) {
  const digits = national.replace(/\D/g, "");
  if (!digits) return "";
  const parsed = parsePhoneNumberFromString(`+${country.dialCode}${digits}`);
  if (parsed?.isValid()) return parsed.formatInternational();
  return `+${country.dialCode} ${digits}`;
}

/**
 * Validates a phone number against the selected country's rules. Returns an
 * error message or "" when valid. Phone is optional unless `required` is set.
 */
export function phoneProblem(phone: string, options: PhoneValidationOptions = {}) {
  const value = phone.trim();
  const noun = options.noun ?? "phone number";
  if (!value) return options.required ? `Enter your ${noun}.` : "";
  if (!/^\+?[\d\s()-]+$/.test(value)) {
    return `Enter a valid ${noun} using digits only.`;
  }
  const defaultCountry = (options.defaultCountry ?? DEFAULT_COUNTRY) as CountryCode;
  const parsed = parsePhoneNumberFromString(value, defaultCountry);
  if (!parsed) return `Enter a valid ${noun} with its country code.`;
  if (!parsed.isValid()) return `Enter a valid ${noun} for the selected country.`;
  return "";
}
