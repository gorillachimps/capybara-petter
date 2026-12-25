import { APP_URL, CONTRACT, EXPLORER, FN, MILESTONES, NAME_BYTES, STORE } from './config.js';
import { encodeString, utf8 } from './abi.js';
import { icon, make } from './dom.js';
import { buzz, cast, farcaster, openLink } from './farcaster.js';
import { findNewcomers, petters, refresh } from './petters.js';
import { splitLabel } from './ranking.js';
import { prepare, raiseCurtain, reward } from './scene.js';
import { pat, prime, soundOn, toggleSound } from './sound.js';
import { load, save } from './storage.js';
import { getStreak, keepStreak } from './streak.js';
import { account, connect, coinbaseProvider, disconnect, isRejection, onAccount, reconnect, send, wallets } from './wallet.js';

const $ = (id) => document.getElementById(id);
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** One line of feedback under the button, optionally with a link to the transaction. */
function say(text, hash) {
  const link = hash && make('a', { href: `${EXPLORER}/tx/${hash}`, target: '_blank', rel: 'noopener', textContent: 'See it on Basescan' });
  $('status').replaceChildren(text, ...(link ? [' ', link] : []));
}

// ---- Showing the petters ---------------------------------------------------------------------

const BATHERS = ['heart', 'laugh', 'hat']; // who is in the water, best first
const TALLEST = 8;

/** The yuzu on a bather's head: one per pet while there are few, then in proportion to the leader. */
function pile(count, most) {
  const height = most <= TALLEST ? count : Math.max(1, Math.round((count / most) * TALLEST));
  const yuzu = Array.from({ length: height }, (_, i) => {
    const one = icon('yuzu');
    one.style.setProperty('--i', i);
    one.style.setProperty('--nudge', [0, 7, -5, 4, -8, 6, -3, 5][i]);
    return one;
  });
  const element = make('span', { className: 'pile' }, ...yuzu);
  element.style.setProperty('--n', height);
  return element;
}

/** A name that is set smaller the longer it is, with the ending of a Basename small and free to go on a new line. */
function nameTag({ address, label }) {
  const [name, ending] = splitLabel(label);
  const who = make('span', { className: 'who', title: address },
    make('bdi', {}, name, make('wbr'), make('small', { textContent: ending })));
  const longest = Math.max(name.length / 2 + 1, ending.length * 0.8, ...name.split(' ').map((word) => word.length));
  who.style.setProperty('--letters', name.length + ending.length * 0.8 + (address === account?.address ? 5 : 0));
  who.style.setProperty('--longest', longest); // has to fit on one line
  return who;
}

function rowFor(player, index) {
  const row = make('li', { className: 'row' },
    make('span', { className: 'pos', textContent: player.rank }),
    nameTag(player),
    make('span', { className: 'has' }, make('b', { textContent: player.count.toLocaleString('en-US') }), player.count === 1 ? ' pet' : ' pets'));
  row.classList.toggle('me', player.address === account?.address);
  if (BATHERS[index]) {
    const bather = make('span', { className: `bather ${BATHERS[index]}` },
      pile(player.count, petters.ranked[0].count),
      make('span', { className: 'face' }),
      icon('ring', 'ring'));
    bather.setAttribute('aria-hidden', 'true');
    row.classList.add('bathing');
    row.append(bather);
  }
  return row;
}

let rowsShown = '';
function showPetters() {
  const { total, ranked } = petters;
  const count = total.toLocaleString('en-US');
  if (!busyPetting && $('total').textContent !== count) $('total').textContent = count; // it is read out whenever it is written

  const [top] = ranked;
  $('top-now').replaceChildren(...(top ? ['Top petter: ', make('bdi', { textContent: top.label })] : ['No Top Petter yet']));
  if (!ranked.length) $('sum').textContent = 'Nobody has petted the capybara yet. Go first.';
  else if (ranked.length === 1) $('sum').textContent = `One petter so far, with ${plural(total, 'pet')}.`;
  else $('sum').textContent = `${ranked.length.toLocaleString('en-US')} petters, ${plural(total, 'pet')} between them.`;

  const shown = ranked.slice(0, 20);
  const now = JSON.stringify([shown, account?.address]);
  if (now !== rowsShown) $('rows').replaceChildren(...shown.map(rowFor)); // leave the bathers bobbing in peace otherwise
  rowsShown = now;
  showMe();
}

function standing(me) {
  if (!me?.rank) return 'Your first pet puts you on the board.';
  if (me === petters.ranked[0]) return 'You are the Top Petter. The capybara knows it, too.';
  const above = petters.ranked.filter(({ count }) => count > me.count).at(-1);
  if (!above) return `Level with ${petters.ranked[0].label}. One more pet makes you the Top Petter.`;
  return `${plural(above.count - me.count, 'pet')} behind ${above.label}.`;
}

let profile; // the Farcaster user, inside a Farcaster app
farcaster.then((host) => { profile = host?.user; });
let stampsShown = {}; // so that only a newly earned stamp comes down with a thump

function showMe() {
  const { me } = petters;
  const here = Boolean(account);
  const label = (me?.name ? me.label : profile?.displayName) || me?.label || `${account?.address.slice(0, 6)}…${account?.address.slice(-4)}`;
  const face = here && /^https:/.test(profile?.pfpUrl) ? [make('img', { src: profile.pfpUrl, alt: '' })] : [];
  $('account').replaceChildren(...face, here ? label : 'Connect wallet');
  $('you-connect').hidden = here;
  $('you-body').hidden = !here;

  const count = here ? me?.count ?? 0 : 0;
  const earned = MILESTONES.filter((goal) => goal <= count).length;
  const fresh = here && stampsShown.address === account.address && earned > stampsShown.earned;
  if (!here || me) stampsShown = { address: account?.address, earned };
  $('stamps').replaceChildren(...MILESTONES.map((goal, i) => {
    const stamp = make('li', { className: i < earned ? (fresh && i === earned - 1 ? 'stamped fresh' : 'stamped') : '' }, icon(`stamp-${i + 1}`), goal.toLocaleString('en-US'));
    stamp.append(make('span', { className: 'vh', textContent: ` ${goal === 1 ? 'pet' : 'pets'}, ${i < earned ? 'stamped' : 'not yet'}` }));
    return stamp;
  }));
  const next = MILESTONES.find((goal) => goal > count);
  $('stamp-note').textContent = !here
    ? 'A stamp for your first pet, then at 10, 50, 100, 500 and 1,000.'
    : next
      ? `Next stamp at ${plural(next, 'pet')}. ${(next - count).toLocaleString('en-US')} to go.`
      : 'A full card. The capybara has never been this relaxed.';
  if (!here) {
    $('you-sum').textContent = 'Connect a wallet to see your pets, pick a name and start a streak.';
    return;
  }
  $('you-sum').textContent = me ? standing(me) : 'Looking you up…';
  $('mine').textContent = count.toLocaleString('en-US');
  $('rank').textContent = me?.rank ? `#${me.rank}` : '–';
  $('streak').textContent = getStreak(account.address).length;
  if (me && document.activeElement !== $('name')) $('name').placeholder = me.name || 'Yuzu';
  $('name-save').textContent = me?.name ? 'Rename' : 'Save name';
}

const update = () => refresh(account?.address, showPetters);

// ---- Petting ---------------------------------------------------------------------------------

let busyPetting = false;

function busy(button, label) {
  button.dataset.label ??= button.textContent;
  button.setAttribute('aria-busy', String(Boolean(label)));
  button.textContent = label ?? button.dataset.label;
  if (!label) delete button.dataset.label;
}

/** Runs one transaction from button press to outcome. Resolves to true once it is confirmed. */
async function transact(button, data, words) {
  if (busyPetting) return false;
  if (!account) {
    openWallets();
    return false;
  }
  busyPetting = true;
  busy(button, 'Check your wallet');
  say('');
  try {
    const { ok, hash } = await send(data, (sentHash) => {
      busy(button, words.sent);
      say('On its way to Base.', sentHash);
    });
    if (ok) say(words.done, hash);
    else if (ok === null) say('Base is taking its time. It will show up here once it lands.', hash);
    else say('That transaction failed, so nothing changed.', hash);
    return ok === true;
  } catch (error) {
    say(isRejection(error) ? words.cancelled : `That didn't work: ${error?.shortMessage ?? error?.message ?? 'unknown error'}`);
    return false;
  } finally {
    busyPetting = false;
    busy(button);
  }
}

$('beat').addEventListener('click', async () => {
  prime();
  const before = petters.total ?? 0;
  const landed = await transact($('beat'), FN.pet, {
    sent: 'Petting…',
    done: 'Pet counted.',
    cancelled: 'No pet this time.',
  });
  if (!landed) return;
  busyPetting = true; // the count waits for the yuzu
  keepStreak(account.address);
  for (let tries = 0; tries < 3 && petters.total <= before; tries++) { // another RPC node can be a block behind
    if (tries) await new Promise((resolve) => setTimeout(resolve, 1000));
    await refresh(account?.address, () => {}).catch(() => {});
  }
  petters.total = Math.max(petters.total, before + 1);
  await reward().catch(console.warn); // it counts, whatever becomes of the yuzu
  buzz();
  busyPetting = false;
  showPetters();
  offerToAdd();
});

let toldOnce = false;
$('capybara').addEventListener('pleased', () => {
  if (toldOnce || busyPetting || $('status').textContent) return;
  toldOnce = true;
  say('It likes that. Only the big button counts, though.');
});

/** Asks once, after a first pet, whether to keep the app in Farcaster. */
async function offerToAdd() {
  const host = await farcaster;
  if (!host || load(STORE.prompted)) return;
  save(STORE.prompted, '1');
  host.sdk.actions.addMiniApp().catch(() => {});
}

// ---- Naming ----------------------------------------------------------------------------------

const nameHelp = $('name-help').textContent;
$('name').addEventListener('input', () => {
  const size = utf8($('name').value.trim()).length;
  const over = size > NAME_BYTES;
  $('name-help').textContent = over ? `Too long by ${plural(size - NAME_BYTES, 'byte')}.` : nameHelp;
  $('name-help').classList.toggle('over', over);
  $('name').setAttribute('aria-invalid', String(over));
});

$('name-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = $('name').value.trim();
  if (!name || utf8(name).length > NAME_BYTES) {
    $('name').focus();
    return;
  }
  const saved = await transact($('name-save'), FN.setName + encodeString(name), {
    sent: 'Saving…',
    done: `The capybara knows you as ${name}.`,
    cancelled: 'Name left as it was.',
  });
  if (!saved) return;
  $('name').value = '';
  update();
});

// ---- Wallets ---------------------------------------------------------------------------------

const dialog = $('wallets');
if (!('closedBy' in dialog)) dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

async function openWallets() {
  $('wallet-status').textContent = '';
  dialog.showModal();
  const list = await wallets();
  if (list.some(({ id }) => id === 'coinbase')) coinbaseProvider().catch(() => {}); // ready before the tap, or browsers block its window
  $('wallet-list').replaceChildren(...list.map((wallet) => {
    const text = make('span', {}, wallet.name, ...(wallet.hint ? [make('small', { textContent: wallet.hint })] : []));
    const button = make('button', { type: 'button' }, ...(wallet.icon ? [make('img', { src: wallet.icon, alt: '' })] : []), text);
    button.addEventListener('click', () => choose(wallet));
    return make('li', {}, button);
  }));
}

async function choose(wallet) {
  $('wallet-status').textContent = `Waiting for ${wallet.name}…`;
  try {
    await connect(wallet);
    dialog.close();
    say('Connected. Go on, give it a pet.');
  } catch (error) {
    $('wallet-status').textContent = isRejection(error) ? 'No wallet connected.' : `That didn't work: ${error?.message ?? 'unknown error'}`;
  }
}

$('you-connect').addEventListener('click', openWallets);
$('account').addEventListener('click', () => {
  if (!account) openWallets();
  else $('account-menu').showPopover();
});
$('copy-address').addEventListener('click', () => copy(account.address, $('copy-address')));
$('disconnect').addEventListener('click', () => {
  $('account-menu').hidePopover();
  disconnect();
  say('');
});

onAccount(() => {
  petters.me = undefined;
  if (petters.total !== null) showPetters();
  else showMe();
  update().catch(() => {});
});

const note = $('note').textContent;
onAccount(async (connected) => {
  const { sponsored } = (await connected?.extras) ?? {};
  if (connected === account) $('note').textContent = sponsored ? 'Each pet is one Base transaction, and the gas is taken care of.' : note;
});

// ---- The rest --------------------------------------------------------------------------------

async function copy(text, button) {
  const label = button.textContent;
  await navigator.clipboard.writeText(text);
  button.textContent = 'Copied';
  setTimeout(() => { button.textContent = label; }, 1500);
}
$('copy-contract').addEventListener('click', () => copy(CONTRACT, $('copy-contract')));

const showSound = (on) => $('sound').setAttribute('aria-pressed', String(on));
showSound(soundOn);
$('sound').addEventListener('click', () => {
  showSound(toggleSound());
  pat(0.4);
});

function boast() {
  const count = petters.me?.count;
  return count
    ? `I've petted the capybara ${plural(count, 'time')} on Capybara Petter. It could use another hand.`
    : 'Capybara Petter: pet the capybara onchain, become the Top Petter.';
}
$('share-fc').addEventListener('click', () => cast(boast(), APP_URL));
$('share-x').addEventListener('click', () => openLink(`https://x.com/intent/post?${new URLSearchParams({ text: boast(), url: APP_URL })}`));

// Day and night follow the device until someone picks one.
const { theme } = window;
function showTheme(name) {
  theme.root.dataset.theme = name;
  $('theme').setAttribute('aria-pressed', String(name === 'dark'));
  for (const bar of document.querySelectorAll('[name="theme-color"]')) bar.content = name === 'dark' ? '#1c2152' : '#6db3e4';
}
async function changeTheme(name) {
  if (name === theme.root.dataset.theme) return;
  const swap = await prepare(name);
  const change = () => { showTheme(name); swap(); };
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change);
  else change();
}
showTheme(theme.root.dataset.theme);
theme.system.addEventListener('change', () => changeTheme(theme.wanted()));
$('theme').addEventListener('click', () => {
  const name = theme.root.dataset.theme === 'dark' ? 'light' : 'dark';
  save(STORE.theme, name);
  changeTheme(name);
});

raiseCurtain();
reconnect().catch(() => {});

async function keepUp() {
  if (document.hidden || busyPetting) return;
  try {
    await update();
    await findNewcomers(account?.address, showPetters);
  } catch {
    if (petters.total === null) $('sum').textContent = "Can't reach Base right now. Trying again shortly.";
  }
}
keepUp();
setInterval(keepUp, 30_000);
document.addEventListener('visibilitychange', keepUp);
