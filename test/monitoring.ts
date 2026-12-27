import assert from "node:assert/strict";
import pingDevices from "../src/services/pingService";
import type { Device } from "../src/schemas";
import { isUp } from "../src/utils/monitoring";

async function run(): Promise<void> {
  assert.equal(isUp(200), true);
  assert.equal(isUp(301), true);
  assert.equal(isUp(302), true);
  assert.equal(isUp(399), true);
  assert.equal(isUp(404), false);
  assert.equal(isUp(500), false);
  assert.equal(isUp(null), false);

  const originalFetch = globalThis.fetch;
  const devices: Device[] = [
    { name: "OK", url: "https://example.test/200" },
    { name: "Moved", url: "https://example.test/301" },
    { name: "Found", url: "https://example.test/302" },
    { name: "Other redirect", url: "https://example.test/399" },
    { name: "Missing", url: "https://example.test/404" },
    { name: "Server failure", url: "https://example.test/500" },
    { name: "Refused", url: "https://example.test/refused" },
    { name: "DNS failure", url: "https://example.test/dns" },
    { name: "Network failure", url: "https://example.test/network" },
  ];
  const responses = new Map<number, Response>();
  const requestOptions: RequestInit[] = [];

  globalThis.fetch = async (_input, init) => {
    requestOptions.push(init ?? {});
    const url = String(_input);
    if (url.endsWith("/refused")) {
      throw new TypeError("fetch failed", {
        cause: Object.assign(new Error("connection refused"), {
          code: "ECONNREFUSED",
        }),
      });
    }
    if (url.endsWith("/dns")) {
      throw new TypeError("fetch failed", {
        cause: Object.assign(new Error("DNS lookup failed"), {
          code: "ENOTFOUND",
        }),
      });
    }
    if (url.endsWith("/network")) {
      throw new TypeError("fetch failed");
    }

    const status = Number(url.split("/").at(-1));
    const response = new Response("unused response body", { status });
    responses.set(status, response);
    return response;
  };

  try {
    const results = await pingDevices(devices, 100);
    assert.deepEqual(
      results.map((result) => result.statusCode),
      [200, 301, 302, 399, 404, 500, null, null, null],
    );
    assert.deepEqual(
      results
        .slice(0, devices.length - 3)
        .map((result) => isUp(result.statusCode)),
      [true, true, true, true, false, false],
    );
    assert.deepEqual(
      results.slice(-3).map((result) => result.error),
      ["ECONNREFUSED", "ENOTFOUND", "network_error"],
    );
    assert.ok(
      results.every(
        (result, index) =>
          result.name === devices[index]?.name &&
          result.host === devices[index]?.url &&
          typeof result.timestamp === "string" &&
          Number.isFinite(Date.parse(result.timestamp)) &&
          typeof result.ms === "number",
      ),
    );
    assert.ok(
      results.slice(0, 6).every((result) => result.error === undefined),
    );
    assert.ok(
      requestOptions.every((options) => options.redirect === "manual"),
    );
    assert.ok(
      [...responses.values()].every((response) => response.bodyUsed),
      "response bodies are cancelled after status capture",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  const responseWithCleanupFailure = new Response("unused body", {
    status: 200,
  });
  Object.defineProperty(responseWithCleanupFailure.body, "cancel", {
    value: async () => {
      throw new Error("cleanup failure");
    },
  });
  globalThis.fetch = async () => responseWithCleanupFailure;
  const originalWarn = console.warn;
  const warnings: string[] = [];
  console.warn = (message: string) => warnings.push(message);
  try {
    const [result] = await pingDevices(
      [{ name: "Cleanup", url: "https://example.test/cleanup" }],
      100,
    );
    assert.ok(result);
    assert.equal(result.statusCode, 200);
    assert.equal(result.error, undefined);
    assert.equal(warnings.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    console.warn = originalWarn;
  }

  const timeoutDevice: Device = {
    name: "Timeout",
    url: "https://example.test/timeout",
  };
  globalThis.fetch = (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener(
        "abort",
        () => reject(init.signal?.reason),
        { once: true },
      );
    });
  try {
    const [result] = await pingDevices([timeoutDevice], 10);
    assert.ok(result);
    assert.equal(result.statusCode, null);
    assert.equal(result.error, "timeout");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("Monitoring rule tests passed.");
}

void run().catch((error: unknown) => {
  console.error(
    `Monitoring tests failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
