import type { PowerpipeTool } from "../types/index.js";
import { ConfigurationService } from "../services/config.js";
import { executeCommand, formatCommand, formatCommandError, formatResult } from "../utils/command.js";
import { buildPowerpipeCommand, getPowerpipeEnv, QUALIFIED_NAME_PATTERN } from "../utils/powerpipe.js";
import { logger } from "../services/logger.js";

interface QueryShowParams {
  qualified_name: string;
}

function validateParams(args: unknown): QueryShowParams {
  if (!args || typeof args !== 'object') {
    throw new Error('Arguments must be an object');
  }

  const params = args as Partial<QueryShowParams>;
  if (!params.qualified_name || typeof params.qualified_name !== 'string') {
    throw new Error('qualified_name is required and must be a string');
  }

  return params as QueryShowParams;
}

export const tool: PowerpipeTool = {
  name: "powerpipe_query_show",
  description: "Displays detailed information about a specific query, including its SQL implementation and documentation. Use this to understand how controls and detections evaluate your infrastructure.",
  inputSchema: {
    type: "object",
    properties: {
      qualified_name: {
        type: "string",
        pattern: QUALIFIED_NAME_PATTERN,
        description: "The qualified name of the query to show details for"
      }
    },
    required: ["qualified_name"],
    additionalProperties: false
  },
  handler: async (args: unknown) => {
    const params = validateParams(args);
    const config = ConfigurationService.getInstance();
    const modDirectory = config.getModLocation();
    const cmd = buildPowerpipeCommand(['query', 'show'], modDirectory, { output: 'json', qualifiedName: params.qualified_name });
    const env = getPowerpipeEnv(modDirectory);

    try {
      const output = executeCommand(cmd, { env });
      const query = JSON.parse(output);
      return formatResult({ query }, formatCommand(cmd));
    } catch (error) {
      return formatCommandError(error, formatCommand(cmd));
    }
  }
}; 