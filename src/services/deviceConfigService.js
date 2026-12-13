const fs = require("fs");
const path = require("path");

// get the path of devices data
const configPath = path.join(__dirname, "../../config/devices.json");

// load valid device data from file
function loadDevices() {
  const configData = fs.readFileSync(configPath, "utf8");
  const devices = JSON.parse(configData);

  if (!Array.isArray(devices)) {
    throw new Error("Device configuration must be an array.");
  }

  if (devices.length === 0) {
    throw new Error("No devices configured. Please add at least one device.");
  }

  const validDevices = devices.filter((device) => {
    if (
      typeof device !== "object" ||
      device === null ||
      Array.isArray(device)
    ) {
      console.log("Skipping invalid device: Device must be an object.");
      return false;
    }

    if (typeof device.name !== "string" || !device.name.trim()) {
      console.log("Skipping invalid device: Name is required.");
      return false;
    }

    if (typeof device.url !== "string" || !device.url.trim()) {
      console.log(`Skipping ${device.name}: URL is required.`);
      return false;
    }

    // url validation
    try {
      const url = new URL(device.url);

      console.log(url);

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Unsupported URL protocol.");
      }
    } catch {
      console.log(`Skipping ${device.name}: Invalid URL.`);
      return false;
    }

    return true;
  });

  if (validDevices.length === 0) {
    throw new Error("No valid devices found. Check your devices.json file.");
  }

  return validDevices;
}

module.exports = loadDevices;
