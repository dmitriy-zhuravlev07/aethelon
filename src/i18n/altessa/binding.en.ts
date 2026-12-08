/** Altessa page, magic bento ("Binding the wind"). Draft text, English. Rune names and senses live in runes.ts. */
import type { RuneFamily, RuneId } from '~/components/world/altessa/runes';

export interface BindingContent {
  title: string;
  lead: string;
  /** the big interactive cell: the twelve runes */
  runes: {
    title: string;
    text: string;
    /** the family names over the three rows of runes */
    families: Record<RuneFamily, string>;
    /** what each rune does, one short line, shown when it is chosen */
    lines: Record<RuneId, string>;
    /** label of the whole set of rune buttons, for screen readers */
    choose: string;
  };
  /** the two staves in the "order matters" picture */
  order: { first: string; second: string };
  cells: { id: 'order' | 'carved' | 'cracks' | 'calm'; title: string; text: string }[];
}

export const binding: BindingContent = {
  title: 'Binding the wind',
  lead: 'Every rune is a line of wind with marks cut across it. Two or three of them on one line make a stave, and a stave tells the wind what to do.',
  runes: {
    title: 'Twelve runes',
    text: 'Three families of four. Draw says where a thing is pulled, Bonds what holds it and what lets it go, Qualities what the stave carries with it.',
    families: { draw: 'Draw', bonds: 'Bonds', qualities: 'Qualities' },
    lines: {
      aun: 'Whatever it is cut into pulls upward.',
      dess: 'Makes a thing far heavier than it is.',
      vey: 'Hands a thing over to the wind to carry.',
      kor: 'Sets a thing turning round the line of the wind.',
      tal: 'Keeps a thing where it is, whatever pulls at it.',
      lis: 'Cuts whatever holds a thing in place.',
      mer: 'Ties two things together.',
      ren: 'Closes off a space. The stave works inside it and nowhere else.',
      ilu: 'Makes light where there was none.',
      sev: 'Draws the warmth out of a thing.',
      bra: 'Puts a thunderclap into the stave.',
      hesh: 'Stills the wind around it.',
    },
    choose: 'The twelve runes. Choose one to see it drawn and what it does.',
  },
  order: { first: 'Aun + Tal', second: 'Tal + Aun' },
  cells: [
    {
      id: 'order',
      title: 'Order matters',
      text: 'Aun and Tal make a stone hang in the air. Swap them, and the stone is held down and pulled up until the bond snaps. The first rune says what, the second how, the third how much or towards whom.',
    },
    {
      id: 'carved',
      title: 'Carved, not drawn',
      text: 'There is no time to draw in a fight. Runes are cut in advance into crystal bracers, blades and the sides of ships, and a stave-wright closes them with one stroke of a crystal stylus.',
    },
    {
      id: 'cracks',
      title: 'The crystal cracks',
      text: 'Each rune added makes a stave stronger and slower to close. A strong stave costs the crystal it was cut into.',
    },
    {
      id: 'calm',
      title: 'Dead calm',
      text: 'Hesh and Ren close a ring of still air where no stave works, the caster’s own included. It is kept for when nothing else is left.',
    },
  ],
};
