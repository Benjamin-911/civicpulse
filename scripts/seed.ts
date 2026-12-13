import { seedDemoData } from "../src/lib/demo-seed";
import { countReports, storageMode } from "../src/lib/db";

async function main() {
  const reset = process.argv.includes("--reset");
  const summary = await seedDemoData({ reset });
  const total = await countReports();

  console.log(
    `Storage: ${storageMode()} · seeded ${summary.total} demo cases${summary.skipped ? " (skipped: database was not empty)" : ""} · ${total} reports total`,
  );
  console.log("Run with --reset to replace the demo data.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
