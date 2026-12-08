/** Ylmara page, Heart and Will block ("One body, one rhythm"). Draft text, English. */
export type BeingId = 'tree' | 'stag' | 'healer' | 'barley' | 'glowcap';

export interface GladeContent {
  title: string;
  text: string;
  /** one line on what to do */
  hint: string;
  /** label under the Heart on the stage */
  heart: string;
  /** what the stage shows, for screen readers */
  stage: string;
  /** line over the water before anything is chosen */
  idle: string;
  /** the living things, left to right as on the stage; what happens to one (shown by it), and how the whole answers (shown over the water) */
  beings: { id: BeingId; name: string; cause: string; effect: string }[];
}

export const glade: GladeContent = {
  title: 'One body, one rhythm',
  text: 'When the world broke, one of the five Hearts fell into Ylmara. Its Will is Harmony: everything alive there keeps the same slow rhythm, and over fifteen centuries trees, beasts, fields and people have become one body with one mind. What one part feels, the whole feels. Resonance is the knack of catching that rhythm and asking the whole for something.',
  hint: 'Choose a living thing and see how the whole answers.',
  heart: 'The Heart',
  stage:
    'The Heart of Ylmara as a soft light above a tree, a beast, a healer, a field and a cluster of fungi. Rings of light leave it on every breath and pass through each of them.',
  idle: 'Everything alive in Ylmara breathes with the Heart.',
  beings: [
    { id: 'tree', name: 'Tree', cause: 'A tree is wounded.', effect: 'The whole forest feels the cut.' },
    { id: 'stag', name: 'Beast', cause: 'A beast is afraid.', effect: 'Everything alive goes still for a moment.' },
    { id: 'healer', name: 'Healer', cause: 'A healer asks for help.', effect: 'The whole gives a little of its strength.' },
    { id: 'barley', name: 'Field', cause: 'A field comes into flower.', effect: 'The world breathes easier.' },
    { id: 'glowcap', name: 'Fungi', cause: 'Spores fall on dead wood.', effect: 'Something new begins to grow elsewhere.' },
  ],
};
