import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import saveLogs from "../src/services/logService";
import trackFailures from "../src/services/failureTrackingService";
import { LogEntrySchema, type LogEntry } from "../src/schemas";

async function run(): Promise<void> {
  const temporaryDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), "ping-logger-test-"),
  );
  const statusFilePath = path.join(
    temporaryDirectory,
    "custom-state",
    "device-status.json",
  );
  const logDirectory = path.join(temporaryDirectory, "custom-logs");
  const originalWarn = console.warn;
  const originalError = console.error;
  const warnings: string[] = [];
  const errors: string[] = [];

  console.warn = (message: string) => warnings.push(message);
  console.error = (message: string) => errors.push(message);

  try {
    const failure = [{ host: "https://example.test", statusCode: 500 }];

    await trackFailures(failure, statusFilePath, 2);
    const firstSavedStatus: unknown = JSON.parse(
      await fs.readFile(statusFilePath, "utf8"),
    );
    assert.deepEqual(firstSavedStatus, {
      "https://example.test": 1,
    });

    await trackFailures(failure, statusFilePath, 2);
    const thresholdStatus: unknown = JSON.parse(
      await fs.readFile(statusFilePath, "utf8"),
    );
    assert.deepEqual(thresholdStatus, {
      "https://example.test": 2,
    });
    assert.equal(errors.length, 1);

    await trackFailures(failure, statusFilePath, 2);
    assert.equal(errors.length, 2);

    await fs.writeFile(statusFilePath, "{broken", "utf8");
    await trackFailures(failure, statusFilePath, 2);
    const secondSavedStatus: unknown = JSON.parse(
      await fs.readFile(statusFilePath, "utf8"),
    );
    assert.deepEqual(secondSavedStatus, {
      "https://example.test": 1,
    });
    assert.equal(warnings.length, 1);

    const previousLogEntry: LogEntry = {
      host: "https://old.example.test",
      statusCode: 200,
      ms: 25,
    };
    const newLogEntry: LogEntry = {
      host: "https://new.example.test",
      statusCode: 500,
      ms: 30,
    };
    assert.deepEqual(LogEntrySchema.parse(newLogEntry), newLogEntry);
    assert.equal(
      LogEntrySchema.safeParse({ ...newLogEntry, ms: "30" }).success,
      false,
    );
    await saveLogs([previousLogEntry], logDirectory);
    await saveLogs([newLogEntry], logDirectory);

    const [logFileName] = await fs.readdir(logDirectory);
    assert.ok(logFileName);
    const logFilePath = path.join(logDirectory, logFileName);
    const logEntries = (await fs.readFile(logFilePath, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as unknown);
    assert.deepEqual(logEntries, [previousLogEntry, newLogEntry]);
  } finally {
    console.warn = originalWarn;
    console.error = originalError;
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }

  console.log("Persistence tests passed.");
}

void run().catch((error: unknown) => {
  console.error(
    `Persistence tests failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
