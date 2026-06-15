# google-news-cli

A lightweight command-line utility to search and read stories from Google News directly in your terminal. 

Written in pure Node.js with zero external dependencies.

## Features

- **Interactive Dashboard**: A terminal-based UI to browse top stories, select topics, and run custom queries.
- **Direct CLI Options**: Run queries and topics directly using terminal flags.
- **Browser Integration**: Select any story index to open the article page in your default web browser.
- **No Dependencies**: Uses standard Node.js libraries and a custom regex-based parser, making it fast and secure.

## Installation

To run it globally:

```bash
# Link the binary locally
npm link

# Run from anywhere
google-news
```

## Usage

### Interactive Mode
Launch the interactive dashboard:
```bash
node news.js
```

### CLI Mode
Fetch news directly using flags:
```bash
# Get top stories (default)
node news.js

# Search for specific terms
node news.js --search "cybersecurity"

# Fetch a specific category topic
node news.js --topic technology

# Limit results count (default: 10, max: 30)
node news.js --topic business --limit 5
```

### Options

| Option | Flag | Description |
|---|---|---|
| `-s, --search` | `<query>` | Search Google News for matching terms. |
| `-t, --topic` | `<name>` | Retrieve articles for a specific topic (world, nation, business, technology, entertainment, sports, science, health). |
| `-l, --limit` | `<number>` | Limit output result count (default: 10, max: 30). |
| `-h, --help` | | Show help menu. |
