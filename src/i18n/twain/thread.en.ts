/** Twain page, magic bento ("How the thread works"). Draft text, English. */
export type GiftId = 'merging' | 'strike' | 'eyes';

export interface ThreadContent {
  title: string;
  lead: string;
  /** the big interactive cell: a person and a Totem the reader can lead away */
  thread: {
    title: string;
    text: string;
    /** line over the scene */
    hint: string;
    /** what the scene shows, for screen readers */
    stage: string;
    /** the grip on the Totem, for keyboard and screen-reader users */
    grip: string;
    /** what weakens with distance, from the first to go to the last */
    gifts: { id: GiftId; name: string }[];
    /** written on the scene when the Totem is as far as the thread allows */
    limit: string;
  };
  cells: { id: 'merging' | 'eyes' | 'price' | 'faith'; title: string; text: string }[];
  /** labels on the two sides of the Light and Shadow picture */
  sides: { light: string; shadow: string };
}

export const thread: ThreadContent = {
  title: 'Along the thread',
  lead: 'A Totem is the other half of a person. Everything a mage of Twain does runs along the thread between them.',
  thread: {
    title: 'The thread',
    text: 'The thread is aether, and like any bond it weakens with distance. A Totem can be sent across a valley, but the further it goes, the less of its gift reaches home.',
    hint: 'Drag the wolf away',
    stage: 'A woman stands on a hillside at dusk beside her Totem, a wolf made of pale light. When the wolf moves away, a thin thread of light shows between them.',
    grip: 'Distance between the woman and her wolf. Use the arrow keys to change it.',
    gifts: [
      { id: 'merging', name: 'Merging' },
      { id: 'strike', name: 'Strike through the thread' },
      { id: 'eyes', name: 'Through its eyes' },
    ],
    limit: 'As far as the thread allows',
  },
  cells: [
    {
      id: 'merging',
      title: 'Merging',
      text: 'A mage can let the Totem in. For a while the two are one, and the person has the gift of the beast: with a lynx, she clears a wall in a single leap.',
    },
    {
      id: 'eyes',
      title: 'Through its eyes',
      text: 'Sent far enough, a Totem becomes a scout. A hawk’s owner sees the whole valley at once, every road and every fire, from miles up.',
    },
    {
      id: 'price',
      title: 'The price',
      text: 'Every Merging takes something back. With a boar, wounds are not felt until the fight is over. Then they all arrive at once.',
    },
    {
      id: 'faith',
      title: 'Light and Shadow',
      text: 'The church has two branches, and they look at the same Totem in two ways. Light calls it the best of a person, walking outside them. Shadow calls it what would not stay inside, and keeps watch on it.',
    },
  ],
  sides: { light: 'Light', shadow: 'Shadow' },
};
