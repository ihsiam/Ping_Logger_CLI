// Ping a single device
async function pingDevice(device) {
  const startTime = Date.now();

  try {
    const response = await fetch(device.url);

    const endTime = Date.now();
    const ms = endTime - startTime;

    return {
      host: device.url,
      statusCode: response.status,
      ms,
    };
  } catch (error) {
    const endTime = Date.now();
    const ms = endTime - startTime;

    return {
      host: device.url,
      statusCode: null,
      ms,
    };
  }
}

// Ping all devices concurrently
async function pingDevices(devices) {
  const results = await Promise.all(
    devices.map((device) => pingDevice(device)),
  );

  return results;
}

module.exports = pingDevices;
