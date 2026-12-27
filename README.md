# Ping Logger CLI

Ping Logger CLI checks a configured list of HTTP and HTTPS endpoints, records their response status and duration, and tracks consecutive failures.

## Requirements

- Node.js 18 or newer
- npm

## Installation

Run these commands from the project directory:

```bash
npm ci
cp .env.example .env
```

The CLI reads devices from `config/devices.json` by default. For each device, it makes an HTTP request, then:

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

## Environment configuration

Configuration is read from the environment; an optional `.env` file in the working directory is loaded automatically. Environment variables take precedence over these defaults:

| Variable | Default | Purpose |
| --- | --- | --- |
| `REQUEST_TIMEOUT` | `5000` | Maximum time to wait for each request, in milliseconds; must be positive |
| `FAILURE_THRESHOLD` | `3` | Consecutive failures before warning; must be a positive integer |
| `CONFIG_PATH` | `config/devices.json` | Device list path |
| `STATUS_FILE_PATH` | `logs/device-status.json` | Persisted failure counts path |
| `LOG_DIRECTORY` | `logs` | Directory for daily JSON Lines logs |

Path values must not be empty or whitespace-only. Relative paths are resolved from the working directory. Invalid values stop startup with an actionable configuration error. Copy `.env.example` to `.env` and edit the values there, or set variables in the shell. The real `.env` file is excluded from Git.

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

Each log line is a JSON object with the endpoint URL (`host`), configured device name (`name`), HTTP status (`statusCode`), duration in milliseconds (`ms`), and the check start time (`timestamp`):

```jsonl
{"host":"https://github.com","name":"GitHub","statusCode":200,"ms":288,"timestamp":"2026-12-21T12:00:00.000Z"}
{"host":"https://example.invalid","name":"Unavailable service","statusCode":null,"ms":5001,"timestamp":"2026-12-21T12:00:05.000Z","error":"timeout"}
```

`statusCode` is `null` when no HTTP response is received. Those entries include an `error` value such as `timeout`, `ECONNREFUSED`, `ENOTFOUND`, or `network_error`; HTTP responses do not include an error value. Requests do not follow redirects, so the configured URL's original 3xx response is recorded. HTTP statuses from 200 through 399 count as success; other statuses count as failures. Historical log lines without `name` or `timestamp` remain valid; new entries always include both.

Failure counts are stored per URL. A successful check resets that URL's count to zero. Missing, malformed, or unreadable status data is reported as a warning and treated as empty state. State updates use an atomic file replacement, but simultaneous CLI runs are not locked and can overwrite one another's updates.

## Development

```bash
npm run dev
npm test
npm run check
```

- `npm run dev` runs the TypeScript source with `tsx` (a development dependency).
- `npm test` runs a local HTTP-server smoke test, isolated persistence tests, device configuration and environment configuration tests, plus error utility and monitoring-rule tests.
- `npm run check` type-checks the project without emitting files.

Tests use temporary files/directories and do not write to the project's device configuration, status file, or log directory.

## Production build and execution

Compile the TypeScript source with the development dependencies installed:

```bash
npm ci
npm run build
```

The build writes the application entry point to `dist/src/index.js`. To run with production dependencies only:

```bash
npm ci --omit=dev
npm start
```

`npm start` runs the compiled JavaScript with Node.js; it does not require `tsx` or the TypeScript compiler. `dotenv` is a production dependency so `.env` loading also works in production.

## Project structure

```text
.env.example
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
  config.ts
  deviceConfig.ts
  persistence.ts
  smoke.ts
  test.json
logs/
package.json
tsconfig.json
```
