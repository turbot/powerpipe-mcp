import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import AjvModule from 'ajv';
import { tools } from '../dist/tools/index.js';
import { ConfigurationService } from '../dist/services/config.js';
import { QUALIFIED_NAME_PATTERN } from '../dist/utils/powerpipe.js';
import { rejectedNames, createStub, validNames } from './helpers.mjs';

const Ajv = AjvModule.default || AjvModule;
const ajv = new Ajv();

const namedTools = Object.values(tools).filter(tool => tool.inputSchema.properties?.qualified_name);

test('the ten tools that take a qualified_name are the ones checked here', () => {
  assert.deepEqual(namedTools.map(tool => tool.name).sort(), [
    'powerpipe_benchmark_run',
    'powerpipe_benchmark_show',
    'powerpipe_control_run',
    'powerpipe_control_show',
    'powerpipe_dashboard_run',
    'powerpipe_dashboard_show',
    'powerpipe_detection_run',
    'powerpipe_detection_show',
    'powerpipe_query_show',
    'powerpipe_variable_show',
  ]);
});

describe('qualified_name schema', () => {
  for (const tool of namedTools) {
    describe(tool.name, () => {
      const validate = ajv.compile(tool.inputSchema);

      test('uses the shared qualified name pattern', () => {
        assert.equal(tool.inputSchema.properties.qualified_name.pattern, QUALIFIED_NAME_PATTERN);
      });

      test('accepts real qualified names', () => {
        for (const name of validNames) {
          assert.equal(validate({ qualified_name: name }), true, name);
        }
      });

      test('rejects names that are not resource names, and flags', () => {
        for (const value of rejectedNames('/tmp/MARKER')) {
          assert.equal(validate({ qualified_name: value }), false, JSON.stringify(value));
        }
      });
    });
  }
});

describe('tool handlers, called directly so the schema check is skipped', () => {
  let stub;
  let savedPath;
  let modDir;

  before(() => {
    stub = createStub();
    savedPath = process.env.PATH;
    process.env.PATH = stub.path;
    modDir = path.join(stub.dir, 'mod $(touch MARKER) `id`');
    fs.mkdirSync(modDir);
    assert.equal(ConfigurationService.getInstance().setModLocation(modDir).success, true);
  });

  after(() => {
    process.env.PATH = savedPath;
    delete process.env.STUB_MODE;
    stub.cleanup();
  });

  beforeEach(() => {
    delete process.env.STUB_MODE;
  });

  for (const tool of namedTools) {
    test(`${tool.name} passes an unchecked value to powerpipe as one argument`, async () => {
      const value = `x; touch ${stub.marker} #`;
      const before = stub.calls().length;
      await tool.handler({ qualified_name: value });
      const argv = stub.calls()[before];
      assert.deepEqual(argv.slice(-2), ['--', value]);
      assert.equal(argv[argv.indexOf('--mod-location') + 1], modDir);
      assert.equal(fs.existsSync(stub.marker), false);
      assert.equal(fs.existsSync(path.join(process.cwd(), 'MARKER')), false);
    });
  }

  test('control show returns the CLI output and the command it ran', async () => {
    const result = await tools.powerpipe_control_show.handler({ qualified_name: 'aws_compliance.control.foo' });
    const body = JSON.parse(result.content[0].text);
    assert.deepEqual(body.control, ['control', 'show', '--mod-location', modDir, '--output', 'json', '--', 'aws_compliance.control.foo']);
    assert.equal(body.debug.command, `powerpipe control show --mod-location ${JSON.stringify(modDir)} --output json -- aws_compliance.control.foo`);
  });

  test('dashboard run asks for pps output', async () => {
    const result = await tools.powerpipe_dashboard_run.handler({ qualified_name: 'aws_insights.dashboard.foo' });
    const body = JSON.parse(result.content[0].text);
    assert.deepEqual(body.result.slice(-4), ['--output', 'pps', '--', 'aws_insights.dashboard.foo']);
  });

  test('control run returns the JSON output when powerpipe exits 1 because a control alarmed', async () => {
    process.env.STUB_MODE = 'alarm';
    const result = await tools.powerpipe_control_run.handler({ qualified_name: 'aws_compliance.control.foo' });
    assert.equal(result.isError, undefined);
    const body = JSON.parse(result.content[0].text);
    assert.deepEqual(body.output.summary, { alarm: 1 });
  });

  test('control show reports stderr and the command when powerpipe fails', async () => {
    process.env.STUB_MODE = 'fail';
    const result = await tools.powerpipe_control_show.handler({ qualified_name: 'aws_compliance.control.foo' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Error: stub failure\nCommand: powerpipe control show /);
  });

  test('list tools run with no qualified name and no "--"', async () => {
    const before = stub.calls().length;
    await tools.powerpipe_benchmark_list.handler();
    assert.deepEqual(stub.calls()[before], ['benchmark', 'list', '--mod-location', modDir, '--output', 'json']);
  });
});
