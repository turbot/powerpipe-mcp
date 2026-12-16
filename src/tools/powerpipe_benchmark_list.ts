import type { PowerpipeTool } from "../types/index.js";
import { ConfigurationService } from "../services/config.js";
import { executeCommand, formatCommand, formatCommandError, formatResult } from "../utils/command.js";
import { buildPowerpipeCommand, getPowerpipeEnv } from "../utils/powerpipe.js";
import { logger } from "../services/logger.js";

interface Benchmark {
  title: string;
  qualified_name: string;
  documentation: string;
  tags: Record<string, string>;
}

function parseBenchmarks(output: string): Benchmark[] {
  const rawBenchmarks = JSON.parse(output);
  if (!Array.isArray(rawBenchmarks)) {
    throw new Error('Expected array output from Powerpipe CLI');
  }

  // Filter to only include specified fields
  return rawBenchmarks.map(benchmark => ({
    title: benchmark.title || '',
    qualified_name: benchmark.qualified_name || '',
    documentation: benchmark.documentation || '',
    tags: typeof benchmark.tags === 'object' && benchmark.tags !== null ? benchmark.tags : {}
  }));
}

export const tool: PowerpipeTool = {
  name: "powerpipe_benchmark_list",
  description: "Lists all available compliance benchmarks in your configured mod directory. Use this as your starting point to discover which compliance frameworks are available and get their qualified names. Each benchmark represents a complete compliance framework or standard.",
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false
  },
  handler: async () => {
    const config = ConfigurationService.getInstance();
    const modDirectory = config.getModLocation();
    const cmd = buildPowerpipeCommand(['benchmark', 'list'], modDirectory, { output: 'json' });
    const env = getPowerpipeEnv(modDirectory);

    try {
      const output = executeCommand(cmd, { env });
      const benchmarks = parseBenchmarks(output);
      return formatResult({ benchmarks }, formatCommand(cmd));
    } catch (error) {
      return formatCommandError(error, formatCommand(cmd));
    }
  }
}; 