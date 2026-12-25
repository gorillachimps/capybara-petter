// Things that only break once deployed: what link crawlers, Farcaster and browsers are handed.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { APP_URL, MILESTONES } from '../js/config.js';

const file = (path) => new URL(`../${path}`, import.meta.url);
const text = (path) => readFileSync(file(path), 'utf8');

test('the Farcaster manifest keeps to its limits and points at files that exist', () => {
  const { miniapp, accountAssociation } = JSON.parse(text('.well-known/farcaster.json'));
  assert.equal(JSON.parse(Buffer.from(accountAssociation.payload, 'base64url')).domain, new URL(APP_URL).hostname);
  const limits = { name: 32, subtitle: 30, tagline: 30, ogTitle: 30, description: 170, ogDescription: 100 };
  for (const [key, most] of Object.entries(limits)) assert.ok(miniapp[key].length <= most, `${key} is too long`);
  assert.ok(miniapp.tags.length <= 5 && miniapp.screenshotUrls.length <= 3);
  for (const url of [miniapp.iconUrl, miniapp.splashImageUrl, miniapp.heroImageUrl, miniapp.ogImageUrl, ...miniapp.screenshotUrls]) {
    assert.ok(url.startsWith(APP_URL) && existsSync(file(url.slice(APP_URL.length))), url);
  }
});

test('the embed in the page has a 3:2 picture', () => {
  const embed = JSON.parse(text('index.html').match(/name="fc:miniapp" content='([^']*)'/)[1]);
  const jpeg = readFileSync(file(embed.imageUrl.slice(APP_URL.length)));
  let at = 2; // step over the segments before the one with the size in it
  while (![0xc0, 0xc2].includes(jpeg[at + 1])) at += 2 + jpeg.readUInt16BE(at + 2);
  assert.equal(jpeg.readUInt16BE(at + 7) / jpeg.readUInt16BE(at + 5), 3 / 2);
});

test('everything the page refers to is in the repo, and nothing comes from a CDN', () => {
  const html = text('index.html');
  const local = [...html.matchAll(/(?:src|href|srcset)="([^"#]+)/g)].map(([, path]) => path).filter((path) => !path.startsWith('http'));
  for (const path of new Set(local)) assert.ok(existsSync(file(path)), path);
  assert.ok(!/<script[^>]+src="http/.test(html));
  assert.ok(![...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+>/g)].some(([tag]) => tag.includes('http')));
  const css = text('css/style.css');
  for (const [, path] of css.matchAll(/url\("\.\.\/([^"]+)"\)/g)) assert.ok(existsSync(file(path)), path);
  const sprite = text('img/onsen.svg');
  const icons = [...html.matchAll(/onsen\.svg#([\w-]+)/g), ...(text('js/app.js') + text('js/scene.js')).matchAll(/icon\('([\w-]+)'/g)];
  for (const id of [...icons.map(([, name]) => name), ...MILESTONES.map((_, i) => `stamp-${i + 1}`)]) assert.ok(sprite.includes(`id="${id}"`), id);
});

test('vendored SDKs are the published files', () => {
  const notes = text('vendor/README.md');
  for (const name of readdirSync(file('vendor')).filter((entry) => entry.endsWith('.js'))) {
    const hash = createHash('sha256').update(readFileSync(file(`vendor/${name}`))).digest('hex');
    assert.ok(notes.includes(name) && notes.includes(hash), name);
    assert.ok(text('js/wallet.js').includes(name) || text('js/farcaster.js').includes(name), `${name} is not used`);
  }
});
