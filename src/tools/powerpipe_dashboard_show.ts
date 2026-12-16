import type { PowerpipeTool } from "../types/index.js";
import { ConfigurationService } from "../services/config.js";
import { executeCommand, formatCommand, formatCommandError, formatResult } from "../utils/command.js";
import { buildPowerpipeCommand, getPowerpipeEnv, QUALIFIED_NAME_PATTERN } from "../utils/powerpipe.js";
import { logger } from "../services/logger.js";

interface DashboardShowParams {
  qualified_name: string;
}

function validateParams(args: unknown): DashboardShowParams {
  if (!args || typeof args !== 'object') {
    throw new Error('Arguments must be an object');
  }

  const params = args as Partial<DashboardShowParams>;
  if (!params.qualified_name || typeof params.qualified_name !== 'string') {
    throw new Error('qualified_name is required and must be a string');
  }

  return params as DashboardShowParams;
}

export const tool: PowerpipeTool = {
  name: "powerpipe_dashboard_show",
  description: "Displays detailed information about a specific dashboard, including its components and structure. Use this to understand what insights a dashboard provides before running it.",
  inputSchema: {
    type: "object",
    properties: {
      qualified_name: {
        type: "string",
        pattern: QUALIFIED_NAME_PATTERN,
        description: "The qualified name of the dashboard to show details for"
      }
    },
    required: ["qualified_name"],
    additionalProperties: false
  },
  handler: async (args: unknown) => {
    const params = validateParams(args);
    const config = ConfigurationService.getInstance();
    const modDirectory = config.getModLocation();
    const cmd = buildPowerpipeCommand(['dashboard', 'show'], modDirectory, { output: 'json', qualifiedName: params.qualified_name });
    const env = getPowerpipeEnv(modDirectory);

    try {
      const output = executeCommand(cmd, { env });
      const dashboard = JSON.parse(output);
      return formatResult({ dashboard }, formatCommand(cmd));
    } catch (error) {
      return formatCommandError(error, formatCommand(cmd));
    }
  }
}; 