# Ping Logger CLI

A lightweight Node.js command-line application that monitors the availability of configured devices and URLs by sending HTTP requests and recording their response status and response time.

## Overview

Ping Logger CLI is designed to provide a simple way to monitor multiple devices or web services. It collects health-check results and stores them in timestamped JSON log files for historical tracking and troubleshooting.

## Planned Features

- Read device URLs from a JSON configuration file.
- Check multiple devices using HTTP requests.
- Measure individual request response times.
- Handle request timeouts and connection failures.
- Record HTTP status codes and response times.
- Generate daily JSON log files.
- Track consecutive device failures.

## Project Structure

```text
Ping_Logger_CLI/
├── src/
│   ├── index.js
│   ├── services/
│   └── utils/
├── config/
│   └── devices.json
├── logs/
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

## Requirements

- Node.js
- npm

## Getting Started

Clone the repository:

```bash
git clone https://github.com/ihsiam/Ping_Logger_CLI.git
```

Navigate to the project directory:

```bash
cd Ping_Logger_CLI
```

Install dependencies:

```bash
npm install
```

## Usage

Usage instructions will be added as the application functionality is implemented.

## Logging

The application will generate daily JSON log files inside the `logs/` directory.

Each polling result will contain:

- `host`: Device URL or hostname.
- `statusCode`: HTTP response status code.
- `ms`: Request duration in milliseconds.
