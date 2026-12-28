// Checks that the plugin's files agree with each other and that the hooks behave. Run: npm test
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));

const markdown = readdirSync(root, { recursive: true })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => file.endsWith('.md') && !/(^|\/)(node_modules|tmp)\/|^docs\/superpowers\//.test(file));

for (const file of markdown) {
  const text = read(file);
  for (const [pattern, why] of [
    [/file:\/\/\/|~\/\.agents|\b[dD]:[\\/]/, 'a path from one machine'],
    [/docs\/design\/<screen>\.md/, 'the old spec path'],
    [/docs\/design\/reference/, 'the old reference image path'],
    [/node scripts\/figma-check/, 'a script path that does not exist in a Laravel project'],
  ]) {
    assert.ok(!pattern.test(text), `${file} contains ${why}: ${text.match(pattern)?.[0]}`);
  }
  // Vendored reference files may link to examples; the plugin's own files must resolve.
  for (const [, target] of text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
    if (/^[a-z]+:/i.test(target) || file.startsWith('.agents/skills/')) continue;
    assert.ok(existsSync(join(root, dirname(file), target)), `${file} links to missing ${target}`);
  }
}

assert.equal(read('AGENT.md'), read('AGENTS.md'), 'AGENT.md and AGENTS.md differ');
for (const file of ['CLAUDE.md', 'GEMINI.md']) assert.match(read(file), /^@AGENTS\.md$/m);

const versions = [
  json('plugin.json').version,
  json('.claude-plugin/plugin.json').version,
  json('.claude-plugin/marketplace.json').plugins[0].version,
];
assert.equal(new Set(versions).size, 1, `manifest versions differ: ${versions}`);
for (const file of ['.mcp.json', '.agents/mcp_config.json', '.agents/skills.json', 'skills-lock.json']) json(file);
// Claude Code cannot expand one ${...} form in .mcp.json both as a plugin and from a clone, so the launcher reads the variable itself.
assert.doesNotMatch(read('.mcp.json'), /\$\{/);
for (const path of json('plugin.json').skills) assert.ok(existsSync(join(root, path)), path);
assert.doesNotMatch(read('.agents/skills/pixel-perfect-ui/SKILL.md'), /mcp0_|Next\.js|AUTO-TRIGGER/);

// Every hook command points at a file that exists.
for (const groups of Object.values(json('hooks/hooks.json').hooks)) {
  for (const hook of groups.flatMap((group) => group.hooks)) {
    const script = hook.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)/)[1];
    assert.ok(existsSync(join(root, script)), script);
  }
}

const temp = mkdtempSync(join(tmpdir(), 'figma-plugin-'));
const hook = (name, input, project = temp) => {
  const out = execFileSync(process.execPath, [join(root, 'hooks', name)], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: project, TMPDIR: temp, TEMP: temp },
  });
  return out ? JSON.parse(out) : null;
};

try {
  // Figma guard: reading passes, writing and unknown tools ask.
  const guard = (tool) => hook('guard-figma.mjs', { tool_name: `mcp__plugin_figma-to-web_figwright__${tool}` });
  for (const tool of ['ping', 'get_design_context', 'save_screenshots', 'design_diff', 'use_file']) {
    assert.equal(guard(tool), null, tool);
  }
  for (const tool of ['set_fills', 'delete_nodes', 'batch', 'navigate_to_page', 'a_tool_added_later']) {
    assert.equal(guard(tool).hookSpecificOutput.permissionDecision, 'ask', tool);
  }
  const matcher = new RegExp(`^(?:${json('hooks/hooks.json').hooks.PreToolUse[0].matcher})$`);
  assert.match('mcp__plugin_figma-to-web_figwright__set_fills', matcher);
  assert.match('mcp__figwright__set_fills', matcher);
  assert.doesNotMatch('mcp__Figma__use_figma', matcher);

  // Sweep gate. File times are set by hand so the test does not depend on clock granularity.
  mkdirSync(join(temp, 'docs/design'), { recursive: true });
  const gate = (input, project) => hook('sweep-gate.mjs', { session_id: 's1', ...input }, project);
  let clock = Date.now() / 1000;
  const change = (path, project = temp) => {
    const file = join(project, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, 'x'); // however it was written: no tool hook involved
    clock += 10;
    utimesSync(file, clock, clock);
    for (let dir = dirname(file); dir !== project; dir = dirname(dir)) utimesSync(dir, clock, clock);
  };
  const seen = () => utimesSync(join(temp, 'figma-to-web-sweep-s1'), clock + 1, clock + 1);
  const sweep = (result, command = 'node "/p/scripts/figma-check.mjs" sweep --url http://x') => {
    gate({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command }, tool_response: { stdout: JSON.stringify(result, null, 2) } });
    if (result.clean && result.tested.length > 1) seen(); // stands in for real time passing
  };
  const stop = (extra, project) => gate({ hook_event_name: 'Stop', stop_hook_active: false, ...extra }, project);
  const full = { tested: [1920, 1000, 320], clean: true, problems: [] };

  gate({ hook_event_name: 'SessionStart' });
  seen();
  assert.equal(stop(), null, 'nothing changed');
  change('app/Models/User.php');
  assert.equal(stop(), null, 'not a view or stylesheet');
  change('resources/views/screens/a.blade.php');
  assert.equal(stop().decision, 'block');
  seen();
  assert.equal(stop(), null, 'blocks once per change');
  change('resources/css/a.css');
  sweep(full);
  assert.equal(stop(), null, 'a full clean sweep clears it');
  change('resources/css/a.css');
  sweep({ ...full, tested: [600] });
  assert.equal(stop().decision, 'block', 'a partial sweep does not count');
  change('resources/css/a.css');
  sweep({ ...full, clean: false });
  assert.equal(stop().decision, 'block', 'a failing sweep does not count');
  change('resources/css/a.css');
  assert.equal(stop({ stop_hook_active: true }), null, 'never loops');

  const other = join(temp, 'not-figma');
  change('resources/css/a.css', other);
  assert.equal(stop({}, other), null, 'projects without docs/design are left alone');

  console.log(`plugin checks passed (${relative(root, fileURLToPath(import.meta.url))})`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
