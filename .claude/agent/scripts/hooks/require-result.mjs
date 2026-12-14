// Stop hook (agent pipeline only, see .claude/agent/ci-settings.json):
// keeps the orchestrator from ending the run before Phase 5 wrote .agent/run/result.json.
// Without it, an early stop (e.g. ending the turn to "wait" for subagents) silently ends the
// whole unattended run and finalize can only report "orchestrator did not write a result".
// Blocks at most MAX_BLOCKS times so a stuck run still terminates; finalize handles the rest.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const RUN_DIR = '.agent/run';
const RESULT_FILE = 'result.json';
const COUNTER_FILE = 'stop-blocks';
const MAX_BLOCKS = 3;

const REASON = [
  'The pipeline is not finished: .agent/run/result.json does not exist yet.',
  'Continue from the phase recorded in .agent/run/state.json. Do not end your turn to wait for subagents:',
  'delegate with run_in_background: false (parallel reviewers = several Agent calls in one message, all in the foreground).',
  'If you cannot continue, go to Phase 5 now and write result.json with status "blocked" and the reason.',
].join(' ');

const readStdin = async () => {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
};

try {
  await readStdin();
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const runDir = path.join(projectDir, RUN_DIR);

  // Fix mode (@claude comments) has no result.json by design.
  if (
    process.env.IS_PIPELINE === 'true' &&
    !existsSync(path.join(runDir, RESULT_FILE))
  ) {
    const counterPath = path.join(runDir, COUNTER_FILE);
    const blocks = existsSync(counterPath)
      ? Number(readFileSync(counterPath, 'utf8')) || 0
      : 0;

    if (blocks < MAX_BLOCKS) {
      mkdirSync(runDir, { recursive: true });
      writeFileSync(counterPath, String(blocks + 1));
      process.stdout.write(
        JSON.stringify({ decision: 'block', reason: REASON }),
      );
    }
  }
} catch {
  // Never break the run because of this hook: finalize reports a missing result anyway.
}
