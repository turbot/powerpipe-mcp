import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { logger } from '../dist/services/logger.js';

// Keep test output clean: the code under test logs every failed command.
logger.configure({ level: 'silent' });

// Names that are not resource names: shell syntax, spaces, flags and the empty
// string. Each one must be rejected by the input schema.
export function rejectedNames(marker) {
  return [
    `x; touch ${marker} #`,
    `x && touch ${marker}`,
    `x | touch ${marker}`,
    `$(touch ${marker})`,
    `\`touch ${marker}\``,
    `x\ntouch ${marker}`,
    '--share',
    '--export=/tmp/out.json',
    '-h',
    'a b',
    '',
  ];
}

// Real qualified names, sampled from the AWS Compliance, AWS Thrifty and
// AWS CloudTrail Log Detections mods. Each one must be accepted.
export const validNames = [
  'aws_compliance.benchmark.cis_v300',
  'aws_compliance.benchmark.nist_800_53_rev_5_ra_1',
  'aws_compliance.control.rds_db_instance_backup_enabled',
  'aws_compliance.query.vpc_security_group_remote_administration',
  'aws_compliance.var.lambda_latest_runtimes',
  'aws_cloudtrail_log_detections.detection.config_rule_deleted',
  'aws_cloudtrail_log_detections.dashboard.activity_dashboard',
  'benchmark.cis_v300',
  'my-mod.control.check-1',
];

/**
 * Creates a temporary directory with a fake "powerpipe" program in it.
 * The fake writes its arguments, one JSON array per call, to the log file.
 * STUB_MODE selects what it does next:
 *   json  (default) print the arguments as JSON and exit 0
 *   alarm print JSON and exit 1, as "powerpipe control run" does when a control alarms
 *   fail  print an error to stderr and exit 2
 * The fake uses no other program, so it cannot call itself through PATH.
 */
export function createStub() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'powerpipe-mcp-test-'));
  const binDir = path.join(dir, 'bin');
  fs.mkdirSync(binDir);
  const log = path.join(dir, 'calls.log');
  const stub = path.join(binDir, 'powerpipe');
  fs.writeFileSync(stub, `#!${process.execPath}
const fs = require('node:fs');
const argv = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(argv) + '\\n');
const mode = process.env.STUB_MODE || 'json';
if (mode === 'alarm') {
  process.stdout.write(JSON.stringify({ argv, summary: { alarm: 1 } }));
  process.exit(1);
}
if (mode === 'fail') {
  process.stderr.write('stub failure');
  process.exit(2);
}
process.stdout.write(JSON.stringify(argv));
`, { mode: 0o755 });

  return {
    dir,
    binDir,
    marker: path.join(dir, 'MARKER'),
    path: `${binDir}${path.delimiter}${process.env.PATH}`,
    calls() {
      if (!fs.existsSync(log)) return [];
      return fs.readFileSync(log, 'utf-8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    },
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
