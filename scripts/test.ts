import "../src/lib/logic.test";
import "../src/lib/agents/agents.test";
import { tests } from "../src/lib/testing";

async function main() {
  let failures = 0;

  for (const item of tests) {
    try {
      await item.fn();
      console.log(`  ✓ ${item.name}`);
    } catch (error) {
      failures += 1;
      console.error(`  ✗ ${item.name}`);
      console.error(error instanceof Error ? error.stack : error);
    }
  }

  const passed = tests.length - failures;
  console.log(`\n${passed}/${tests.length} checks passed`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
