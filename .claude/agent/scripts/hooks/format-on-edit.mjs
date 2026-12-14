// PostToolUse hook (agent pipeline only, see .claude/agent/ci-settings.json):
// formats a TypeScript file under src/ with Prettier right after an agent edits it,
// so formatting never costs a CI-gate iteration. Never blocks the agent.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const FORMATTED_ROOT = 'src';
const FORMATTED_EXTENSION = '.ts';

const readStdin = async () => {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
};

try {
  const payload = JSON.parse(await readStdin());
  const filePath = payload?.tool_input?.file_path;
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

  if (typeof filePath === 'string') {
    const relativePath = path.relative(projectDir, path.resolve(projectDir, filePath));
    const isInsideRoot = relativePath.split(path.sep)[0] === FORMATTED_ROOT;

    if (isInsideRoot && path.extname(relativePath) === FORMATTED_EXTENSION) {
      const require = createRequire(path.join(projectDir, 'package.json'));
      const prettierDir = path.dirname(require.resolve('prettier/package.json'));
      const prettierBin = path.join(prettierDir, 'bin', 'prettier.cjs');

      execFileSync(process.execPath, [prettierBin, '--write', '--log-level', 'warn', relativePath], {
        cwd: projectDir,
        stdio: 'ignore',
      });
    }
  }
} catch {
  // Formatting is best effort: the CI gate catches whatever this misses.
}
