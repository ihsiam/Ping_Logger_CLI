# Ping Logger CLI

Ping Logger CLI performs one monitoring pass over a configured list of HTTP and
HTTPS endpoints. It records each response and its duration, keeps consecutive
failure counts between runs, and reports when a device reaches the configured
failure threshold.

## Prerequisites

- Node.js 18 or newer (the application uses Node's built-in `fetch`).
- npm, normally included with Node.js.

## Installation

From the project directory:

```bash
npm ci
cp .env.example .env
```

Edit `.env` if you want to change the defaults. The real `.env` file is ignored
by Git. The default device list is `config/devices.json`.

## Environment configuration

An optional `.env` file in the current working directory is loaded at startup.
Variables already set in the process environment take precedence over values in
that file. Relative paths are resolved from the current working directory.

| Variable | Default | Purpose and validation |
| --- | --- | --- |
| `REQUEST_TIMEOUT` | `5000` | Maximum wait for each endpoint's response headers, in milliseconds. Must be greater than zero and no greater than `2147483647` (Node.js timer limit). |
| `FAILURE_THRESHOLD` | `3` | Consecutive failed checks before a warning is printed. Must be a positive safe integer. |
| `CONFIG_PATH` | `config/devices.json` | Path to the JSON device list. |
| `STATUS_FILE_PATH` | `logs/device-status.json` | Path to persisted consecutive-failure counts. |
| `LOG_DIRECTORY` | `logs` | Directory for daily JSON Lines logs. |

Path variables cannot be empty or whitespace-only. Invalid environment values
are printed as a configuration error and stop the application with exit code 1.

## Device configuration

The configured JSON file must contain a non-empty array. Each device must have
exactly these fields:

```json
[
  { "name": "GitHub", "url": "https://github.com" },
  { "name": "Local service", "url": "http://127.0.0.1:8080/health" }
]
```

`name` must be a non-empty string. `url` must be a valid HTTP or HTTPS URL.
Invalid entries are reported and skipped; if no valid devices remain, the run
stops with an error. A missing file, invalid JSON, or a top-level value other
than a non-empty array also stops the run. Extra device fields are rejected.

## Monitoring behavior

The CLI sends one GET request per device, concurrently. The request timeout
aborts requests that do not receive response headers in time. Redirects are
not followed: the status from the configured endpoint's original response is
recorded. Any HTTP status from 200 through 399 is considered up; all other
HTTP statuses and requests that receive no response are considered failures.

Requests without an HTTP response have a `null` status and an `error` value.
Timeouts are recorded as `timeout`; when available, underlying network error
codes such as `ECONNREFUSED` and `ENOTFOUND` are recorded. Other fetch failures
are recorded as `network_error`. Response bodies are canceled after response
headers are captured.

## Logging

Logs are appended to one file per local calendar day in `LOG_DIRECTORY`, named
`YYYY-MM-DD.jsonl`. Every line is a JSON object. New entries contain:

| Field | Meaning |
| --- | --- |
| `host` | Configured endpoint URL. |
| `name` | Configured device name. |
| `statusCode` | HTTP status, or `null` when no response was received. |
| `ms` | Elapsed request time in milliseconds. |
| `timestamp` | Check start time in ISO 8601 UTC format. |
| `error` | Failure reason, present only when no HTTP response was received. |

Older log entries without `name` or `timestamp` remain compatible. A successful
log write prints the destination file name; logging errors are reported and
cause the run to exit unsuccessfully.

## State management

`STATUS_FILE_PATH` stores a JSON object mapping each endpoint URL to its
consecutive failure count. A successful status resets that endpoint's count to
zero. Missing state starts empty. Empty, malformed, unreadable, or
schema-invalid state is reported as a warning and treated as empty state;
failure counts must be non-negative integers.

State updates are written to a unique temporary file in the destination
directory, flushed, and renamed over the previous state file. Failed writes
attempt to close and remove the temporary file while preserving the original
error. If state cannot be saved, a warning is printed and monitoring continues
without persisted state. Concurrent CLI runs are not locked and may overwrite
each other's updates.

## Development and tests

```bash
npm run dev
npm test
npm run check
npm run build
```

- `npm run dev` runs the TypeScript application using `tsx`.
- `npm test` runs the local HTTP smoke test and tests for persistence,
  configuration, validation, error utilities, and monitoring behavior. Tests
  use temporary files and a local HTTP server; they do not depend on external
  internet services or write to the configured log and state files.
- `npm run check` type-checks the project without emitting files.
- `npm run build` compiles the project to `dist/`.

## Production

Build while development dependencies are installed, then install only runtime
dependencies and start the compiled application:

```bash
npm ci
npm run build
npm ci --omit=dev
npm start
```

The production entry point is `dist/src/index.js`. Production startup uses
Node.js directly and does not require `tsx` or the TypeScript compiler.
`dotenv` and `zod` are runtime dependencies, so environment loading and
validation are available in production.

## Project layout

- `src/config.ts` loads and validates environment configuration.
- `src/services/` contains device configuration, HTTP monitoring, failure
  tracking, and log persistence.
- `src/schemas.ts` defines runtime validation for devices, logs, and state.
- `src/utils/` contains shared error and monitoring helpers.
- `test/` contains local smoke and unit-style tests.
- `config/devices.json` is the default device list; `logs/` contains daily
  logs and the default runtime state file.
