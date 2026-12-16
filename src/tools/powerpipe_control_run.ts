import type { PowerpipeTool } from "../types/index.js";
import { ConfigurationService } from "../services/config.js";
import { executeCommand, formatCommand, formatResult } from "../utils/command.js";
import { buildPowerpipeCommand, getPowerpipeEnv, QUALIFIED_NAME_PATTERN } from "../utils/powerpipe.js";
import { handlePowerpipeRunOutput } from "../utils/powerpipe_run.js";
import { logger } from "../services/logger.js";

interface ControlRunParams {
  qualified_name: string;
}

function validateParams(args: unknown): ControlRunParams {
  if (!args || typeof args !== 'object') {
    throw new Error('Arguments must be an object');
  }

  const params = args as Partial<ControlRunParams>;
  if (!params.qualified_name || typeof params.qualified_name !== 'string') {
    throw new Error('qualified_name is required and must be a string');
  }

  return params as ControlRunParams;
}

export const tool: PowerpipeTool = {
  name: "powerpipe_control_run",
  description: "Executes a specific control to evaluate your infrastructure against a single compliance requirement. Use control show first to understand what will be evaluated.",
  inputSchema: {
    type: "object",
    properties: {
      qualified_name: {
        type: "string",
        pattern: QUALIFIED_NAME_PATTERN,
        description: "The qualified name of the control to run"
      }
    },
    required: ["qualified_name"],
    additionalProperties: false
  },
  handler: async (args: unknown) => {
    const params = validateParams(args);
    const config = ConfigurationService.getInstance();
    const modDirectory = config.getModLocation();
    const cmd = buildPowerpipeCommand(['control', 'run'], modDirectory, { output: 'json', qualifiedName: params.qualified_name });
    const env = getPowerpipeEnv(modDirectory);

    try {
      const output = executeCommand(cmd, { env });
      const result = JSON.parse(output);
      return formatResult({ result }, formatCommand(cmd));
    } catch (error) {
      return handlePowerpipeRunOutput(error, formatCommand(cmd));
    }
  }
}; 