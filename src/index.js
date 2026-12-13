const loadDevices = require("./services/deviceConfigService");
const pingDevices = require("./services/pingService");
const saveLogs = require("./services/logService");

async function main() {
  try {
    const devices = loadDevices();
    const results = await pingDevices(devices);

    saveLogs(results);
  } catch (error) {
    console.log(error.message);
    process.exitCode = 1;
  }
}

main();
