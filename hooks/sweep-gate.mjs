// In a Figma project (one with docs/design/), stop the agent once if a view or stylesheet changed
// since the last clean sweep from 1920px to 320px. It compares file times, so edits made by any
// tool or shell command count. Limit: a clean sweep of any one page covers every change before it.
//   SessionStart: remember when the session began.
//   PostToolUse (Bash): a full clean sweep moves that time forward.
//   Stop: block if anything under resources/views or resources/css is newer.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const project = process.env.CLAUDE_PROJECT_DIR || input.cwd;
const marker = join(tmpdir(), `figma-to-web-sweep-${String(input.session_id).replace(/[^\w-]/g, '')}`);
const remember = () => writeFileSync(marker, '');

function fullCleanSweep(stdout = '') {
  try {
    const result = JSON.parse(stdout.slice(stdout.indexOf('{'), stdout.lastIndexOf('}') + 1));
    return result.clean === true && Math.min(...result.tested) <= 320 && Math.max(...result.tested) >= 1920;
  } catch {
    return false;
  }
}

// Directories are checked too, so that deleting a file counts.
function changedSince(time) {
  return ['resources/views', 'resources/css']
    .map((dir) => join(project, dir))
    .filter(existsSync)
    .some((dir) => [dir, ...readdirSync(dir, { recursive: true }).map((file) => join(dir, file))].some((path) => statSync(path).mtimeMs > time));
}

if (input.hook_event_name === 'SessionStart') {
  if (!existsSync(marker)) remember(); // resume and compaction keep the earlier time
} else if (input.hook_event_name === 'PostToolUse') {
  if (/figma-check\.mjs["']?\s+sweep\b/.test(input.tool_input.command) && fullCleanSweep(input.tool_response?.stdout)) remember();
} else if (!input.stop_hook_active && existsSync(join(project, 'docs/design'))) {
  if (!existsSync(marker)) remember();
  else if (changedSince(statSync(marker).mtimeMs)) {
    remember();
    console.log(
      JSON.stringify({
        decision: 'block',
        reason:
          'Views or CSS changed without a clean responsive sweep since. Run figma-check.mjs sweep (1920px down to 320px) on a page that renders them and fix what it reports. If the app cannot run, say the sweep was not run.',
      }),
    );
  }
}
