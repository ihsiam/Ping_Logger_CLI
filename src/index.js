const loadDevices = require("./services/deviceConfigService");
const pingDevices = require("./services/pingService");
const saveLogs = require("./services/logService");
const trackFailures = require("./services/failureTrackingService");

async function main() {
  try {
    const devices = loadDevices();
    const results = await pingDevices(devices);

    await saveLogs(results);
    await trackFailures(results);
  } catch (error) {
    console.log(error.message);
    process.exitCode = 1;
  }
}

main();
