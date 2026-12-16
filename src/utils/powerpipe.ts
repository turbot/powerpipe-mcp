import path from 'path';

/**
 * Pattern for a resource qualified name, e.g. aws_compliance.benchmark.cis_v300.
 * It allows no whitespace and no leading "-", so a name can never become a CLI flag.
 */
export const QUALIFIED_NAME_PATTERN = "^[A-Za-z_][A-Za-z0-9_.-]*$";

/**
 * Constructs the argument list for a Powerpipe CLI call. executeCommand runs it without a shell.
 * @param command The subcommand words (e.g. ['benchmark', 'list'], ['control', 'run'])
 * @param modLocation The mod location directory
 * @param options Output format, and the qualified name of the resource to act on
 * @returns The program name followed by its arguments
 */
export function buildPowerpipeCommand(command: string[], modLocation: string, options: { output?: string; qualifiedName?: string } = {}): string[] {
  const argv = ['powerpipe', ...command];

  // Add mod location if provided
  if (modLocation) {
    argv.push('--mod-location', modLocation);
  }

  // Add output format if specified
  if (options.output) {
    argv.push('--output', options.output);
  }

  // "--" ends flag parsing, so the CLI always reads the name as a name
  if (options.qualifiedName) {
    argv.push('--', options.qualifiedName);
  }

  return argv;
}

/**
 * Gets the environment variables for Powerpipe CLI execution
 * @param modLocation The mod location directory
 * @returns Environment variables object
 */
export function getPowerpipeEnv(modLocation: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    POWERPIPE_MOD_LOCATION: modLocation,
    // Disable automatic update checking
    POWERPIPE_UPDATE_CHECK: 'false',
  };
} 