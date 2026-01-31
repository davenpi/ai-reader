import * as fs from 'fs/promises';
import * as path from 'path';

export interface MemoryEntry {
  type: string;
  timestamp: string;
  [key: string]: unknown;
}

export class MemoryStore {
  private memoryPath: string;
  private entries: MemoryEntry[] = [];

  constructor(memoryPath?: string) {
    this.memoryPath = memoryPath || process.env.MEMORY_PATH || './data/memory';
  }

  async load(): Promise<void> {
    try {
      await fs.mkdir(this.memoryPath, { recursive: true });

      const memoryFile = path.join(this.memoryPath, 'conversations.json');
      const data = await fs.readFile(memoryFile, 'utf-8');
      this.entries = JSON.parse(data);
    } catch {
      // No existing memory file, start fresh
      this.entries = [];
    }
  }

  async store(entry: MemoryEntry): Promise<void> {
    this.entries.push(entry);

    // Keep only last 1000 entries
    if (this.entries.length > 1000) {
      this.entries = this.entries.slice(-1000);
    }

    await this.save();
  }

  async getRelevantContext(query: string): Promise<string> {
    // Simple relevance: return recent conversations
    // In production, you'd use embeddings/vector search
    const recentEntries = this.entries
      .filter((e) => e.type === 'conversation')
      .slice(-5);

    if (recentEntries.length === 0) {
      return '';
    }

    return recentEntries
      .map((e) => `User: ${e.userMessage}\nAssistant: ${e.assistantMessage}`)
      .join('\n\n');
  }

  private async save(): Promise<void> {
    const memoryFile = path.join(this.memoryPath, 'conversations.json');
    await fs.writeFile(memoryFile, JSON.stringify(this.entries, null, 2));
  }
}
