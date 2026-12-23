import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import config from "../src/config";
import loadDevices from "../src/services/deviceConfigService";
import { main } from "../src/index";

async function run(): Promise<void> {
  const temporaryDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), "ping-logger-config-test-"),
  );
  const configPath = path.join(temporaryDirectory, "devices.json");
  const originalError = console.error;
  const originalLog = console.log;
  const originalExitCode = process.exitCode;
  const messages: string[] = [];
  const output: string[] = [];
  console.error = (message: string) => messages.push(message);
  console.log = (message: string) => output.push(message);

  try {
    await fs.writeFile(
      configPath,
      JSON.stringify([
        { name: "Valid", url: "https://example.test" },
        { name: "Invalid URL", url: "ftp://example.test" },
        { name: "Missing URL" },
        { name: "Unexpected field", url: "https://example.test", extra: true },
      ]),
      "utf8",
    );

    const devices = loadDevices(configPath);
    assert.deepEqual(devices, [
      { name: "Valid", url: "https://example.test" },
    ]);
    assert.ok(messages.some((message) => message.includes("http or https")));
    assert.ok(messages.some((message) => message.includes("URL is required")));
    assert.ok(messages.some((message) => message.includes("Unrecognized key")));

    const missingConfigPath = path.join(temporaryDirectory, "missing.json");
    assert.throws(
      () => loadDevices(missingConfigPath),
      (error: unknown) =>
        error instanceof Error &&
        error.message === `${missingConfigPath} not found` &&
        error.cause instanceof Error,
    );

    await fs.writeFile(
      configPath,
      JSON.stringify([{ name: "Invalid", url: "not a URL" }]),
      "utf8",
    );
    assert.throws(
      () => loadDevices(configPath),
      /No valid devices found/,
    );
    assert.ok(messages.some((message) => message.includes("Invalid URL.")));

    await fs.writeFile(configPath, "{invalid JSON", "utf8");
    assert.throws(
      () => loadDevices(configPath),
      (error: unknown) =>
        error instanceof Error &&
        error.message.startsWith(`${configPath} is not valid JSON:`) &&
        error.cause instanceof SyntaxError,
    );

    assert.equal(config.REQUEST_TIMEOUT, 5000);
    assert.equal(config.FAILURE_THRESHOLD, 3);
    assert.equal(
      config.configPath,
      path.join(process.cwd(), "config", "devices.json"),
    );

    process.exitCode = 0;
    await main({
      ...config,
      configPath,
      statusFilePath: path.join(temporaryDirectory, "status.json"),
      logDirectory: path.join(temporaryDirectory, "logs"),
    });
    assert.equal(process.exitCode, 1);
    assert.deepEqual(output, []);
    assert.ok(messages.some((message) => message.includes("is not valid JSON:")));
  } finally {
    console.error = originalError;
    console.log = originalLog;
    process.exitCode = originalExitCode;
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }

  console.log("Device configuration tests passed.");
}

void run().catch((error: unknown) => {
  console.error(
    `Device configuration tests failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
