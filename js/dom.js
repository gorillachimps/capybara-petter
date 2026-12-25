/** Builds an element: make('a', { href, textContent }, ...children) */
export function make(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const SVG = 'http://www.w3.org/2000/svg';
const BOXES = { yuzu: '0 0 120 126', heart: '0 0 64 60', ring: '0 0 400 120' };

/** A picture from the sprite. */
export function icon(id, className = '') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', BOXES[id] ?? '0 0 100 100');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `img/onsen.svg#${id}`);
  svg.append(use);
  return svg;
}
