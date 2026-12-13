const loadDevices = require("./services/deviceConfigService");
const pingDevices = require("./services/pingService");

async function main() {
  try {
    const devices = loadDevices();
    const results = await pingDevices(devices);

    console.log(results);
  } catch (error) {
    console.log(error.message);
    process.exitCode = 1;
  }
}

main();
