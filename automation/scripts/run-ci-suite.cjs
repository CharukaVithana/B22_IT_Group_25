const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { stripVTControlCharacters } = require("node:util");

const suite = process.argv[2];
if (suite !== "api" && suite !== "ui") {
  throw new Error("Expected the Cypress suite name api or ui.");
}

function listResults() {
  if (!fs.existsSync("allure-results")) return [];
  return fs.readdirSync("allure-results").filter((name) => name.endsWith("-result.json"));
}

const previousResults = new Set(listResults());
const logPath = `ci-logs/${suite}.log`;
fs.mkdirSync("ci-logs", { recursive: true });
const log = fs.openSync(logPath, "w");
let run;
try {
  run = spawnSync("npm", ["run", `test:${suite}`], {
    stdio: ["ignore", log, log],
  });
} finally {
  fs.closeSync(log);
}

const logText = fs.readFileSync(logPath, "utf8");
fs.writeFileSync(logPath, stripVTControlCharacters(logText).replace(/\r\n?/g, "\n"));

const label = suite.toUpperCase();
const totals = { passed: 0, failed: 0, broken: 0, skipped: 0, unknown: 0 };
const failures = [];
for (const file of listResults()) {
  if (previousResults.has(file)) continue;
  try {
    const result = JSON.parse(fs.readFileSync(`allure-results/${file}`, "utf8"));
    const status = Object.hasOwn(totals, result.status) ? result.status : "unknown";
    totals[status] += 1;
    if (status === "failed" || status === "broken") failures.push(`${status}: ${result.name ?? file}`);
  } catch (error) {
    console.warn(`${label}: could not read Allure result ${file}: ${error.message}`);
  }
}

const total = Object.values(totals).reduce((sum, count) => sum + count, 0);
if (total) {
  const counts = Object.entries(totals)
    .filter(([status, count]) => count || status === "passed" || status === "failed")
    .map(([status, count]) => `${count} ${status}`);
  console.log(`${label}: ${total} tests (${counts.join(", ")})`);
  for (const failure of failures) console.log(`  ${failure}`);
} else {
  console.log(`${label}: no Allure test results`);
}
if (run.error) console.error(`${label}: ${run.error.message}`);
if (run.signal) console.error(`${label}: Cypress was terminated by ${run.signal}`);
console.log(`${label} full log: automation/${logPath}`);
process.exitCode = run.status ?? 1;
