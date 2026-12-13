// Check discovery from the checkout, without requiring an editor or a running Pana.
import { existsSync, readFileSync, readlinkSync, readdirSync } from 'node:fs';

const required = [
  'ask-pana',
  'build-trick',
  'codebase-design',
  'domain-modeling',
  'grill-with-docs',
  'grilling',
  'implement',
  'open-pana',
  'pr',
  'retro',
  'tdd',
  'to-spec',
  'to-tickets',
  'trick-review',
  'writing-for-agents',
];
const root = '.agents/skills';
const installed = existsSync(root)
  ? readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  : [];
const missing = required.filter((name) => !installed.includes(name));
if (missing.length) throw new Error(`Missing Pana skills: ${missing.join(', ')}`);

for (const name of installed) {
  const dir = `${root}/${name}`;
  const text = readFileSync(`${dir}/SKILL.md`, 'utf8');
  const header = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  if (header?.match(/^name: (.+)$/m)?.[1] !== name || !/^description: \S/m.test(header)) {
    throw new Error(`Check the name and description in ${dir}/SKILL.md`);
  }
  if (readlinkSync(`.claude/skills/${name}`) !== `../../${dir}`) {
    throw new Error(`Incorrect Claude Code link for ${name}`);
  }
  if (/^disable-model-invocation: true$/m.test(header)) {
    const policy = readFileSync(`${dir}/agents/openai.yaml`, 'utf8');
    if (!/^ +allow_implicit_invocation: false$/m.test(policy)) {
      throw new Error(`Expected explicit invocation for ${name} in Codex`);
    }
  }
}
if (!existsSync('AGENTS.md') || !readFileSync('CLAUDE.md', 'utf8').includes('@AGENTS.md')) {
  throw new Error('Claude Code and Codex must share AGENTS.md');
}
console.log(`Checked ${installed.length} shared skills and Claude Code links.`);
