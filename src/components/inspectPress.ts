import type {InspectDetail} from './InspectOverlay';
import {detailForRef, detailForText, isBasic} from './inspectLookup';

/** An element with details of its own (live numbers, a whole character), from `longPressProps`. */
export interface PressHandler {el: Element; getDetail: () => InspectDetail | null}

const TYPING = 'textarea,[contenteditable="true"],input:not([type="checkbox"]):not([type="radio"]):not([type="button"])';
const ROW = 'button,a,label,li,tr,summary,select,[role="button"],[role="option"],[title]';
/** Past these, an element holds many things, so nothing in it stands for the whole. */
const CONTAINER = 'ul,ol,table,form,section,main,nav,[role="tabpanel"],[role="dialog"]';
const MAX_ROW_HEIGHT = 260;
const SEPARATORS = /[·•,;|\n/]|\s[—–-]\s/g;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Text pieces split at list separators, with where each piece sits in the node. */
function pieces(text: string): Array<{text: string; start: number; end: number}> {
  const out: Array<{text: string; start: number; end: number}> = [];
  let start = 0;
  const push = (end: number) => { if (/\p{L}/u.test(text.slice(start, end))) out.push({text: text.slice(start, end), start, end}); };
  for (const m of text.matchAll(SEPARATORS)) { push(m.index); start = m.index + m[0].length; }
  push(text.length);
  return out;
}
/** Text nodes a player can see. A drop-down counts as its chosen option, not its whole list. */
function textNodes(el: Element, limit = 60): Text[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (node) =>
    node.parentElement?.closest('select,script,style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
  const out: Text[] = [];
  while (out.length < limit && walker.nextNode()) out.push(walker.currentNode as Text);
  return out;
}
const chosen = (el: Element) => (el instanceof HTMLSelectElement ? el.selectedOptions[0]?.text ?? '' : '');

/** What the exact words under the finger name, such as one trait in a list of traits. */
function wordAt(target: Element, x: number, y: number): InspectDetail | undefined {
  if (target instanceof HTMLSelectElement) return detailForText(chosen(target));
  const range = document.createRange();
  const under = (node: Text, start: number, end: number) => {
    range.setStart(node, start);
    range.setEnd(node, end);
    return [...range.getClientRects()].some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2);
  };
  for (const node of textNodes(target)) {
    if (!under(node, 0, node.data.length)) continue;
    const piece = pieces(node.data).find((p) => under(node, p.start, p.end));
    return detailForText(node.data) ?? (piece && detailForText(piece.text));
  }
  return undefined;
}

/** The one thing a row stands for: its own tag, the only tag inside it, or a name near its start. */
function rowDetail(el: Element): InspectDetail | undefined {
  const own = el.getAttribute('data-inspect');
  if (own) return detailForRef(own);
  const tags = new Set([...el.querySelectorAll('[data-inspect]')].map((t) => t.getAttribute('data-inspect')!));
  if (tags.size === 1) return detailForRef([...tags][0]);
  if (tags.size > 1 || !el.matches(ROW)) return undefined;
  const texts = [...textNodes(el, 4).flatMap((n) => [n.data, ...pieces(n.data).map((p) => p.text)]).slice(0, 4),
    chosen(el), ...[...el.querySelectorAll('select')].slice(0, 1).map(chosen)];
  for (const text of texts) { const hit = text && detailForText(text); if (hit) return hit; }
  return undefined;
}
/** A tooltip that says more than the element shows. A phone has no other way to read it. */
function tooltip(el: Element): string | undefined {
  // A completion mark's tooltip is already part of its option's details.
  const title = el.hasAttribute('data-inspect') ? undefined : el.getAttribute('title')?.trim();
  return title && title.split(/\s+/).length > 2 && !same(title, el.textContent ?? '') ? title : undefined;
}
function tooltipDetail(el: Element, body: string): InspectDetail {
  const shown = (el.getAttribute('aria-label') ?? textNodes(el).map((n) => n.data).join(' ')).replace(/\s+/g, ' ').trim();
  return {title: shown && shown.length <= 60 && !same(shown, body) ? shown : 'Details', sections: [{body}]};
}

const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
/** "Longsword" and "+1 Longsword" are one thing, but the Fire trait is not the Fire Ray spell it is printed on. */
function sameSubject(named: InspectDetail, own: InspectDetail): boolean {
  if (named.subtitle === 'Trait') return same(named.title, own.title);
  const title = new Set(words(own.title));
  return words(named.title).every((w) => title.has(w));
}

/** Details for the thing at a point. The words under the finger come first, then the closest thing around them. */
export function resolvePress(target: Element, x: number, y: number, handlers: readonly PressHandler[]): InspectDetail | null {
  if (target.closest(TYPING)) return null;
  const own = (el: Element) => handlers.find((h) => h.el === el)?.getDetail() ?? undefined;
  let named: InspectDetail | undefined, basic: InspectDetail | undefined, tip: string | undefined;
  if (!target.closest('[data-inspect-skip]')) {
    const word = wordAt(target, x, y);
    if (word && isBasic(word)) basic = word; else named = word;
    for (let el: Element | null = target; el && !tip; el = el.parentElement) {
      if (handlers.some((h) => h.el === el) || el.matches(CONTAINER) || el.getBoundingClientRect().height > MAX_ROW_HEIGHT) break;
      named ??= rowDetail(el);
      tip = tooltip(el);
      if (tip) named ??= basic ?? tooltipDetail(el, tip);
    }
  }
  // An element's own details carry live numbers, so they win when both are about the same thing.
  let around: InspectDetail | undefined;
  for (let el: Element | null = target; el; el = el.parentElement) {
    const detail = own(el);
    if (!detail) continue;
    if (!named || sameSubject(named, detail)) { around = detail; break; }
  }
  const detail = around ?? named ?? basic;
  if (!detail) return null;
  return tip && !detail.sections.some((s) => s.body === tip) ? {...detail, sections: [{heading: 'Here', body: tip}, ...detail.sections]} : detail;
}
