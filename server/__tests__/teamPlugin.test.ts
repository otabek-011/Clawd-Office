import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { TEAM } from '../../core/src/team.js';
import { claudeProvider } from '../src/providers/index.js';
import { teamLaunch } from '../src/teamPlugin.js';
import { removeTempDir } from './helpers/removeTempDir.js';

let home: string;
beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-team-'));
});
afterEach(() => removeTempDir(home));

it('writes a sub-agent for every specialist, none for the lead', () => {
  const team = teamLaunch(0, home)!;
  expect(fs.readdirSync(path.join(team.pluginDir, 'agents')).sort()).toEqual(
    TEAM.slice(1)
      .map((m) => `${m.id}.md`)
      .sort(),
  );
  expect(fs.readFileSync(team.briefFile!, 'utf-8')).toContain('Bosh agent');
});

it("keeps the security specialist to the user's own targets, and off the files", () => {
  const { pluginDir } = teamLaunch(undefined, home)!;
  const agent = fs.readFileSync(path.join(pluginDir, 'agents', 'kiberxavfsizlik.md'), 'utf-8');
  expect(agent).toContain('disallowedTools: Edit, Write');
  expect(agent).toContain('do not send it a single request');
});

it('a launch carries the team and the brief; a sub-agent is shown by its name', () => {
  const team = teamLaunch(5, home)!;
  const { args } = claudeProvider.buildLaunchCommand!('s', home, {
    pluginDirs: [team.pluginDir],
    systemPromptFile: team.briefFile,
  });
  expect(args).toEqual(expect.arrayContaining(['--plugin-dir', team.pluginDir]));
  expect(args[args.indexOf('--append-system-prompt-file') + 1]).toBe(team.briefFile);
  expect(
    claudeProvider.formatToolStatus('Agent', {
      subagent_type: 'clawd:kiberxavfsizlik',
      description: 'Login sahifasini sinash',
    }),
  ).toBe('Subtask: Kiberxavfsizlik: Login sahifasini sinash');
});
