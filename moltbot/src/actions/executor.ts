import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface ActionResult {
  success: boolean;
  output?: string;
  error?: string;
}

export class ActionExecutor {
  private allowedCommands: Set<string>;

  constructor() {
    // Whitelist of safe commands
    this.allowedCommands = new Set([
      'ls',
      'pwd',
      'date',
      'whoami',
      'echo',
      'cat',
      'head',
      'tail',
      'wc',
      'grep',
      'find',
    ]);
  }

  async execute(command: string): Promise<ActionResult> {
    const baseCommand = command.split(' ')[0];

    if (!this.allowedCommands.has(baseCommand)) {
      return {
        success: false,
        error: `Command '${baseCommand}' is not in the allowed list. Allowed: ${[...this.allowedCommands].join(', ')}`,
      };
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 30000, // 30 second timeout
        maxBuffer: 1024 * 1024, // 1MB max output
      });

      return {
        success: true,
        output: stdout || stderr,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  addAllowedCommand(command: string): void {
    this.allowedCommands.add(command);
  }

  removeAllowedCommand(command: string): void {
    this.allowedCommands.delete(command);
  }
}
