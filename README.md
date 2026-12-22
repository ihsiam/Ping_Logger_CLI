# Ping Logger CLI

A small Node.js command-line tool that checks a list of URLs, records each HTTP status code and response time in a daily JSON Lines log, and warns when a device fails repeatedly.

## Features

- Reads devices from `config/devices.json` and skips invalid entries
- Checks all devices concurrently, with a 5-second timeout per request
- Appends one JSON object per line to `logs/YYYY-MM-DD.jsonl`
- Warns when a device fails 3 or more consecutive checks

## Requirements

- Node.js 18 or newer
- npm

## Getting Started

```bash
git clone https://github.com/ihsiam/Ping_Logger_CLI.git
cd Ping_Logger_CLI
npm install
npm start
```

## Testing

```bash
npm test
```

Runs the local-server smoke test in `test/smoke.js` for successful (200), server error (500), and refused connection cases, plus persistence checks in `test/persistence.js`. The persistence checks verify that failure tracking recovers from empty or malformed state files and that log entries are appended without removing existing entries.

## Configuration

Edit `config/devices.json`. Each device needs a `name` and an `http` or `https` URL:

```json
[
  { "name": "GitHub", "url": "https://github.com" },
  { "name": "Connection Failure", "url": "http://127.0.0.1:9999" }
]
```

## Example Output

Terminal output from the third consecutive run:

```text
Logs saved successfully: 2026-12-21.jsonl
WARNING: https://httpbin.org/status/404 has failed 3 consecutive checks!
WARNING: https://httpbin.org/status/500 has failed 3 consecutive checks!
WARNING: https://httpbin.org/delay/10 has failed 3 consecutive checks!
WARNING: https://this-domain-should-not-exist-123456789.com has failed 3 consecutive checks!
WARNING: http://127.0.0.1:9999 has failed 3 consecutive checks!
```

Each line in `logs/YYYY-MM-DD.jsonl` is an independent entry:

```jsonl
{"host":"https://github.com","statusCode":200,"ms":288}
{"host":"https://httpbin.org/status/500","statusCode":500,"ms":1579}
{"host":"https://httpbin.org/delay/10","statusCode":null,"ms":5002}
```

`statusCode` is `null` when no response was received, for example on a timeout, DNS failure or refused connection.

## Failure Tracking

A check succeeds when the status code is from 200 to 399. Failure counts are kept per URL in `logs/device-status.json` (not committed) and reset to 0 after a success. Missing, empty, malformed, or unreadable state is reported as a warning and treated as an empty state. State updates use a same-directory temporary file and rename.

Atomic replacement prevents a partially written state file, but concurrent runs are not locked. If two runs read the same state before either saves, the later save can overwrite the earlier one and lose failure-count updates. Avoid running multiple instances at the same time if accurate counts are required.

## Manual Test Checklist

| Scenario                          | Expected result                                  |
| --------------------------------- | ------------------------------------------------ |
| Reachable URL                     | Logged with status 200                           |
| HTTP 404 or 500                   | Logged with that status and counted as a failure |
| Request longer than 5 seconds     | Logged with `statusCode: null`                   |
| Same device fails 3 runs in a row | Warning printed                                  |
| Malformed URL in config           | Device skipped with a message                    |
| Invalid JSON in config            | Error message and exit code 1                    |

## Project Structure

```text
Ping_Logger_CLI/
├── config/devices.json
├── logs/
├── src/
│   ├── index.js
│   └── services/
├── test/
│   ├── persistence.js
│   ├── smoke.js
│   └── test.json
├── package.json
└── README.md
```

## Self-Evaluation — Ping Logger CLI

| Dimension                                | Score (1–4) | Evidence                                                                                                                                            |
| ---------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 Functionality                         | 3           | [Committed log](logs/2026-12-13.json), [failure tracking](src/services/failureTrackingService.js)                                                   |
| D2 Code Quality & Architecture           | 3           | [Service modules](src/services)                                                                                                                     |
| D3 Validation, Security & Error Handling | 3           | [Config validation](src/services/deviceConfigService.js), [timeouts](src/services/pingService.js)                                                   |
| D4 Developer Experience                  | 4           | [Getting Started](#getting-started), [`engines`](package.json)                                                                                      |
| D5 Testing & Observability               | 4           | [Smoke test](test/smoke.js), [example output](#example-output), [merged PRs](https://github.com/ihsiam/Ping_Logger_CLI/pulls?q=is%3Apr+is%3Amerged) |

**Total:** 17/20 (ship bar: 15, with no dimension below 3)

Reviewed by: self
Date: 2026-12-13
