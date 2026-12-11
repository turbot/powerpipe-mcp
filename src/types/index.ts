import type { Tool } from "@modelcontextprotocol/sdk/types.js";

export enum PromptName {
  LIST_MODS = "list_mods",
}

export interface ModInfo {
  name: string;
  version: string;
  description: string | null;
  path: string;
}

export interface QueryResult {
  content: { type: string; text: string }[];
  isError: boolean;
} 

/**
 * A Powerpipe tool: the MCP tool definition the server lists, plus the handler it runs.
 * The SDK's own `Tool` type no longer allows extra properties, so `handler` is added here.
 */
export type PowerpipeTool = Tool & {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (args: any) => Promise<unknown>;
};
