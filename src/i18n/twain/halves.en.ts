/** Twain page, Heart and Will block ("Two halves"). Draft text, English. */
export interface HalvesContent {
  title: string;
  text: string;
  /** one line on what to do */
  hint: string;
  /** what the stage shows, for screen readers */
  stage: string;
  /** small labels that travel with the halves */
  light: string;
  shadow: string;
  /** names of the two grips for keyboard and screen-reader users */
  grip: { light: string; shadow: string };
  /** the line written on the stage, by state */
  lines: {
    idle: string;
    pull: string;
    taut: string;
    back: string;
  };
}

export const halves: HalvesContent = {
  title: 'Two halves',
  text: 'When the Heart of Twain fell, it cracked a second time, into Light and Shadow. The halves have pulled at each other ever since, so everything born in Twain is born in two parts held by a bond: a person and their Totem, a pale double that walks beside them all their life. The thread between them is aether. Most of the time nobody sees it.',
  hint: 'Pull one half away, then let it go.',
  stage:
    'The two halves of the Heart of Twain, one pale and warm, one dark with a cold rim, circling each other. When one is pulled away the other leans after it, and a thread of light shows between them.',
  light: 'Light',
  shadow: 'Shadow',
  grip: {
    light: 'The Light half. Use the arrow keys to pull it away.',
    shadow: 'The Shadow half. Use the arrow keys to pull it away.',
  },
  lines: {
    idle: 'Two halves of one Heart, circling and never touching.',
    pull: 'The further apart they are, the harder the thread pulls.',
    taut: 'It thins, but it holds.',
    back: 'Let go, and they find each other again.',
  },
};
