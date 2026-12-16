#!/usr/bin/env node

import { ConfigurationService } from "./services/config.js";
import { Logger } from "./services/logger.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { ServerCapabilities } from "@modelcontextprotocol/sdk/types.js";
import { setupTools, tools } from "./tools/index.js";
import { setupPromptHandlers, promptCapabilities } from "./prompts/index.js";
import { setupResourceHandlers, resources } from "./resources/index.js";
import { setupResourceTemplates, resourceTemplates } from "./resourceTemplates/index.js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const logger = new Logger();

// Read package.json for server metadata
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));

// Initialize configuration
const config = ConfigurationService.getInstance();
config.parseCommandLineArgs(process.argv);

// Server info sent to clients. Held in a variable because the SDK's `Implementation` type
// no longer lists `vendor` and `homepage`; they are still sent, as before.
const serverInfo = {
  name: "powerpipe",
  version: packageJson.version,
  description: packageJson.description,
  vendor: packageJson.author,
  homepage: packageJson.homepage,
};

// Capabilities sent to clients. The server has always listed its tools, prompts and resources
// here rather than the SDK's `{ listChanged?: boolean }` shape; the cast keeps that payload as it was.
const capabilities = {
  tools,
  prompts: promptCapabilities.prompts,
  resources,
  resourceTemplates
} as unknown as ServerCapabilities;

// Create MCP server
const server = new Server(
  serverInfo,
  { capabilities }
);

// Set up handlers
setupTools(server);
setupPromptHandlers(server);
setupResourceHandlers(server);
setupResourceTemplates(server);

// Start server
async function startServer() {
  try {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    logger.info("MCP server started successfully");
  } catch (error: unknown) {
    logger.error(`Failed to start server: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

startServer();
