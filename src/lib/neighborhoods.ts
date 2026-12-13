export interface Neighborhood {
  name: string;
  lat: number;
  lng: number;
  note?: string;
}

/**
 * Approximate centroids, used only to give a report a coarse location and to
 * break dedupe ties. They are not survey-grade boundaries.
 */
export const NEIGHBORHOODS: Neighborhood[] = [
  { name: "Central", lat: 8.484, lng: -13.234 },
  { name: "Lumley", lat: 8.465, lng: -13.283 },
  { name: "Aberdeen", lat: 8.49, lng: -13.29 },
  { name: "Kroo Bay", lat: 8.487, lng: -13.242 },
  { name: "Kissy", lat: 8.475, lng: -13.2 },
  { name: "Wellington", lat: 8.45, lng: -13.17 },
  { name: "Calaba Town", lat: 8.43, lng: -13.15 },
  { name: "Goderich", lat: 8.43, lng: -13.29 },
  { name: "Congo Town", lat: 8.47, lng: -13.27 },
  { name: "Hill Station", lat: 8.46, lng: -13.25 },
  { name: "New England", lat: 8.45, lng: -13.22 },
  { name: "Allen Town", lat: 8.42, lng: -13.13 },
  { name: "Other", lat: 8.48, lng: -13.23, note: "Not sure, or outside the list" },
];

export const NEIGHBORHOOD_NAMES = NEIGHBORHOODS.map((n) => n.name);

export function neighborhoodCentroid(name: string): Neighborhood | null {
  return NEIGHBORHOODS.find((n) => n.name === name) ?? null;
}
