import assert from "node:assert/strict";
import path from "node:path";
import { createConfig } from "../src/config";

function run(): void {
  const defaults = createConfig({});
  assert.equal(defaults.REQUEST_TIMEOUT, 5000);
  assert.equal(defaults.FAILURE_THRESHOLD, 3);
  assert.equal(
    defaults.configPath,
    path.resolve(process.cwd(), "config/devices.json"),
  );
  assert.equal(
    defaults.statusFilePath,
    path.resolve(process.cwd(), "logs/device-status.json"),
  );
  assert.equal(defaults.logDirectory, path.resolve(process.cwd(), "logs"));

  const overridden = createConfig({
    REQUEST_TIMEOUT: "1250.5",
    FAILURE_THRESHOLD: "8",
    CONFIG_PATH: "custom/devices.json",
    STATUS_FILE_PATH: "state/status.json",
    LOG_DIRECTORY: "custom-logs",
  });
  assert.equal(overridden.REQUEST_TIMEOUT, 1250.5);
  assert.equal(overridden.FAILURE_THRESHOLD, 8);
  assert.equal(
    overridden.configPath,
    path.resolve(process.cwd(), "custom/devices.json"),
  );
  assert.equal(
    overridden.statusFilePath,
    path.resolve(process.cwd(), "state/status.json"),
  );
  assert.equal(
    overridden.logDirectory,
    path.resolve(process.cwd(), "custom-logs"),
  );

  assert.throws(
    () => createConfig({ REQUEST_TIMEOUT: "not-a-number" }),
    /REQUEST_TIMEOUT: REQUEST_TIMEOUT must be a valid positive number/,
  );
  assert.throws(
    () => createConfig({ REQUEST_TIMEOUT: "0" }),
    /REQUEST_TIMEOUT: REQUEST_TIMEOUT must be greater than 0/,
  );
  assert.throws(
    () => createConfig({ REQUEST_TIMEOUT: "2147483648" }),
    /REQUEST_TIMEOUT: REQUEST_TIMEOUT must not exceed 2147483647 milliseconds/,
  );
  assert.throws(
    () => createConfig({ FAILURE_THRESHOLD: "1.5" }),
    /FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a positive integer/,
  );
  assert.throws(
    () => createConfig({ FAILURE_THRESHOLD: "0" }),
    /FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a positive integer/,
  );
  assert.throws(
    () => createConfig({ FAILURE_THRESHOLD: "9007199254740992" }),
    /FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a safe integer/,
  );
  for (const variable of [
    "CONFIG_PATH",
    "STATUS_FILE_PATH",
    "LOG_DIRECTORY",
  ] as const) {
    assert.throws(
      () => createConfig({ [variable]: "  " }),
      new RegExp(`${variable}: ${variable} must not be empty or whitespace`),
    );
  }

  console.log("Environment configuration tests passed.");
}

run();
