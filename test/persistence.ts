import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import saveLogs from "../src/services/logService";
import trackFailures, {
  writeStateAtomically,
} from "../src/services/failureTrackingService";
import {
  DeviceStatusSchema,
  LogEntrySchema,
  type LogEntry,
} from "../src/schemas";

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
  const atomicStatePath = path.join(temporaryDirectory, "atomic", "state.json");
  const originalWarn = console.warn;
  const originalError = console.error;
  const warnings: string[] = [];
  const errors: string[] = [];

  console.warn = (message: string) => warnings.push(message);
  console.error = (message: string) => errors.push(message);

  try {
    assert.deepEqual(
      DeviceStatusSchema.parse({ "https://example.test": 2 }),
      { "https://example.test": 2 },
    );
    assert.deepEqual(DeviceStatusSchema.parse({}), {});
    assert.equal(DeviceStatusSchema.safeParse(undefined).success, false);
    assert.equal(
      DeviceStatusSchema.safeParse({ "https://example.test": "2" }).success,
      false,
    );
    assert.equal(
      DeviceStatusSchema.safeParse({ "https://example.test": -1 }).success,
      false,
    );
    assert.equal(
      DeviceStatusSchema.safeParse({ "https://example.test": 1.5 }).success,
      false,
    );
    assert.equal(DeviceStatusSchema.safeParse(null).success, false);
    assert.throws(() => JSON.parse("{broken"), SyntaxError);

    await writeStateAtomically(atomicStatePath, { first: 1 });
    await writeStateAtomically(atomicStatePath, { second: 2 });
    assert.deepEqual(
      JSON.parse(await fs.readFile(atomicStatePath, "utf8")),
      { second: 2 },
    );

    const originalRenameDescriptor = Object.getOwnPropertyDescriptor(
      fs,
      "rename",
    );
    assert.ok(originalRenameDescriptor);
    const renameError = new Error("simulated rename failure");
    try {
      Object.defineProperty(fs, "rename", {
        configurable: true,
        value: async () => {
          throw renameError;
        },
      });
      await assert.rejects(
        writeStateAtomically(atomicStatePath, { third: 3 }),
        (error: unknown) => error === renameError,
      );
    } finally {
      Object.defineProperty(fs, "rename", originalRenameDescriptor);
    }
    assert.deepEqual(
      JSON.parse(await fs.readFile(atomicStatePath, "utf8")),
      { second: 2 },
    );
    assert.deepEqual(
      (await fs.readdir(path.dirname(atomicStatePath))).filter((name) =>
        name.endsWith(".tmp"),
      ),
      [],
    );

    const originalOpenDescriptor = Object.getOwnPropertyDescriptor(fs, "open");
    assert.ok(originalOpenDescriptor);
    const originalOpen = fs.open;
    const writeError = new Error("simulated write failure");
    try {
      Object.defineProperty(fs, "open", {
        configurable: true,
        value: async (filePath: string, flags: string) => {
          const handle = await originalOpen(filePath, flags);
          Object.defineProperty(handle, "writeFile", {
            configurable: true,
            value: async () => {
              throw writeError;
            },
          });
          return handle;
        },
      });
      await assert.rejects(
        writeStateAtomically(atomicStatePath, { fourth: 4 }),
        (error: unknown) => error === writeError,
      );
    } finally {
      Object.defineProperty(fs, "open", originalOpenDescriptor);
    }
    assert.deepEqual(
      (await fs.readdir(path.dirname(atomicStatePath))).filter((name) =>
        name.endsWith(".tmp"),
      ),
      [],
    );

    const originalUnlinkDescriptor = Object.getOwnPropertyDescriptor(
      fs,
      "unlink",
    );
    assert.ok(originalUnlinkDescriptor);
    const cleanupError = new Error("simulated cleanup failure");
    const secondWriteError = new Error("simulated second write failure");
    try {
      Object.defineProperty(fs, "open", {
        configurable: true,
        value: async (filePath: string, flags: string) => {
          const handle = await originalOpen(filePath, flags);
          Object.defineProperty(handle, "writeFile", {
            configurable: true,
            value: async () => {
              throw secondWriteError;
            },
          });
          return handle;
        },
      });
      Object.defineProperty(fs, "unlink", {
        configurable: true,
        value: async () => {
          throw cleanupError;
        },
      });
      await assert.rejects(
        writeStateAtomically(atomicStatePath, { fifth: 5 }),
        (error: unknown) => error === secondWriteError,
      );
    } finally {
      Object.defineProperty(fs, "open", originalOpenDescriptor);
      Object.defineProperty(fs, "unlink", originalUnlinkDescriptor);
    }
    assert.equal(
      warnings.some((message) =>
        message.includes("Could not remove temporary state file"),
      ),
      false,
    );
    const temporaryFiles = (
      await fs.readdir(path.dirname(atomicStatePath))
    ).filter((name) => name.endsWith(".tmp"));
    assert.equal(temporaryFiles.length, 1);
    for (const temporaryFile of temporaryFiles) {
      await fs.unlink(path.join(path.dirname(atomicStatePath), temporaryFile));
    }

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
    assert.ok(
      warnings.some((message) => message.includes("contains invalid JSON")),
    );

    await fs.writeFile(
      statusFilePath,
      JSON.stringify({ host: "invalid" }),
      "utf8",
    );
    await trackFailures(failure, statusFilePath, 2);
    const recoveredStatus: unknown = JSON.parse(
      await fs.readFile(statusFilePath, "utf8"),
    );
    assert.deepEqual(recoveredStatus, {
      "https://example.test": 1,
    });
    assert.ok(
      warnings.some((message) =>
        message.includes("does not contain a valid state object"),
      ),
    );

    await fs.writeFile(
      statusFilePath,
      JSON.stringify({ "https://example.test": -1 }),
      "utf8",
    );
    await trackFailures(failure, statusFilePath, 2);
    const invalidCounterStatus: unknown = JSON.parse(
      await fs.readFile(statusFilePath, "utf8"),
    );
    assert.deepEqual(invalidCounterStatus, {
      "https://example.test": 1,
    });
    assert.ok(
      warnings.some((message) =>
        message.includes("does not contain a valid state object"),
      ),
    );

    const previousLogEntry: LogEntry = {
      host: "https://old.example.test",
      statusCode: 200,
      ms: 25,
    };
    const newLogEntry: LogEntry = {
      host: "https://new.example.test",
      name: "New endpoint",
      statusCode: 500,
      ms: 30,
      timestamp: "2026-12-27T06:00:00.000Z",
    };
    const networkFailure: LogEntry = {
      host: "https://failure.example.test",
      name: "Failure endpoint",
      statusCode: null,
      ms: 12,
      timestamp: "2026-12-27T06:00:01.000Z",
      error: "ECONNREFUSED",
    };
    assert.deepEqual(LogEntrySchema.parse(newLogEntry), newLogEntry);
    assert.deepEqual(LogEntrySchema.parse(previousLogEntry), previousLogEntry);
    assert.deepEqual(LogEntrySchema.parse(networkFailure), networkFailure);
    assert.equal(
      LogEntrySchema.safeParse({ ...newLogEntry, ms: "30" }).success,
      false,
    );
    assert.equal(
      LogEntrySchema.safeParse({ ...newLogEntry, statusCode: 99 }).success,
      false,
    );
    assert.equal(
      LogEntrySchema.safeParse({ ...newLogEntry, statusCode: 600 }).success,
      false,
    );
    assert.equal(
      LogEntrySchema.safeParse({
        ...newLogEntry,
        timestamp: "not a timestamp",
      }).success,
      false,
    );
    assert.equal(
      LogEntrySchema.safeParse({ ...newLogEntry, error: "ECONNREFUSED" })
        .success,
      false,
    );
    await saveLogs([previousLogEntry], logDirectory);
    await saveLogs([newLogEntry, networkFailure], logDirectory);

    const [logFileName] = await fs.readdir(logDirectory);
    assert.ok(logFileName);
    const logFilePath = path.join(logDirectory, logFileName);
    const logEntries = (await fs.readFile(logFilePath, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as unknown);
    assert.deepEqual(logEntries, [
      previousLogEntry,
      newLogEntry,
      networkFailure,
    ]);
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
