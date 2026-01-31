# MoltBot

A personal AI assistant that runs locally and can take actions on your computer.

Inspired by the viral [MoltBot](https://molt.bot/) project (formerly Clawdbot) by Peter Steinberger.

## Features

- **Persistent Memory**: Remembers your conversations and preferences
- **Local Execution**: Runs on your own hardware for privacy
- **Action Execution**: Can run commands on your computer (with safety restrictions)
- **Claude Integration**: Powered by Anthropic's Claude API

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy the environment file and add your API key:
   ```bash
   cp .env.example .env
   # Edit .env and add your ANTHROPIC_API_KEY
   ```

3. Build and run:
   ```bash
   npm run build
   npm start
   ```

   Or for development:
   ```bash
   npm run dev
   ```

## Project Structure

```
moltbot/
├── src/
│   ├── agents/       # AI agent logic
│   │   └── moltbot.ts
│   ├── memory/       # Persistent memory storage
│   │   └── store.ts
│   ├── actions/      # Command execution
│   │   └── executor.ts
│   ├── integrations/ # Messaging app integrations (future)
│   └── index.ts      # Entry point
├── config/           # Configuration files
├── scripts/          # Utility scripts
└── data/             # Memory storage (gitignored)
```

## Usage

Start the bot and type your messages:

```
You: What's the current directory?
Molty: I can help you check that! The current directory is /home/user/moltbot.

You: Remember that my favorite color is blue
Molty: Got it! I'll remember that your favorite color is blue.

You: exit
```

## Security

The action executor has a whitelist of allowed commands for safety. By default, only safe read-only commands are permitted.

## License

MIT
