import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { createConfig } from "../src/config";

function assertInvalidEnvironment(
  environment: NodeJS.ProcessEnv,
  expectedDetails: string[],
): void {
  const result = spawnSync(
    process.execPath,
    [require.resolve("tsx/cli"), "src/index.ts"],
    {
      encoding: "utf8",
      env: { ...process.env, ...environment },
    },
  );

  assert.equal(result.error, undefined);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    `Invalid environment configuration:\n${expectedDetails.join("\n")}\n`,
  );
}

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

  assertInvalidEnvironment(
    { REQUEST_TIMEOUT: "abc" },
    ["REQUEST_TIMEOUT: REQUEST_TIMEOUT must be a valid positive number."],
  );
  assertInvalidEnvironment(
    { REQUEST_TIMEOUT: "-100" },
    ["REQUEST_TIMEOUT: REQUEST_TIMEOUT must be a valid positive number."],
  );
  assertInvalidEnvironment(
    { REQUEST_TIMEOUT: "0" },
    ["REQUEST_TIMEOUT: REQUEST_TIMEOUT must be greater than 0."],
  );
  assertInvalidEnvironment(
    { REQUEST_TIMEOUT: "2147483648" },
    [
      "REQUEST_TIMEOUT: REQUEST_TIMEOUT must not exceed 2147483647 milliseconds.",
    ],
  );
  assertInvalidEnvironment(
    { FAILURE_THRESHOLD: "1.5" },
    ["FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a positive integer."],
  );
  assertInvalidEnvironment(
    { FAILURE_THRESHOLD: "0" },
    ["FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a positive integer."],
  );
  assertInvalidEnvironment(
    { FAILURE_THRESHOLD: "9007199254740992" },
    [
      "FAILURE_THRESHOLD: Too big: expected int to be <=9007199254740991",
      "FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a safe integer.",
    ],
  );
  for (const variable of [
    "CONFIG_PATH",
    "STATUS_FILE_PATH",
    "LOG_DIRECTORY",
  ] as const) {
    assertInvalidEnvironment(
      { [variable]: "  " },
      [`${variable}: ${variable} must not be empty or whitespace.`],
    );
  }
  assertInvalidEnvironment(
    {
      REQUEST_TIMEOUT: "abc",
      FAILURE_THRESHOLD: "1.5",
      CONFIG_PATH: "  ",
    },
    [
      "REQUEST_TIMEOUT: REQUEST_TIMEOUT must be a valid positive number.",
      "FAILURE_THRESHOLD: FAILURE_THRESHOLD must be a positive integer.",
      "CONFIG_PATH: CONFIG_PATH must not be empty or whitespace.",
    ],
  );

  console.log("Environment configuration tests passed.");
}

run();
