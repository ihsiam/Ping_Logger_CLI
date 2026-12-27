import assert from "node:assert/strict";
import http from "node:http";
import pingDevices from "../src/services/pingService";
import type { Device } from "../src/schemas";
import testDevices from "./test.json";

let slowResponseTimer: NodeJS.Timeout | undefined;

const server = http.createServer((_request, response) => {
  if (_request.url === "/slow") {
    slowResponseTimer = setTimeout(() => {
      response.statusCode = 200;
      response.end();
    }, 1000);
    return;
  }

  if (_request.url === "/redirect") {
    response.statusCode = 302;
    response.setHeader("Location", "/ok");
    response.end();
    return;
  }

  response.statusCode =
    _request.url === "/ok" ? 200 : 500;
  response.end();
});

async function run(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const devices: Device[] = testDevices.map((device) => ({
      ...device,
      url: device.url.replace(
        "127.0.0.1:3999",
        `127.0.0.1:${address.port}`,
      ),
    }));
    devices.push({
      name: "Redirect",
      url: `http://127.0.0.1:${address.port}/redirect`,
    });
    const startedAt = Date.now();
    const results = await pingDevices(devices, 200);
    const statusCodes = results.map((result) => result.statusCode);

    assert.deepEqual(statusCodes, [200, 500, null, null, 302]);
    assert.ok(results.every((result) => typeof result.ms === "number"));
    assert.ok(Date.now() - startedAt < 1000);

    console.log("Smoke test passed: success, failure, and timeout paths work.");
  } finally {
    if (slowResponseTimer) {
      clearTimeout(slowResponseTimer);
    }
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

void run().catch((error: unknown) => {
  console.error(
    `Smoke test failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
