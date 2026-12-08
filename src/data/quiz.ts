/**
 * The quiz "Who in Aethelon is closest to you?" (docs/32-quiz.md).
 * Six traits, each from −2 to +2:
 *   A plan (+) / impulse (−)      B straight (+) / side door (−)   C duty (+) / freedom (−)
 *   D care (+) / risk (−)         E open (+) / guarded (−)         F head (+) / heart (−)
 * Every answer nudges one or two traits. After twelve answers each trait is scaled back to −2…+2
 * (by the most the questions can give that way), and the reader's profile is matched to the hero
 * whose profile points the same way (cosine similarity, so a mild answerer is matched by direction, not by size).
 * The profiles were tuned so that random answers give each hero 7–14 % of the results
 * and a reader answering exactly like a hero always gets that hero.
 */
export type Trait = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export const TRAITS: Trait[] = ['A', 'B', 'C', 'D', 'E', 'F'];
export type Shift = Partial<Record<Trait, number>>;

/** hero slug → [A, B, C, D, E, F] */
export const PROFILES: Record<string, number[]> = {
  'edmund-harrowgate': [2, 1, 1, 2, 1, 1],
  'elias-vane': [-1, 2, -1, -2, -1, -1],
  'ilena-cortaz': [1, -2, -1, 0, -2, 0],
  'tomas-verel': [-1, 1, -2, 1, -1, 1],
  dryw: [-1, -1, -2, -1, -2, -1],
  brannoc: [-1, 2, 2, 0, 1, 0],
  'maren-vos': [2, -2, 1, 2, -2, 2],
  'teodor-kell': [1, 1, 2, 0, -1, -2],
  'sabine-orlova': [1, -1, -1, 1, -2, -1],
  'felix-arkadin': [-2, -1, -2, -2, 2, 0],
};

/** what each answer does, question by question, in the order of the answers in the text */
export const SHIFTS: Shift[][] = [
  [{ A: 2 }, { A: -2 }, { B: 1, C: -1 }, { B: -1, E: -1 }],
  [{ B: 2 }, { E: -1, F: -1 }, { B: -1, A: 1 }, { C: 2, B: 1 }],
  [{ C: 2 }, { C: -1, F: 1 }, { B: -2 }, { C: -1, B: 1 }],
  [{ D: -2 }, { D: 2 }, { D: 1, A: 1 }, { E: 1, D: 1 }],
  [{ E: 2 }, { E: -2 }, { A: 1, F: 1 }, { E: -1, B: -1 }],
  [{ C: -2, F: -1 }, { C: 2, A: 1 }, { B: -2, E: -1 }, { C: 1, B: 1 }],
  [{ A: 1, F: 1 }, { E: 2, D: -1 }, { E: -2 }, { D: -2, C: -1 }],
  [{ F: 2, B: 1 }, { F: -2 }, { B: -2, A: 1 }, { A: -2, B: 2 }],
  [{ D: -1, A: -1 }, { F: -2 }, { A: 2, D: 1 }, { C: -2 }],
  [{ C: 2 }, { F: 2 }, { D: -2 }, { F: -2 }],
  [{ D: -2, F: -1 }, { D: 2, F: 1 }, { D: 1, B: 1 }, { B: -2, C: -1 }],
  [{ D: -2, A: -2 }, { D: 1, A: 1 }, { A: 2, D: 2 }, { E: -2, B: -1 }],
];

// the most a reader can gather towards each pole of each trait
const reach = (sign: 1 | -1) =>
  TRAITS.map((t) => SHIFTS.reduce((sum, q) => sum + Math.max(0, ...q.map((s) => sign * (s[t] ?? 0))), 0));
const POS = reach(1);
const NEG = reach(-1);

/** the reader's profile on the same −2…+2 scale as the heroes */
export function profileOf(answers: number[]): number[] {
  const sum = TRAITS.map(() => 0);
  answers.forEach((a, q) => {
    const s = SHIFTS[q]?.[a];
    if (s) TRAITS.forEach((t, i) => (sum[i] += s[t] ?? 0));
  });
  return sum.map((x, i) => (x >= 0 ? (x / POS[i]) * 2 : (x / NEG[i]) * 2));
}

/** heroes from the closest to the furthest */
export function rank(profile: number[]): string[] {
  const len = (v: number[]) => Math.hypot(...v) || 1;
  const p = len(profile);
  return Object.entries(PROFILES)
    .map(([slug, h]) => ({ slug, s: h.reduce((a, x, i) => a + x * profile[i], 0) / (len(h) * p) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.slug);
}

/** the reader's three strongest traits, as [trait, pole] */
export function strongest(profile: number[], n = 3): { trait: Trait; pole: 'plus' | 'minus' }[] {
  return profile
    .map((v, i) => ({ trait: TRAITS[i], v }))
    .filter((x) => Math.abs(x.v) > 0.25)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, n)
    .map((x) => ({ trait: x.trait, pole: x.v >= 0 ? 'plus' : 'minus' }));
}
