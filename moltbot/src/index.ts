import 'dotenv/config';
import { MoltBot } from './agents/moltbot.js';
import { MemoryStore } from './memory/store.js';
import { ActionExecutor } from './actions/executor.js';

async function main() {
  console.log('🦞 Starting MoltBot...');

  const memory = new MemoryStore();
  const actions = new ActionExecutor();

  const bot = new MoltBot({
    memory,
    actions,
    modelId: process.env.MODEL_ID || 'claude-sonnet-4-20250514',
  });

  await bot.initialize();

  console.log('🦞 MoltBot is ready! Type your message:');

  // Simple REPL for testing
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const prompt = () => {
    rl.question('You: ', async (input) => {
      if (input.toLowerCase() === 'exit') {
        console.log('🦞 Goodbye!');
        rl.close();
        process.exit(0);
      }

      const response = await bot.chat(input);
      console.log(`\nMolty: ${response}\n`);
      prompt();
    });
  };

  prompt();
}

main().catch(console.error);
