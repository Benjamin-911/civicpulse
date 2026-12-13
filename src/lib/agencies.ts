import type { Agency, Category } from "./types";

/**
 * The desks below are real Freetown institutions. The contact addresses and
 * response targets are illustrative placeholders for this prototype, not the
 * agencies' published channels. The UI says so next to the console.
 */
export const AGENCIES: Agency[] = [
  {
    id: "guma",
    name: "Guma Valley Water Company",
    categories: ["water"],
    channel: "email",
    contact: "reports@gumavalley.example",
    slaHours: 24,
    description:
      "Burst pipes, dry taps, leaks and water quality in the Freetown service area.",
  },
  {
    id: "fcc-waste",
    name: "Freetown City Council — Waste & Sanitation",
    categories: ["waste", "health"],
    channel: "portal",
    contact: "waste@fcc.example",
    slaHours: 48,
    description:
      "Garbage collection, illegal dumping, blocked drains and public sanitation.",
  },
  {
    id: "fcc-roads",
    name: "Freetown City Council — Roads & Lighting",
    categories: ["roads"],
    channel: "portal",
    contact: "roads@fcc.example",
    slaHours: 72,
    description:
      "Potholes, broken streetlights, blocked walkways and road hazards.",
  },
  {
    id: "edsa",
    name: "EDSA",
    categories: ["electricity"],
    channel: "phone",
    contact: "+232 00 000 000",
    slaHours: 12,
    description:
      "Outages, fallen lines, transformer faults and unsafe electrical equipment.",
  },
  {
    id: "mohs",
    name: "Ministry of Health & Sanitation",
    categories: ["health"],
    channel: "email",
    contact: "alerts@mohs.example",
    slaHours: 24,
    description:
      "Public health hazards, unsafe water, disease clusters and sanitation emergencies.",
  },
  {
    id: "fcc-general",
    name: "Freetown City Council — General Desk",
    categories: ["other"],
    channel: "portal",
    contact: "hello@fcc.example",
    slaHours: 72,
    description:
      "Reports that do not match a specialist desk yet, triaged by a human.",
  },
];

export function getAgency(id: string | null | undefined): Agency | null {
  if (!id) return null;
  return AGENCIES.find((agency) => agency.id === id) ?? null;
}

export function agenciesForCategory(category: Category): Agency[] {
  const matches = AGENCIES.filter((agency) =>
    agency.categories.includes(category),
  );
  return matches.length > 0 ? matches : AGENCIES.filter((a) => a.id === "fcc-general");
}
