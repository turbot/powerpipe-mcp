import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPowerpipeCommand } from '../dist/utils/powerpipe.js';
import { executeCommand, formatCommand } from '../dist/utils/command.js';
import { createStub } from './helpers.mjs';

describe('buildPowerpipeCommand', () => {
  test('builds a list command as separate arguments', () => {
    assert.deepEqual(
      buildPowerpipeCommand(['benchmark', 'list'], '/mods/aws', { output: 'json' }),
      ['powerpipe', 'benchmark', 'list', '--mod-location', '/mods/aws', '--output', 'json'],
    );
  });

  test('puts the qualified name after "--", as one argument', () => {
    const name = 'x; touch /tmp/MARKER #';
    assert.deepEqual(
      buildPowerpipeCommand(['control', 'run'], '/mods/aws', { output: 'json', qualifiedName: name }),
      ['powerpipe', 'control', 'run', '--mod-location', '/mods/aws', '--output', 'json', '--', name],
    );
  });

  test('keeps a mod location with spaces, quotes or $(...) as one argument', () => {
    const location = '/mods/my "mods" $(touch /tmp/MARKER) `id`';
    const argv = buildPowerpipeCommand(['mod', 'list'], location, { output: 'json' });
    assert.equal(argv[argv.indexOf('--mod-location') + 1], location);
  });

  test('adds no mod location, output or "--" when none is given', () => {
    assert.deepEqual(buildPowerpipeCommand(['--version'], ''), ['powerpipe', '--version']);
  });
});

describe('formatCommand', () => {
  test('shows plain arguments as they are', () => {
    assert.equal(
      formatCommand(['powerpipe', 'control', 'show', '--mod-location', '/mods/aws', '--output', 'json', '--', 'aws_compliance.control.foo']),
      'powerpipe control show --mod-location /mods/aws --output json -- aws_compliance.control.foo',
    );
  });

  test('quotes arguments that contain other characters', () => {
    assert.equal(formatCommand(['powerpipe', '/my mods', '']), 'powerpipe "/my mods" ""');
  });
});

describe('executeCommand', () => {
  let stub;
  let savedPath;

  before(() => {
    stub = createStub();
    savedPath = process.env.PATH;
    process.env.PATH = stub.path;
  });

  after(() => {
    process.env.PATH = savedPath;
    stub.cleanup();
  });

  test('passes shell metacharacters to the program as data, without a shell', () => {
    const value = `x; touch ${stub.marker} # $(touch ${stub.marker}) \`touch ${stub.marker}\``;
    const output = executeCommand(['powerpipe', 'control', 'show', '--', value]);
    assert.deepEqual(JSON.parse(output), ['control', 'show', '--', value]);
    assert.equal(fs.existsSync(stub.marker), false);
  });

  test('throws an error with stderr and the command when the program fails', () => {
    assert.throws(
      () => executeCommand(['powerpipe', 'control', 'show'], { env: { ...process.env, STUB_MODE: 'fail' } }),
      (error) => {
        assert.equal(error.stderr, 'stub failure');
        assert.equal(error.cmd, 'powerpipe control show');
        assert.equal(error.message, 'Error: stub failure\nCommand: powerpipe control show');
        return true;
      },
    );
  });

  test('throws a readable error when the program is not installed', () => {
    assert.throws(
      () => executeCommand(['powerpipe-mcp-test-missing-program', '--version']),
      (error) => {
        assert.equal(error.code, 'ENOENT');
        assert.match(error.message, /ENOENT/);
        assert.match(error.message, /Command: powerpipe-mcp-test-missing-program --version/);
        return true;
      },
    );
  });
});
