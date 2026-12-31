import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../src/config.js";
import { createStoreFromConfig } from "../src/store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");

const args = new Set(process.argv.slice(2));
const config = loadConfig({ backendRoot });
const store = createStoreFromConfig(config);

if (config.storage === "memory") {
  console.log("Skipped seeding: STORAGE=memory does not persist across processes.");
  process.exit(0);
}

if (args.has("--reset")) {
  await store.clearAll();
  console.log(`Cleared all tasks from ${config.dataFile}`);
  if (!args.has("--force")) {
    process.exit(0);
  }
}

const existing = await store.list();
if (existing.meta.total > 0 && !args.has("--force")) {
  console.log(`Skipped seeding: store already contains ${existing.meta.total} tasks. Pass --force or --reset.`);
  process.exit(0);
}

const samples = [
  "Review docs/api-contract.md with frontend teammate",
  "Verify backend health endpoint",
  "Open pull request from backend branch",
];

for (const text of samples.reverse()) {
  await store.create({ text });
}

console.log(`Seeded ${samples.length} sample tasks into ${config.dataFile}`);
