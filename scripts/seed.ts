import { existsSync, readFileSync } from "node:fs";

/**
 * Loads `.env.local` before the database module is imported, so `npm run seed`
 * can target Turso by putting the Turso values in the same file the app uses.
 * Variables already present in the environment win.
 */
function loadEnvLocal(): void {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;

    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!match) continue;
      const [, key, raw] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = raw.replace(/^["']|["']$/g, "");
    }
  }
}

async function main(): Promise<void> {
  loadEnvLocal();

  // Imported after the environment is set: the storage target is resolved once,
  // when the module loads.
  const { seedDemoData } = await import("../src/lib/demo-seed");
  const { countReports, storageMode } = await import("../src/lib/db");

  const reset = process.argv.includes("--reset");
  const summary = await seedDemoData({ reset });
  const total = await countReports();

  console.log(
    `Storage: ${storageMode()} · seeded ${summary.total} demo cases${
      summary.skipped ? " (skipped: database was not empty)" : ""
    } · ${total} reports total`,
  );
  console.log("Run with --reset to replace the demo data.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
