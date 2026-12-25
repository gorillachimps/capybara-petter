// The picture. A shader brings the painting to life: water, leaves, steam, breathing, and fur that gives way
// under your hand. Without WebGL the painting itself, set in the stylesheet, does the job.

import { icon } from './dom.js';
import { pat, plop, prime, purr } from './sound.js';

const hero = document.getElementById('hero');
const figure = document.getElementById('capybara');
const canvas = figure.querySelector('canvas');
const pad = document.getElementById('stroke'); // covers the capybara, takes the strokes
const tower = document.getElementById('tower'); // yuzu on its head
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

const ASPECT = 1605 / 1890;
const TOWER_MAX = 4;

// Where things are in each painting, as fractions of its width and height. The pools are where yuzu fall in.
const SCENES = {
  light: { file: 'day', crown: [0.614, 0.209], head: [0.6, 0.35], belly: [0.6, 0.62], ears: [0.47, 0.238, 0.757, 0.243], pools: [[0.24, 0.7], [0.93, 0.45]] },
  dark: { file: 'night', crown: [0.498, 0.431], head: [0.492, 0.53], belly: [0.52, 0.77], ears: [0.374, 0.455, 0.66, 0.481], pools: [[0.17, 0.76], [0.9, 0.73]] },
};
const EYES = [0.4112, 0.2646, 0.3988, 0.1693]; // closed eyes, painted for the daytime capybara; at night they are shut anyway

const VERTEX = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FRAGMENT = `precision highp float;
varying vec2 uv;
uniform sampler2D painting, mask, shut; // mask: red is the capybara, green water, blue leaves
uniform float time, breath, eyes, press, night;
uniform vec2 hand, drag, lean, twitch, head, belly;
uniform vec4 ears, eyesAt;

const float ASPECT = ${ASPECT.toFixed(5)};
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
float near(vec2 spot, float size) { vec2 d = (uv - spot) * vec2(ASPECT, 1.) / size; return exp(-dot(d, d)); }

void main() {
  vec3 what = texture2D(mask, uv).rgb;
  float inside = texture2D(mask, uv, 4.6).r; // blurred, so that nothing tears at the outline
  float outside = 1. - what.r;
  vec2 at = uv;

  // The capybara breathes, leans its head into the hand, and its fur follows the stroke.
  at -= inside * ((uv - belly) * breath * .02 * near(belly, .34)
    + lean * near(head, .23)
    + drag * near(hand, .09)
    - (uv - hand) * press * .22 * near(hand, .075));
  at.y -= twitch.x * near(ears.xy, .035) + twitch.y * near(ears.zw, .035);

  // Wind in the leaves, swell on the water, and the waterfall on the right by day.
  at += what.b * outside * vec2(.0028 * sin(time * 1.1 + uv.y * 9. + uv.x * 14.), .0011 * cos(time * .9 + uv.x * 17.));
  float falls = step(.86, uv.x) * step(uv.y, .425) * (1. - night) * what.g * outside;
  float water = what.g * outside - falls;
  at += water * vec2(.0021 * sin(uv.y * 150. + time * 1.5 + 5. * noise(uv * 8. + time * .15)), .0011 * cos(uv.x * 55. + time * 1.2));

  vec3 color = texture2D(painting, clamp(at, .001, .999)).rgb;
  vec2 lid = (at - eyesAt.xy) / eyesAt.zw;
  if (eyes > .01 && lid.x > 0. && lid.x < 1. && lid.y > 0. && lid.y < 1.) {
    vec4 closed = texture2D(shut, lid);
    color = closed.rgb * eyes + color * (1. - closed.a * eyes);
  }

  float glint = smoothstep(.80, .87, noise(vec2(uv.x * 21. + time * .22, uv.y * 165. - time * .1)));
  color = mix(color, mix(vec3(1.), vec3(.74, .80, 1.), night), glint * water * .55);
  color = mix(color, vec3(1.), smoothstep(.5, .85, noise(vec2(uv.x * 95., uv.y * 13. - time * 2.6))) * falls * .4);

  // Steam rises off the bath and passes behind the capybara. The lantern flickers and colours it.
  float lamp = near(vec2(.863, .4), .17) * night;
  color *= 1. + lamp * .10 * (noise(vec2(time * 5., 1.)) + noise(vec2(time * 1.7, 4.)) - 1.);
  float steam = cloud(vec2(uv.x * 3.1 + cloud(uv * 2.2 + time * .035) * 1.3, uv.y * 3.3 + time * .16));
  steam = smoothstep(.40, .82, steam) * smoothstep(.16, .5, uv.y) * (1. - smoothstep(.82, 1.05, uv.y));
  vec3 mist = mix(vec3(1.), mix(vec3(.60, .65, .93), vec3(1., .74, .48), lamp), night);
  color = mix(color, mist, steam * mix(.10, .46, outside) * mix(1., .72, night));
  gl_FragColor = vec4(color, 1.);
}`;

// ---- Drawing ---------------------------------------------------------------------------------

let gl;
let at; // uniform locations
let scene = SCENES[document.documentElement.dataset.theme] ?? SCENES.light;

const images = new Map();
/** Loads a picture once, from the first of the files the browser can read. */
function load(...files) {
  if (!images.has(files[0])) {
    images.set(files[0], (async () => {
      for (const file of files) {
        const image = new Image();
        image.src = `img/${file}`;
        if (await image.decode().then(() => true, () => false)) return image;
      }
      throw new Error(`Could not load ${files[0]}`);
    })());
    images.get(files[0]).catch(() => images.delete(files[0]));
  }
  return images.get(files[0]);
}
const pictures = ({ file }) => Promise.all([load(`${file}.avif`, `${file}.webp`), load(`${file}-mask.webp`), load('day-eyes.webp')]);

function start() {
  gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return false;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl = null;
    return false;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  at = new Proxy({}, { get: (known, name) => (known[name] ??= gl.getUniformLocation(program, name)) });
  ['painting', 'mask', 'shut'].forEach((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, name === 'mask' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.uniform1i(at[name], unit);
  });
  return true;
}

function hang([painting, mask, shut]) {
  [painting, mask, shut].forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, image === shut);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (image === mask) gl.generateMipmap(gl.TEXTURE_2D);
  });
  gl.uniform2fv(at.head, scene.head);
  gl.uniform2fv(at.belly, scene.belly);
  gl.uniform4fv(at.ears, scene.ears);
  gl.uniform4fv(at.eyesAt, EYES);
  gl.uniform1f(at.night, scene === SCENES.dark ? 1 : 0);
}

let visible = true;
let frame = 0;
let last = 0;
let drawn = 0;

function draw(now) {
  frame = 0;
  const seconds = Math.min(0.1, (now - last) / 1000);
  last = now;
  const busy = feelings(now, seconds);
  if (gl && (busy || now - drawn > 32)) { // half speed while nobody is petting
    drawn = now;
    gl.uniform1f(at.time, calm.matches ? 20 : (now / 1000) % 3600);
    gl.uniform1f(at.breath, breath);
    gl.uniform1f(at.eyes, scene === SCENES.light ? eyes : 0);
    gl.uniform1f(at.press, calm.matches ? 0 : press);
    gl.uniform2f(at.hand, hand.x, hand.y);
    gl.uniform2f(at.drag, drag.x, drag.y);
    gl.uniform2f(at.lean, lean.x, lean.y);
    gl.uniform2f(at.twitch, ...twitch(now));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    figure.classList.add('live');
  }
  if (!calm.matches || busy) wake();
}

function wake() {
  if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
}

export async function raiseCurtain() {
  place();
  addYuzu();
  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.min(1400, Math.round(figure.clientWidth * scale));
    canvas.height = Math.round(canvas.width / ASPECT);
    drawn = 0;
    wake();
  }).observe(figure);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; purr(0); wake(); }).observe(figure);
  document.addEventListener('visibilitychange', () => { purr(0); wake(); });
  canvas.addEventListener('webglcontextlost', () => { gl = null; figure.classList.remove('live'); });
  try {
    const wall = await pictures(scene);
    if (start()) hang(wall);
  } catch { /* the page is complete without it */ }
  drawn = 0;
  wake();
  if (!calm.matches) setTimeout(show, 1500);
}

/** Gets the other painting ready, then returns a function that swaps it in at once. */
export async function prepare(theme) {
  const next = SCENES[theme];
  const wall = await pictures(next).catch(() => null);
  return () => {
    scene = next;
    place();
    if (!gl || !wall) return;
    hang(wall);
    drawn = 0;
    if (frame) cancelAnimationFrame(frame);
    draw(performance.now());
  };
}

// ---- Being petted ----------------------------------------------------------------------------

const hand = { x: 0.5, y: 0.4, over: false, down: false };
const drag = { x: 0, y: 0 };
const lean = { x: 0, y: 0 };
let breath = 0;
let press = 0;
let stroked = -1000; // when the hand last moved
let mood = 0; // fills up while being stroked, however gently, and fades by itself
let eyes = 0; // 1 is shut
let blink = 4000;
let twitching = 6000;
let tilt = 0; // of the yuzu tower, in radians
let wobble = 0;

const limit = (value, most) => Math.max(-most, Math.min(most, value));
const near = (x, y, [cx, cy], size) => Math.exp(-(((x - cx) * ASPECT) ** 2 + (y - cy) ** 2) / size ** 2);

/** Moves everything on by one frame. Returns whether the capybara is being petted or still settling. */
function feelings(now, seconds) {
  const ease = (rate) => 1 - Math.exp(-seconds * rate);
  breath = calm.matches ? 0 : Math.sin(now / 1250) * 0.5 + 0.5;
  press += ((hand.down ? 1 : hand.over ? 0.3 : 0) - press) * ease(12);
  drag.x *= 1 - ease(8);
  drag.y *= 1 - ease(8);
  mood = now - stroked < 150 ? mood + seconds * 0.6 : Math.max(0, mood - seconds * 0.32);
  if (mood >= 1) {
    mood = 0.6;
    float(hand.x, hand.y);
    figure.dispatchEvent(new Event('pleased'));
  }
  if (hand.over || mood) purr(Math.min(1, mood * 1.3));

  if (now > blink + 140) blink = now + 2500 + Math.random() * 4000;
  if (now > twitching + 420) twitching = now + 3500 + Math.random() * 6000;
  const shut = mood > (eyes > 0.5 ? 0.08 : 0.2) || (now > blink && !calm.matches);
  eyes += (Number(shut) - eyes) * ease(30);

  const keen = calm.matches ? 0 : Math.min(1, mood * 2.4);
  lean.x += (limit((hand.x - scene.head[0]) * 0.09, 0.016) * keen - lean.x) * ease(5);
  lean.y += (limit((hand.y - scene.head[1]) * 0.07, 0.012) * keen - lean.y) * ease(5);

  wobble += (-tilt * 95 - wobble * 4.2) * seconds;
  tilt += wobble * seconds;
  if (Math.abs(tilt) > 0.62 / (1 + 0.16 * tower.childElementCount) && tower.childElementCount) topple(Math.sign(tilt));
  carry();
  return hand.over || mood > 0 || Math.abs(wobble) > 0.01 || eyes > 0.01;
}

/** The yuzu ride on the head, so they get the shader's movement at the crown. */
function carry() {
  const [x, y] = scene.crown;
  const swell = breath * 0.02 * near(x, y, scene.belly, 0.34);
  const pull = near(x, y, [hand.x, hand.y], 0.09);
  const turn = near(x, y, scene.head, 0.23);
  const move = (from, axis) => 0.6 * ((from - scene.belly[axis === 'x' ? 0 : 1]) * swell + lean[axis] * turn + drag[axis] * pull);
  tower.style.translate = `${(move(x, 'x') * figure.clientWidth).toFixed(2)}px ${(move(y, 'y') * figure.clientHeight).toFixed(2)}px`;
  tower.style.setProperty('--tilt', `${tilt.toFixed(4)}rad`);
}

function place() {
  figure.style.setProperty('--crown-x', `${scene.crown[0] * 100}%`);
  figure.style.setProperty('--crown-y', `${scene.crown[1] * 100}%`);
}

function twitch(now) {
  const t = (now - twitching) / 420;
  if (t < 0 || t > 1 || calm.matches) return [0, 0];
  const flick = 0.008 * Math.sin(t * Math.PI * 4) * (1 - t);
  return twitching % 2 > 1 ? [flick, 0] : [0, flick];
}

/** The hand moved by dx, dy (fractions of the painting) while on the fur. */
function feel(dx, dy) {
  if (!calm.matches) {
    drag.x = limit(drag.x + dx * 0.42, 0.034);
    drag.y = limit(drag.y + dy * 0.42, 0.034);
    wobble += limit(dx, 0.05) * 17 * near(hand.x, hand.y, scene.head, 0.3);
  }
  if (Math.hypot(dx * ASPECT, dy) > 0.001) stroked = performance.now();
  wake();
}

function reach(event) {
  const box = figure.getBoundingClientRect();
  return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
}
pad.addEventListener('pointermove', (event) => {
  const [x, y] = reach(event);
  if (hand.over) feel(x - hand.x, y - hand.y);
  Object.assign(hand, { x, y, over: true });
});
pad.addEventListener('pointerdown', (event) => {
  const [x, y] = reach(event);
  Object.assign(hand, { x, y, over: true, down: true });
  wake();
});
for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
  pad.addEventListener(type, (event) => {
    hand.down = false;
    if (type !== 'pointerup' || event.pointerType !== 'mouse') hand.over = false;
  });
}
pad.addEventListener('click', (event) => {
  prime();
  pat(0.6);
  if (!event.detail) [hand.x, hand.y] = scene.head; // from the keyboard
  press = 1.5;
  mood = Math.max(mood, 0.35);
  wobble += (Math.random() - 0.5) * 1.6;
  feel(0, 0.05);
});

/** Shows once that the capybara can be stroked, unless someone already found out. */
function show() {
  if (hand.over || mood || document.hidden || !visible) return;
  const began = performance.now();
  const [x, y] = scene.head;
  hand.x = x - 0.13;
  hand.y = y - 0.09;
  const stroke = (now) => {
    const t = (now - began) / 1500;
    if (t > 1 || hand.over) return;
    const next = [x - 0.13 + 0.26 * (0.5 - 0.5 * Math.cos(t * Math.PI * 3)), y - 0.09 + 0.03 * Math.sin(t * 9)];
    const [dx, dy] = [next[0] - hand.x, next[1] - hand.y];
    [hand.x, hand.y] = next;
    feel(dx * 0.8, dy);
    requestAnimationFrame(stroke);
  };
  requestAnimationFrame(stroke);
}

// ---- Yuzu and hearts -------------------------------------------------------------------------

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function addYuzu() {
  const yuzu = icon('yuzu', 'yuzu');
  const index = tower.childElementCount;
  yuzu.style.setProperty('--i', index);
  yuzu.style.setProperty('--nudge', index ? (index % 2 ? 1 : -1) * (3 + Math.random() * 6) : 2);
  tower.append(yuzu);
  return yuzu;
}

/** A pet that counts: a yuzu lands on the capybara's head. Resolves when it does. */
export async function reward() {
  if (tower.childElementCount >= TOWER_MAX) {
    topple(1);
    await wait(500);
  }
  const yuzu = addYuzu();
  if (calm.matches) return;
  yuzu.animate([
    { translate: '0 -90cqh', scale: '1', easing: 'cubic-bezier(.5,0,.9,.6)' },
    { translate: '0 0', scale: '1.2 .78', offset: 0.62, easing: 'ease-out' },
    { translate: '0 -9%', scale: '.92 1.1', offset: 0.78, easing: 'ease-in' },
    { translate: '0 0', scale: '1.06 .95', offset: 0.9 },
    { translate: '0 0', scale: '1' },
  ], { duration: 780 });
  await wait(480);
  [hand.x, hand.y] = scene.crown;
  press = 2.2;
  mood = 0.95;
  wobble += (Math.random() < 0.5 ? -1 : 1) * 1.5;
  plop(0, 0.8);
  for (let i = 0; i < 7; i++) setTimeout(() => float(scene.head[0] + (Math.random() - 0.5) * 0.42, scene.head[1] + (Math.random() - 0.5) * 0.12), i * 90);
  wake();
}

/** Too much of a wobble, or too tall: the yuzu go for a swim and a fresh one takes their place. */
function topple(side) {
  const box = figure.getBoundingClientRect();
  const [x, y] = scene.pools[side > 0 ? 1 : 0];
  tilt = 0;
  wobble = 0;
  [...tower.children].forEach((yuzu, i) => {
    const from = yuzu.getBoundingClientRect();
    yuzu.remove();
    splash(yuzu, from, box.left + box.width * (x - side * i * 0.035) - from.left - from.width / 2, box.top + box.height * y - from.top + (i % 3) * 12, i * 70);
  });
  setTimeout(() => {
    if (tower.childElementCount) return;
    const fresh = addYuzu();
    if (!calm.matches) fresh.animate([{ translate: '0 -90cqh', easing: 'ease-in' }, { translate: '0 0', scale: '1.15 .85', offset: 0.8 }, { translate: '0 0', scale: '1' }], { duration: 700 });
  }, 1500);
}

function splash(yuzu, from, away, drop, delay) {
  if (calm.matches) return;
  const home = hero.getBoundingClientRect();
  yuzu.classList.add('loose');
  yuzu.style.cssText = `left:${from.left - home.left}px;top:${from.top - home.top}px;width:${from.width}px`;
  hero.append(yuzu);
  yuzu.animate([
    { translate: '0 0', rotate: '0deg', easing: 'cubic-bezier(.2,.6,.6,1)' },
    { translate: `${away * 0.45}px ${-from.height * 0.9}px`, rotate: `${Math.sign(away) * 160}deg`, offset: 0.38, easing: 'cubic-bezier(.5,0,.9,.7)' },
    { translate: `${away}px ${drop}px`, rotate: `${Math.sign(away) * 420}deg`, scale: '1', offset: 0.97 },
    { translate: `${away}px ${drop + from.height * 0.4}px`, rotate: `${Math.sign(away) * 430}deg`, scale: '.5 .1' },
  ], { duration: 900, delay, fill: 'backwards' }).finished.then(() => yuzu.remove(), () => yuzu.remove());
  plop((delay + 880) / 1000, 0.9 + Math.random() * 0.5);
}

/** A heart drifts up from a spot on the painting. */
function float(x, y) {
  if (calm.matches) return;
  const box = figure.getBoundingClientRect();
  const home = hero.getBoundingClientRect();
  const heart = icon('heart', 'loose heart');
  const size = box.width * (0.045 + Math.random() * 0.03);
  heart.style.cssText = `left:${box.left - home.left + box.width * x - size / 2}px;top:${box.top - home.top + box.height * y - size}px;width:${size}px`;
  hero.append(heart);
  const sway = (Math.random() - 0.5) * box.width * 0.14;
  heart.animate([
    { translate: '0 0', scale: '.2', opacity: 0 },
    { translate: `${sway * 0.3}px ${-size * 0.9}px`, scale: '1.15', opacity: 1, offset: 0.18 },
    { translate: `${sway * 0.8}px ${-size * 2.6}px`, scale: '1', opacity: 1, offset: 0.6 },
    { translate: `${sway}px ${-size * 4.4}px`, scale: '.9', opacity: 0 },
  ], { duration: 1500 + Math.random() * 500, easing: 'ease-out' }).finished.then(() => heart.remove(), () => heart.remove());
}
