import { z } from "zod";
import { CATEGORIES, type ReportInput } from "./types";

const contactPattern =
  /^[^@\s]+@[^@\s]+\.[^@\s]+$|^[+()\d][+()\d\s-]{6,}$/;

export const reportInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(20, "Please add at least 20 characters so the agents have enough to work with.")
    .max(2000, "Please keep the report under 2,000 characters."),
  neighborhood: z
    .string()
    .trim()
    .min(1, "Choose the area where this happened.")
    .max(60),
  category: z.enum(CATEGORIES).optional(),
  contact: z
    .string()
    .trim()
    .max(120, "Keep the contact under 120 characters.")
    .optional()
    .default("")
    .refine(
      (value) => value === "" || contactPattern.test(value),
      "Enter a phone number or email, or leave this blank.",
    ),
});

export type ValidatedReportInput = z.infer<typeof reportInputSchema>;

export function parseReportInput(value: unknown):
  | { ok: true; data: ValidatedReportInput }
  | { ok: false; error: string } {
  const parsed = reportInputSchema.safeParse(value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first?.message ?? "Invalid report." };
  }
  return { ok: true, data: parsed.data };
}

export function toReportInput(data: ValidatedReportInput): ReportInput {
  return {
    text: data.text,
    neighborhood: data.neighborhood,
    category: data.category,
    contact: data.contact || undefined,
  };
}
