/** Ylmara page, magic bento ("How resonance works"). Draft text, English. */
export type PlantId = 'lanterncap' | 'bindweed' | 'sleepmoss' | 'thornwall';

export interface ResonanceContent {
  title: string;
  lead: string;
  /** the big interactive cell: plants a resonant can sing to */
  plants: {
    title: string;
    text: string;
    /** line over the scene */
    hint: string;
    items: { id: PlantId; name: string; text: string }[];
  };
  cells: { id: 'grown' | 'voice' | 'price' | 'silence'; title: string; text: string }[];
}

export const resonance: ResonanceContent = {
  title: 'Asking the forest',
  lead: 'A resonant asks, and the answer comes as fast as things grow: a vine in a minute, a hall in a hundred years.',
  plants: {
    title: 'What the green gives',
    text: 'Every resonant learns plants before beasts. Sung to properly, they light a lane, shut a gate, put a guard to sleep or close a road. A village healer can do it as well as a knight.',
    hint: 'Tap the scene to sing again',
    items: [
      {
        id: 'lanterncap',
        name: 'Lanterncap',
        text: 'Glows when sung to, so every village hangs it by the door. A sharp note makes it flash and blinds a man for a minute. Sung to too often, it rots by morning.',
      },
      {
        id: 'bindweed',
        name: 'Bindweed',
        text: 'Grows on command and ties whatever it touches: a gate, a cartwheel, a man’s legs. It cannot tell friend from foe. Lady Morwen wears a bracelet of it that opens when she lies.',
      },
      {
        id: 'sleepmoss',
        name: 'Sleepmoss',
        text: 'One breath of its spores puts a boar or a man to sleep for an hour. Sing it with the wind at your back, or wake up next to the boar.',
      },
      {
        id: 'thornwall',
        name: 'Thornwall',
        text: 'A hedge of thorns across a road in under a minute. It costs the singer a day’s strength, and nobody can sing it away again.',
      },
    ],
  },
  cells: [
    {
      id: 'grown',
      title: 'A hundred years to a hall',
      text: 'A family that sows a castle will not live to see it. Their grandchildren will, and will spend their lives asking it for rooms.',
    },
    {
      id: 'voice',
      title: 'The Order’s voice',
      text: 'Only a handful of people alive can hear the mind of the world, and the Order speaks for all of them. Some say the Order stopped listening long ago and simply kept talking.',
    },
    {
      id: 'price',
      title: 'The price of a change',
      text: 'The Order rewards its knights with night eyes. They see in the dark like owls and never again see colour by day. Brannoc still asks people what colour things are.',
    },
    {
      id: 'silence',
      title: 'Silence',
      text: 'Two equal rhythms in opposite phase cancel out. In Ylmara this was thought impossible, until a healer’s girl from the fens learned to do it to herself.',
    },
  ],
};
