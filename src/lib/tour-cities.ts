export type TourCity = {
  name: string;
};

export const defaultTourCities: TourCity[] = [
  { name: "Mumbai" },
  { name: "Delhi" },
  { name: "Bengaluru" },
  { name: "Pune" },
];

/**
 * Legacy rows have no saved city list, so they fall back to the standard set.
 * Tours saved from the admin panel always carry at least one city.
 */
export function resolveTourCities(
  cities?: Array<Partial<TourCity>> | null,
): TourCity[] {
  if (!cities?.length) return defaultTourCities;
  return cities
    .map((city) => ({ name: typeof city.name === "string" ? city.name.trim() : "" }))
    .filter((city) => city.name);
}

/**
 * Parses the JSON payload posted by the admin departure-cities editor.
 * Invalid rows are dropped and names are de-duplicated.
 */
export function parseTourCities(raw: string): TourCity[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const cities: TourCity[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as { name?: unknown };
      const name =
        typeof candidate.name === "string"
          ? candidate.name.trim().slice(0, 120)
          : "";

      if (!name) continue;
      if (
        cities.some(
          (city) => city.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        continue;
      }

      cities.push({ name });

      if (cities.length === 12) break;
    }

    return cities;
  } catch {
    return [];
  }
}
