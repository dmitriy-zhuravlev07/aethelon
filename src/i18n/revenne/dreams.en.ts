/** Revenne page, magic bento ("Working the dream"). Draft text, English. */
export type ThingId = 'lantern' | 'key' | 'mirror';

export interface DreamsContent {
  title: string;
  lead: string;
  /** the big interactive cell: the reader brings something out of the Reverie */
  brought: {
    title: string;
    text: string;
    /** line over the scene */
    hint: string;
    /** what the scene shows, for screen readers */
    stage: string;
    /** labels of the two layers */
    dream: string;
    waking: string;
    /** the things that can be brought out; name is for keyboard and screen-reader users */
    things: { id: ThingId; name: string }[];
    /** written on the scene when something has been brought out */
  };
  cells: { id: 'skill' | 'cut' | 'licensed' | 'duel'; title: string; text: string }[];
}

export const dreams: DreamsContent = {
  title: 'Working the dream',
  lead: 'In Revenne, oneiromancy is a trade with its own schools, ranks and fees. The work is done in the Reverie, while the body sleeps under guard.',
  brought: {
    title: 'Brought out',
    text: 'A bringer-out carries a thing from the Reverie into the waking world. It arrives soft and takes a few breaths to set. Each time, a little light goes out somewhere else in the city, and nobody can choose where.',
    hint: 'Drag a thing down onto a plinth',
    stage: 'Above, the Reverie: pastel dawn clouds with a lantern, a key and a mirror floating in them. Below, a palace courtyard at night with lit windows and three stone plinths. A thing carried down sets on a plinth and becomes real, and the light of one window flows into it.',
    dream: 'Reverie',
    waking: 'Waking',
    things: [
      { id: 'lantern', name: 'A lantern. Press Enter to bring it out.' },
      { id: 'key', name: 'A key. Press Enter to bring it out.' },
      { id: 'mirror', name: 'A mirror. Press Enter to bring it out.' },
    ],
  },
  cells: [
    {
      id: 'skill',
      title: 'A skill that fades',
      text: 'A soldier of sleep wins a power in the Reverie: a blade of light, a step through a wall, fire from the hand. Awake, he can use it for a few hours. Then it runs out, and he has to sleep again to get it back.',
    },
    {
      id: 'cut',
      title: 'The cut',
      text: 'A healer of memory can take one thread out of a whole life: a fear, a face, one night. A good healer leaves the memories around it as they were. A careless one takes some of them too.',
    },
    {
      id: 'licensed',
      title: 'Licensed',
      text: 'Every oneiromancer in the empire holds a licence from the Imperial College. It lists what they may do and for whom, and gives the College the right to look into their dreams.',
    },
    {
      id: 'duel',
      title: 'Duels without marks',
      text: 'Courtiers settle quarrels in the Reverie, and the stake is memory. Every touch costs the loser part of what he remembers: a year, a friend, the woman he meant to marry. He wakes unhurt and does not know what is missing.',
    },
  ],
};
