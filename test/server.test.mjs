// Serves the real tool handlers over an in-memory MCP connection, so an SDK upgrade that breaks
// listing or calling a tool fails here. No `powerpipe` CLI runs: the tools called below do not shell out.
// Run through `npm test`, which builds first (the test imports from dist/).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { setupTools, tools } from "../dist/tools/index.js";

let client;
let server;

before(async () => {
  server = new Server({ name: "powerpipe", version: "0.0.0-test" }, { capabilities: { tools: {} } });
  setupTools(server);
  client = new Client({ name: "test-client", version: "0.0.0" });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

after(async () => {
  await client.close();
  await server.close();
});

const textOf = (result) => result.content.map((c) => c.text).join("\n");

test("lists every tool with its schema and no handler", async () => {
  const { tools: listed } = await client.listTools();
  assert.equal(listed.length, Object.keys(tools).length);
  assert.deepEqual(listed.map((t) => t.name).sort(), Object.keys(tools).sort());
  for (const t of listed) {
    assert.equal(t.inputSchema.type, "object", `${t.name} keeps its input schema`);
    assert.equal("handler" in t, false, `${t.name} leaks no handler to clients`);
  }
});

test("calls a tool and returns its result", async () => {
  const dir = mkdtempSync(join(tmpdir(), "powerpipe-mcp-test-"));
  try {
    const set = await client.callTool({ name: "powerpipe_mod_location", arguments: { location: dir } });
    assert.notEqual(set.isError, true);
    const got = await client.callTool({ name: "powerpipe_mod_location", arguments: {} });
    assert.notEqual(got.isError, true);
    assert.equal(JSON.parse(textOf(got)).location, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects arguments that break the tool's schema", async () => {
  const result = await client.callTool({ name: "powerpipe_mod_location", arguments: { location: 42, bogus: true } });
  assert.equal(result.isError, true);
  assert.match(textOf(result), /Unexpected field: bogus|location must be a string/);
});

test("reports an unknown tool as an error result", async () => {
  const result = await client.callTool({ name: "powerpipe_no_such_tool", arguments: {} });
  assert.equal(result.isError, true);
  assert.match(textOf(result), /Unknown tool: powerpipe_no_such_tool/);
});
