import process from 'node:process';

export interface McpServerConfig {
  type: 'stdio';
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export const mcpServers: Record<string, McpServerConfig> = {
  github: {
    type: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    env: {
      GITHUB_PERSONAL_ACCESS_TOKEN: process.env.GITHUB_TOKEN || '',
    },
  },
  eslint: {
    type: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-eslint'],
  },
};