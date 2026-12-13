const assert = require("assert/strict");
const http = require("http");
const pingDevices = require("../src/services/pingService");
const devices = require("./test.json");

// Local server, so the test does not depend on the internet
const server = http.createServer((request, response) => {
  response.statusCode = request.url === "/ok" ? 200 : 500;
  response.end();
});

async function run() {
  const results = await pingDevices(devices);
  const statusCodes = results.map((result) => result.statusCode);

  assert.deepEqual(statusCodes, [200, 500, null]);
  assert.ok(results.every((result) => typeof result.ms === "number"));

  console.log("Smoke test passed: success and failure paths work.");
}

server.listen(3999, "127.0.0.1", async () => {
  try {
    await run();
  } catch (error) {
    console.error(`Smoke test failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
