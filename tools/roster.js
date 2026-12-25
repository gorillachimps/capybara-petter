// npm run roster: brings the list of known petters in js/config.js up to the newest block, so that first-time
// visitors have less of the event log to search.

import { readFile, writeFile } from 'node:fs/promises';
import { readPlayers, scanForPlayers } from '../js/base.js';
import { ROSTER } from '../js/config.js';
import { standings } from '../js/ranking.js';

const known = new Set(ROSTER.addresses);
const block = await scanForPlayers({
  since: ROSTER.block,
  stop(addresses) {
    addresses.forEach((address) => known.add(address));
    return false;
  },
});

const { total, ranked, unlisted } = standings(await readPlayers([...known]));
if (unlisted) throw new Error(`${unlisted} of ${total} pets are unaccounted for. Try again.`);

const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const list = ranked.map(({ address }) => `    '${address}',`).join('\n');
const config = new URL('../js/config.js', import.meta.url);
const source = await readFile(config, 'utf8');
await writeFile(config, source.replace(
  /export const ROSTER = \{[\s\S]*?\n\};/,
  `export const ROSTER = {\n  block: ${block}, // ${today}\n  addresses: [\n${list}\n  ],\n};`,
));
console.log(`${ranked.length} petters and ${total} pets up to block ${block}, ${ranked.length - ROSTER.addresses.length} of them new.`);
