import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { rejectedNames, createStub } from './helpers.mjs';

const serverPath = fileURLToPath(new URL('../dist/index.js', import.meta.url));

const namedTools = [
  'powerpipe_benchmark_show', 'powerpipe_benchmark_run',
  'powerpipe_control_show', 'powerpipe_control_run',
  'powerpipe_detection_show', 'powerpipe_detection_run',
  'powerpipe_dashboard_show', 'powerpipe_dashboard_run',
  'powerpipe_query_show', 'powerpipe_variable_show',
];

// Runs the built server as an MCP client would: a child process over stdio.
describe('MCP server over stdio', () => {
  let stub;
  let modDir;
  let client;

  before(async () => {
    stub = createStub();
    modDir = path.join(stub.dir, 'mod');
    fs.mkdirSync(modDir);
    client = new Client({ name: 'powerpipe-mcp-test', version: '0.0.0' });
    await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: [serverPath, modDir],
      cwd: stub.dir,
      env: { ...process.env, PATH: stub.path, POWERPIPE_MCP_LOG_LEVEL: 'silent' },
      stderr: 'ignore',
    }));
  });

  after(async () => {
    await client?.close();
    stub.cleanup();
  });

  for (const name of namedTools) {
    test(`${name} rejects names that are not resource names, and flags, before powerpipe runs`, async () => {
      for (const value of rejectedNames(stub.marker)) {
        const result = await client.callTool({ name, arguments: { qualified_name: value } });
        assert.equal(result.isError, true, JSON.stringify(value));
        assert.match(result.content[0].text, /qualified_name/);
      }
      assert.equal(fs.existsSync(stub.marker), false);
      assert.equal(fs.existsSync(path.join(stub.dir, 'MARKER')), false);
      assert.deepEqual(stub.calls(), []);
    });
  }

  test('control show runs powerpipe with the name as one argument after "--"', async () => {
    const result = await client.callTool({ name: 'powerpipe_control_show', arguments: { qualified_name: 'aws_compliance.control.foo' } });
    assert.equal(result.isError, undefined);
    assert.deepEqual(JSON.parse(result.content[0].text).control, [
      'control', 'show', '--mod-location', modDir, '--output', 'json', '--', 'aws_compliance.control.foo',
    ]);
  });

  test('a mod location with special characters reaches powerpipe as one argument', async () => {
    // The server runs in stub.dir, so a relative "touch MARKER" would create stub.dir/MARKER.
    const oddDir = path.join(stub.dir, 'odd$(touch MARKER)');
    fs.mkdirSync(oddDir);
    const set = await client.callTool({ name: 'powerpipe_mod_location', arguments: { location: oddDir } });
    assert.equal(set.isError, undefined);
    const result = await client.callTool({ name: 'powerpipe_mod_list', arguments: {} });
    assert.equal(result.isError, undefined);
    assert.deepEqual(stub.calls().at(-1), ['mod', 'list', '--mod-location', oddDir, '--output', 'json']);
    assert.equal(fs.existsSync(path.join(stub.dir, 'MARKER')), false);
  });
});
