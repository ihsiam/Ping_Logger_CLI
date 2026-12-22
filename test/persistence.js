const assert = require("assert/strict");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const saveLogs = require("../src/services/logService");
const trackFailures = require("../src/services/failureTrackingService");

async function run() {
  const temporaryDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), "ping-logger-test-"),
  );
  const statusFilePath = path.join(temporaryDirectory, "device-status.json");
  const logFilePath = path.join(temporaryDirectory, "checks.jsonl");
  const originalWarn = console.warn;
  const warnings = [];

  console.warn = (message) => warnings.push(message);

  try {
    const failure = [{ host: "https://example.test", statusCode: 500 }];

    await fs.writeFile(statusFilePath, "", "utf8");
    await trackFailures(failure, statusFilePath);
    assert.deepEqual(JSON.parse(await fs.readFile(statusFilePath, "utf8")), {
      "https://example.test": 1,
    });

    await fs.writeFile(statusFilePath, "{broken", "utf8");
    await trackFailures(failure, statusFilePath);
    assert.deepEqual(JSON.parse(await fs.readFile(statusFilePath, "utf8")), {
      "https://example.test": 1,
    });
    assert.equal(warnings.length, 2);

    const previousLogEntry = { host: "https://old.example.test", statusCode: 200 };
    const newLogEntry = { host: "https://new.example.test", statusCode: 500 };
    await fs.writeFile(logFilePath, `${JSON.stringify(previousLogEntry)}\n`);
    await saveLogs([newLogEntry], logFilePath);

    const logEntries = (await fs.readFile(logFilePath, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.deepEqual(logEntries, [previousLogEntry, newLogEntry]);
  } finally {
    console.warn = originalWarn;
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }

  console.log("Persistence tests passed.");
}

run().catch((error) => {
  console.error(`Persistence tests failed: ${error.message}`);
  process.exitCode = 1;
});
