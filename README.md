# Ping Logger CLI

Ping Logger CLI checks a configured list of HTTP and HTTPS endpoints, records their response status and duration, and tracks consecutive failures.

## Requirements

- Node.js 18 or newer
- npm

## Install and run

Run these commands from the project directory:

```bash
npm install
npm start
```

The CLI reads devices from `config/devices.json`. For each device, it makes an HTTP request, then:

- Appends a JSON Lines entry to `logs/YYYY-MM-DD.jsonl`.
- Updates consecutive failure counts in `logs/device-status.json`.
- Prints a success message to stdout. Warnings and errors are printed to stderr.

## Device configuration

Each entry in `config/devices.json` must have a non-empty `name` and an HTTP or HTTPS `url`:

```json
[
  { "name": "GitHub", "url": "https://github.com" },
  { "name": "Local service", "url": "http://127.0.0.1:8080/health" }
]
```

Invalid entries are skipped with a message on stderr. A missing configuration file or invalid JSON stops the run with an error.

## Settings and output

Default paths and settings are defined in [`src/config.ts`](src/config.ts). Edit that file to change them:

| Setting | Default | Purpose |
| --- | --- | --- |
| `configPath` | `config/devices.json` | Device list |
| `REQUEST_TIMEOUT` | `5000` ms | Maximum time to wait for each request |
| `FAILURE_THRESHOLD` | `3` | Consecutive failures before warning |
| `statusFilePath` | `logs/device-status.json` | Persisted failure counts |
| `logDirectory` | `logs/` | Daily JSON Lines logs |

Paths are based on the working directory from which the CLI is run; run it from the project directory to use the defaults.

## Example output after three consecutive runs

On the third run, each device that has failed all three checks produces a warning. The log confirmation is written to stdout; warnings are written to stderr. A terminal that displays both streams may show output like this:

```text
Logs saved successfully: 2026-12-21.jsonl
WARNING: https://httpbin.org/status/404 has failed 3 consecutive checks!
WARNING: https://httpbin.org/status/500 has failed 3 consecutive checks!
WARNING: https://httpbin.org/delay/10 has failed 3 consecutive checks!
WARNING: https://this-domain-should-not-exist-123456789.com has failed 3 consecutive checks!
WARNING: http://127.0.0.1:9999 has failed 3 consecutive checks!
```

Each log line is a JSON object with the endpoint (`host`), HTTP status (`statusCode`), and duration in milliseconds (`ms`):

```jsonl
{"host":"https://github.com","statusCode":200,"ms":288}
{"host":"https://example.invalid","statusCode":null,"ms":5001}
```

`statusCode` is `null` when no response is received, including a timeout or connection failure. HTTP statuses from 200 through 399 count as success; other statuses count as failures.

Failure counts are stored per URL. A successful check resets that URL's count to zero. Missing, malformed, or unreadable status data is reported as a warning and treated as empty state. State updates use an atomic file replacement, but simultaneous CLI runs are not locked and can overwrite one another's updates.

## Development

```bash
npm test
npm run check
npm run build
```

- `npm test` runs a local HTTP-server smoke test, isolated persistence tests, and device configuration tests.
- `npm run check` type-checks the project without emitting files.
- `npm run build` compiles TypeScript into `dist/`.

Tests use temporary files/directories and do not write to the project's device configuration, status file, or log directory.

## Project structure

```text
config/
  devices.json
src/
  config.ts
  index.ts
  schemas.ts
  services/
    deviceConfigService.ts
    failureTrackingService.ts
    logService.ts
    pingService.ts
test/
  deviceConfig.ts
  persistence.ts
  smoke.ts
  test.json
logs/
package.json
tsconfig.json
```
