import Anthropic from '@anthropic-ai/sdk';
import type { MemoryStore } from '../memory/store.js';
import type { ActionExecutor } from '../actions/executor.js';

export interface MoltBotConfig {
  memory: MemoryStore;
  actions: ActionExecutor;
  modelId: string;
}

export class MoltBot {
  private client: Anthropic;
  private memory: MemoryStore;
  private actions: ActionExecutor;
  private modelId: string;
  private conversationHistory: Anthropic.MessageParam[] = [];

  constructor(config: MoltBotConfig) {
    this.client = new Anthropic();
    this.memory = config.memory;
    this.actions = config.actions;
    this.modelId = config.modelId;
  }

  async initialize(): Promise<void> {
    await this.memory.load();
    console.log('🧠 Memory loaded');
  }

  async chat(userMessage: string): Promise<string> {
    // Add user message to history
    this.conversationHistory.push({
      role: 'user',
      content: userMessage,
    });

    // Get relevant context from memory
    const context = await this.memory.getRelevantContext(userMessage);

    const systemPrompt = this.buildSystemPrompt(context);

    const response = await this.client.messages.create({
      model: this.modelId,
      max_tokens: 4096,
      system: systemPrompt,
      messages: this.conversationHistory,
    });

    const assistantMessage = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    // Add assistant response to history
    this.conversationHistory.push({
      role: 'assistant',
      content: assistantMessage,
    });

    // Store interaction in memory
    await this.memory.store({
      type: 'conversation',
      userMessage,
      assistantMessage,
      timestamp: new Date().toISOString(),
    });

    return assistantMessage;
  }

  private buildSystemPrompt(context: string): string {
    return `You are Molty, a helpful personal AI assistant (MoltBot). You run locally on the user's computer and can help them with various tasks.

Key traits:
- You have persistent memory and remember past conversations
- You can take actions on the user's computer when asked
- You're proactive and helpful
- You have a friendly lobster mascot personality

${context ? `\nRelevant context from memory:\n${context}` : ''}

Help the user with their request in a friendly, efficient manner.`;
  }
}
