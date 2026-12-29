/**
 * The office's team on disk, for the sessions the office launches alone: a
 * Claude Code plugin folder with one sub-agent per specialist, and each
 * member's brief for a session that is that member. Written under
 * ~/.pixel-agents/clawd-team/ on every launch, so it is always this build's;
 * nothing is installed into ~/.claude.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type { Directory } from '../../core/src/messages.js';
import { LEAD_PALETTE, memberBrief, TEAM, TEAM_PLUGIN } from '../../core/src/team.js';
import { PIXEL_AGENTS_DIR } from './constants.js';

const FOLDER = 'clawd-team';

export interface TeamLaunch {
  /** The plugin folder with the specialists. */
  pluginDir: string;
  /** The brief of the member this session is; absent for a character that is none. */
  briefFile?: string;
}

function writeIfChanged(file: string, text: string): void {
  try {
    if (fs.readFileSync(file, 'utf-8') === text) return;
  } catch {
    // Not there yet.
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf-8');
}

/** Who a launch with no character picked is: the lead, or (undefined) one of the
 *  characters its Directory was given. */
export function leadUnlessDefaults(
  directory: Pick<Directory, 'characters'> | undefined,
): number | undefined {
  return directory?.characters?.length ? undefined : LEAD_PALETTE;
}

/** Write the team and say what a launch as `palette` is given; undefined when it can't be. */
export function teamLaunch(
  palette: number | undefined,
  home: string = os.homedir(),
): TeamLaunch | undefined {
  const dir = path.join(home, PIXEL_AGENTS_DIR, FOLDER);
  try {
    writeIfChanged(
      path.join(dir, '.claude-plugin', 'plugin.json'),
      `${JSON.stringify(
        { name: TEAM_PLUGIN, description: "Clawd Office's team of specialists", version: '1.0.0' },
        null,
        2,
      )}\n`,
    );
    TEAM.forEach((member, i) => {
      writeIfChanged(
        path.join(dir, 'briefs', `${member.id}.md`),
        `${memberBrief(member, false)}\n`,
      );
      if (i === LEAD_PALETTE) return;
      const front = [
        `name: ${member.id}`,
        `description: ${JSON.stringify(member.when)}`,
        ...(member.readOnly ? ['disallowedTools: Edit, Write, NotebookEdit'] : []),
      ];
      writeIfChanged(
        path.join(dir, 'agents', `${member.id}.md`),
        `---\n${front.join('\n')}\n---\n\n${memberBrief(member, true)}\n`,
      );
    });
  } catch (err) {
    console.error('[Clawd Office] Team: could not be written:', err);
    return undefined;
  }
  const member = palette === undefined ? undefined : TEAM[palette];
  return {
    pluginDir: dir,
    ...(member ? { briefFile: path.join(dir, 'briefs', `${member.id}.md`) } : {}),
  };
}
