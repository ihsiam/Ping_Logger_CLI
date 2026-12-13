const REQUEST_TIMEOUT = 5000;

// Ping a single device
async function pingDevice(device) {
  const startTime = Date.now();
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT);

  try {
    const response = await fetch(device.url, {
      signal: controller.signal,
    });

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
      error: error.name === "AbortError" ? "Request timeout" : error.message,
    };
  } finally {
    clearTimeout(timeout);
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
