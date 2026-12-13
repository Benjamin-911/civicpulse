import { countReports, deleteAllReports, addEvent, updateReport, storageMode } from "./db";
import { runPipeline } from "./pipeline";
import type { Category } from "./types";

interface SeedCase {
  text: string;
  neighborhood: string;
  category: Category;
  contact?: string;
  /** Hours before "now" that the case arrived. */
  hoursAgo: number;
  after?: {
    status: "in_progress" | "resolved";
    event: string;
    noteFromAgency?: string;
  };
}

const CASES: SeedCase[] = [
  {
    text: "The main pipe on Bathurst Street has been leaking since Sunday. Water is running down the road and the tap in our compound is dry.",
    neighborhood: "Central",
    category: "water",
    contact: "+232 76 000 000",
    hoursAgo: 92,
    after: {
      status: "resolved",
      event: "Repaired by the water crew. The pipe was replaced and the tap is running again.",
      noteFromAgency: "Guma crew closed the job after replacing a corroded section.",
    },
  },
  {
    text: "A burst pipe is flooding the junction near the Lumley market. Water has been running since morning and cars cannot pass. Please fix it.",
    neighborhood: "Lumley",
    category: "water",
    hoursAgo: 70,
    after: {
      status: "in_progress",
      event: "A crew has been assigned and is on the way to the junction.",
      noteFromAgency: "Valve isolated; repair crew dispatched from the Lumley depot.",
    },
  },
  {
    text: "A burst pipe is flooding the junction near the Lumley market. Water has been running since morning and cars cannot pass. I already reported this yesterday.",
    neighborhood: "Lumley",
    category: "water",
    hoursAgo: 58,
  },
  {
    text: "Garbage has not been collected in Kissy for more than a week. The bins near the mosque are overflowing and the smell is very bad.",
    neighborhood: "Kissy",
    category: "waste",
    hoursAgo: 51,
  },
  {
    text: "The streetlight at the corner of Wilkinson Road has been out for four nights. It is dark and unsafe for people walking home.",
    neighborhood: "Congo Town",
    category: "roads",
    hoursAgo: 44,
  },
  {
    text: "A transformer near the Wellington market is sparking and making a loud noise. Children are playing close to it.",
    neighborhood: "Wellington",
    category: "electricity",
    hoursAgo: 30,
  },
  {
    text: "There is no water in our compound at Hill Station for five days. We are buying water from a tanker and it is expensive.",
    neighborhood: "Hill Station",
    category: "water",
    hoursAgo: 22,
    after: {
      status: "in_progress",
      event: "The water company has scheduled a tanker while the line is checked.",
    },
  },
  {
    text: "People are dumping rubbish into the drain at Kroo Bay. The drain is blocked and when it rains the water comes into our house.",
    neighborhood: "Kroo Bay",
    category: "waste",
    hoursAgo: 16,
  },
  {
    text: "Suspected cholera cases at the Calaba Town clinic. The toilet is overflowing into the water point and patients are getting sick.",
    neighborhood: "Calaba Town",
    category: "health",
    hoursAgo: 9,
  },
  {
    text: "Water problem.",
    neighborhood: "Other",
    category: "water",
    hoursAgo: 4,
  },
  {
    text: "BUY NOW!!! FREE MONEY!!! Click here to claim your lottery winner prize!!! Limited offer!!!",
    neighborhood: "Central",
    category: "other",
    hoursAgo: 1,
  },
];

export interface SeedSummary {
  total: number;
  skipped: boolean;
}

/**
 * Builds the demo desk from the same pipeline the app uses. Nothing here is a
 * hand-written mock: every step, score and timeline entry comes from running
 * the five agents in deterministic mode with a synthetic clock.
 */
export async function seedDemoData(
  options: { reset?: boolean; now?: Date } = {},
): Promise<SeedSummary> {
  if (options.reset) {
    await deleteAllReports();
  } else if ((await countReports()) > 0) {
    return { total: 0, skipped: true };
  }

  const now = options.now ?? new Date();

  for (const seed of CASES) {
    let cursor = new Date(now.getTime() - seed.hoursAgo * 3_600_000);
    const clock = () => {
      // Advance 75 seconds per pipeline write so a seeded case shows a
      // plausible few-minute route time instead of a suspicious zero.
      cursor = new Date(cursor.getTime() + 75_000);
      return cursor;
    };

    const report = await runPipeline(
      {
        text: seed.text,
        neighborhood: seed.neighborhood,
        category: seed.category,
        contact: seed.contact,
      },
      { demo: true, clock },
    );

    if (seed.after) {
      const at = new Date(cursor.getTime() + 3_600_000).toISOString();
      await updateReport(report.id, {
        status: seed.after.status,
        updatedAt: at,
        resolvedAt: seed.after.status === "resolved" ? at : null,
      });
      await addEvent(report.id, "status", seed.after.event, at);
      if (seed.after.noteFromAgency) {
        await addEvent(report.id, "note", seed.after.noteFromAgency, at);
      }
    }
  }

  return { total: CASES.length, skipped: false };
}

let seedPromise: Promise<void> | null = null;

/**
 * Seeds a fresh local or in-memory database the first time a page is opened.
 * A Turso database is left alone unless CIVICPULSE_AUTOSEED=1, so a real
 * deployment never gains surprise demo rows.
 */
export function ensureSeeded(): Promise<void> {
  if (process.env.CIVICPULSE_AUTOSEED === "0") return Promise.resolve();
  if (!["file", "memory"].includes(storageMode()) && process.env.CIVICPULSE_AUTOSEED !== "1") {
    return Promise.resolve();
  }

  seedPromise ??= seedDemoData()
    .then(() => undefined)
    .catch((error) => {
      seedPromise = null;
      console.error("[civicpulse] demo seed failed", error);
    });

  return seedPromise;
}
