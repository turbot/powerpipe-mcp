import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const modelPath = path.join(root, 'THREAT-MODEL.md');

function readSources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return readSources(full);
    return entry.name.endsWith('.ts') ? [fs.readFileSync(full, 'utf8')] : [];
  });
}

describe('THREAT-MODEL.md', () => {
  test('exists at the repo root and names each trust boundary', () => {
    assert.ok(fs.existsSync(modelPath), 'THREAT-MODEL.md is missing from the repo root');
    const text = fs.readFileSync(modelPath, 'utf8');
    for (const heading of [
      '## Assets',
      '## Who reaches the code',
      '## Boundaries and their controls',
      '### 1. Tool arguments to the CLI',
      '### 2. The mod location',
      '### 3. CLI output and fetched documents returned to the model',
      '### 4. The documentation fetch',
      '### 5. The release workflows',
    ]) {
      assert.ok(text.includes(heading), `missing heading: ${heading}`);
    }
  });

  test('every control it cites still exists in the code', () => {
    const text = fs.readFileSync(modelPath, 'utf8');

    // A cited file path must exist.
    const files = [...text.matchAll(/`((?:src|\.github)\/[^`]+)`/g)].map(m => m[1]);
    assert.ok(files.length > 0, 'cites no files');
    for (const file of files) {
      assert.ok(fs.existsSync(path.join(root, file)), `cited file is gone: ${file}`);
    }

    // A cited control must still be in the source.
    const source = readSources(path.join(root, 'src')).join('\n');
    for (const symbol of [
      'setupTools',
      'QUALIFIED_NAME_PATTERN',
      'buildPowerpipeCommand',
      'getPowerpipeEnv',
      'executeCommand',
      'execFileSync',
      'setModLocation',
      'validateParams',
      'AVAILABLE_ELEMENTS',
      'additionalProperties: false',
      'raw.githubusercontent.com',
    ]) {
      assert.ok(text.includes(symbol), `the model no longer cites ${symbol}`);
      assert.ok(source.includes(symbol), `${symbol} is cited in THREAT-MODEL.md but is not in src/`);
    }
  });
});
