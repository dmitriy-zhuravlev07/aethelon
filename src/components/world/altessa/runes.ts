/**
 * The twelve runes of Altessa, drawn by hand.
 *
 * Every rune is built the same way: a vertical axis of the wind and marks on it. That is what lets runes fuse
 * into a stave: stacked one under another, their axes run into a single line and the marks stay where they are.
 *
 * Coordinates: x from -20 to 20, y from -40 (top) to 40 (bottom); the axis runs down x = 0.
 * Draw everything as strokes (no fill), round caps and joins; stroke width about 2.4 at this scale.
 * `axis` is the rune's own axis (some break it or end it early); `marks` is the rest, as one path.
 * Order in a stave: the first rune says what, the second how, the third how much or towards whom.
 */

export type RuneId = 'aun' | 'dess' | 'vey' | 'kor' | 'tal' | 'lis' | 'mer' | 'ren' | 'ilu' | 'sev' | 'bra' | 'hesh';
export type RuneFamily = 'draw' | 'bonds' | 'qualities';

export interface Rune {
  id: RuneId;
  /** the name as carved and spoken */
  name: string;
  /** one word: what it does */
  sense: string;
  family: RuneFamily;
  axis: string;
  marks: string;
}

/** the three families, four runes each, in this order everywhere on the site */
export const FAMILIES: { id: RuneFamily; name: string }[] = [
  { id: 'draw', name: 'Draw' },
  { id: 'bonds', name: 'Bonds' },
  { id: 'qualities', name: 'Qualities' },
];

/**
 * What the reader sees of the runes, per language: family names, rune names (Cyrillic forms from docs/33-glossary-uk-ru.md)
 * and the one-word senses. The `name` / `sense` / FAMILIES names above stay English and serve as the default.
 * Used on the server (the page's lang prop) and in the browser (the page's <html lang>).
 */
export type RuneText = { families: Record<RuneFamily, string>; names: Record<string, string>; senses: Record<string, string> };
const RUNE_TEXT: Record<string, RuneText> = {
  uk: {
    families: { draw: 'Тяга', bonds: 'Зв’язки', qualities: 'Властивості' },
    names: { aun: 'Аун', dess: 'Десс', vey: 'Вей', kor: 'Кор', tal: 'Таль', lis: 'Ліс', mer: 'Мер', ren: 'Рен', ilu: 'Ілу', sev: 'Сев', bra: 'Бра', hesh: 'Геш' },
    senses: { aun: 'Підйом', dess: 'Вага', vey: 'За вітром', kor: 'Оберт', tal: 'Захват', lis: 'Розрив', mer: 'Вузол', ren: 'Межа', ilu: 'Світло', sev: 'Холод', bra: 'Грім', hesh: 'Штиль' },
  },
  ru: {
    families: { draw: 'Тяга', bonds: 'Узы', qualities: 'Свойства' },
    names: { aun: 'Аун', dess: 'Десс', vey: 'Вей', kor: 'Кор', tal: 'Таль', lis: 'Лис', mer: 'Мер', ren: 'Рен', ilu: 'Илу', sev: 'Сев', bra: 'Бра', hesh: 'Хеш' },
    senses: { aun: 'Подъём', dess: 'Тяжесть', vey: 'По ветру', kor: 'Оборот', tal: 'Захват', lis: 'Разрыв', mer: 'Узел', ren: 'Граница', ilu: 'Свет', sev: 'Холод', bra: 'Гром', hesh: 'Штиль' },
  },
};
export function runeText(lang: string = 'en'): RuneText {
  const t = RUNE_TEXT[lang.slice(0, 2)];
  if (t) return t;
  return {
    families: Object.fromEntries(FAMILIES.map((f) => [f.id, f.name])) as Record<RuneFamily, string>,
    names: Object.fromEntries(RUNES.map((r) => [r.id, r.name])),
    senses: Object.fromEntries(RUNES.map((r) => [r.id, r.sense])),
  };
}

const AXIS = 'M0 -40 V40';

export const RUNES: Rune[] = [
  /* draw: where a thing is pulled */
  {
    id: 'aun',
    name: 'Aun',
    sense: 'Rise',
    family: 'draw',
    axis: AXIS,
    // two chevrons climbing the axis
    marks: 'M-13 -23 L0 -36 L13 -23 M-8 -9 L0 -17 L8 -9',
  },
  {
    id: 'dess',
    name: 'Dess',
    sense: 'Weight',
    family: 'draw',
    axis: AXIS,
    // a heavy bar and a chevron bearing down
    marks: 'M-12 8 H12 M-13 22 L0 35 L13 22',
  },
  {
    id: 'vey',
    name: 'Vey',
    sense: 'Downwind',
    family: 'draw',
    axis: AXIS,
    // two strokes blown off the axis to one side
    marks: 'M0 -22 C7 -27 14 -26 18 -18 M0 0 C7 -5 14 -4 18 4 M0 22 C5 19 10 19 13 23',
  },
  {
    id: 'kor',
    name: 'Kor',
    sense: 'Turn',
    family: 'draw',
    axis: AXIS,
    // an open turn round the axis, with a tick where it ends
    marks: 'M-14 -4 A14 14 0 1 1 -6 12 M-6 12 L-11 17',
  },

  /* bonds: what holds and what lets go */
  {
    id: 'tal',
    name: 'Tal',
    sense: 'Hold',
    family: 'bonds',
    axis: AXIS,
    // two clamps closing on the axis from above and below
    marks: 'M-14 -14 V-22 H14 V-14 M-14 14 V22 H14 V14',
  },
  {
    id: 'lis',
    name: 'Lis',
    sense: 'Release',
    family: 'bonds',
    // the axis itself is broken: the bond has let go
    axis: 'M0 -40 V-12 M0 4 V40',
    // a bond snapped: the two ends of the axis spring apart, frayed, and a loose loop falls open above
    marks: 'M0 -12 Q-1 -6 -9 -3 M0 -12 Q2 -7 -3 -2 M0 4 Q1 -2 9 -5 M0 4 Q-2 -1 3 -6 M-12 -30 A12 9 0 0 1 12 -30',
  },
  {
    id: 'mer',
    name: 'Mer',
    sense: 'Bind',
    family: 'bonds',
    axis: AXIS,
    // two rings on either side, tied across the axis
    marks: 'M-20 -12 A6 6 0 1 0 -8 -12 A6 6 0 1 0 -20 -12 M8 12 A6 6 0 1 0 20 12 A6 6 0 1 0 8 12 M-8 -12 L8 12',
  },
  {
    id: 'ren',
    name: 'Ren',
    sense: 'Border',
    family: 'bonds',
    axis: AXIS,
    // a long line across, closed at both ends
    marks: 'M-18 0 H18 M-18 -7 V7 M18 -7 V7',
  },

  /* qualities: what the stave carries */
  {
    id: 'ilu',
    name: 'Ilu',
    sense: 'Light',
    family: 'qualities',
    // the axis rises out of a small lamp
    axis: 'M0 -20 V40',
    marks: 'M0 -36 L6 -28 L0 -20 L-6 -28 Z M-14 -28 H-10 M10 -28 H14 M-9 -39 L-7 -36 M9 -39 L7 -36',
  },
  {
    id: 'sev',
    name: 'Sev',
    sense: 'Cold',
    family: 'qualities',
    axis: AXIS,
    // a star of frost across the axis, ticks on its arms
    marks: 'M-12 -12 L12 12 M12 -12 L-12 12 M-12 -12 L-12 -6 M12 -12 L12 -6 M-12 12 L-12 6 M12 12 L12 6',
  },
  {
    id: 'bra',
    name: 'Bra',
    sense: 'Thunder',
    family: 'qualities',
    axis: AXIS,
    // a stroke of lightning striking the axis
    marks: 'M16 -32 L5 -12 L14 -8 L0 14',
  },
  {
    id: 'hesh',
    name: 'Hesh',
    sense: 'Calm',
    family: 'qualities',
    // the axis stops short: no wind goes through
    axis: 'M0 -40 V-12 M0 18 V40',
    marks: 'M-12 -4 H12 M-8 4 H8 M-4 12 H4',
  },
];

export const runeById = Object.fromEntries(RUNES.map((r) => [r.id, r])) as Record<RuneId, Rune>;

/** one rune as an SVG string, for markup built in scripts */
export function runeSvg(id: RuneId, cls = 'rune'): string {
  const r = runeById[id];
  return `<svg class="${cls}" viewBox="-24 -44 48 88" aria-hidden="true"><path class="rune__axis" d="${r.axis}"/><path class="rune__marks" d="${r.marks}"/></svg>`;
}
