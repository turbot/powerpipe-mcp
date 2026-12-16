import type { PowerpipeTool } from "../types/index.js";
import { ConfigurationService } from "../services/config.js";
import { executeCommand, formatCommand, formatCommandError, formatResult } from "../utils/command.js";
import { buildPowerpipeCommand, getPowerpipeEnv } from "../utils/powerpipe.js";
import { logger } from "../services/logger.js";

interface Control {
  title: string;
  qualified_name: string;
  documentation: string;
  tags: Record<string, string>;
}

function parseControls(output: string): Control[] {
  const rawControls = JSON.parse(output);
  if (!Array.isArray(rawControls)) {
    throw new Error('Expected array output from Powerpipe CLI');
  }

  // Filter to only include specified fields
  return rawControls.map(control => ({
    title: control.title || '',
    qualified_name: control.qualified_name || '',
    documentation: control.documentation || '',
    tags: typeof control.tags === 'object' && control.tags !== null ? control.tags : {}
  }));
}

export const tool: PowerpipeTool = {
  name: "powerpipe_control_list",
  description: "Lists all available controls in your configured mod directory. Use this to discover individual compliance requirements and get their qualified names. Each control represents a specific compliance requirement that can be evaluated.",
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false
  },
  handler: async () => {
    const config = ConfigurationService.getInstance();
    const modDirectory = config.getModLocation();
    const cmd = buildPowerpipeCommand(['control', 'list'], modDirectory, { output: 'json' });
    const env = getPowerpipeEnv(modDirectory);

    try {
      const output = executeCommand(cmd, { env });
      const controls = parseControls(output);
      return formatResult({ controls }, formatCommand(cmd));
    } catch (error) {
      return formatCommandError(error, formatCommand(cmd));
    }
  }
}; 