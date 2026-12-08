/** Revenne page, mini-game "The Dream Book" (Сонник). Draft text, English.
 *  A reading is assembled from the parts of the three chosen fragments (see scripts/world/revenne-sonnik.ts). */

export type FragmentId = 'lighthouse' | 'stair' | 'mask' | 'door' | 'candle' | 'horse' | 'key' | 'swallows' | 'garden';
export type BranchId = 'fighter' | 'healer' | 'bringer';

export interface SonnikFragment {
  id: FragmentId;
  /** the short visible name under the medallion */
  name: string;
  /** what the picture shows, for screen readers */
  alt: string;
  /** the dreamer this fragment names: "The Watcher" */
  dreamer: string;
  /** "who …", completes "A dreamer who …" */
  who: string;
  /** "of …", completes "the skill of …" */
  skill: string;
  /** how long the skill holds: completes "It holds …" */
  holds: string;
  /** what a bringer-out would make of it: "a small white lighthouse" */
  thing: string;
  /** where it would appear: "in the harbour" */
  place: string;
  /** the strange condition, with its own leading punctuation: ", visible only to those who are lost" */
  odd: string;
  /** why the reading leans to a branch, said through this fragment */
  tell: string;
}

export interface SonnikContent {
  title: string;
  lead: string;
  /** accessible name of the frame */
  frame: string;
  /** the line under the frame while composing; {n} = fragments still to choose */
  status: { empty: string; more: string; one: string; full: string };
  /** one quiet line on how to choose */
  hint: string;
  /** accessible name of a placed fragment inside the frame: "{name}, take out" */
  takeOut: string;
  read: string;
  again: string;
  /** the four parts of a reading */
  labels: { dreamer: string; branch: string; skill: string; bringer: string };
  /** "A dreamer {who}." */
  dreamerLine: string;
  /** "From this dream one brings out the skill of {skill}. It holds {holds}." */
  skillLine: string;
  /** "{Thing} would appear {place}{odd}." */
  bringerLine: string;
  branches: Record<BranchId, { name: string; text: string }>;
  book: string;
  /** "{n} of {total}" */
  count: string;
  empty: string;
  /** accessible name of a dream in the book: "{dreamer}, read again" */
  reopen: string;
  fragments: SonnikFragment[];
}

export const sonnik: SonnikContent = {
  title: 'The Dream Book',
  lead: 'Every house in Orlenne keeps a dream book. Set three pieces of a dream in the mirror, and an oneiromancer of the College will tell you what kind of dreamer you are.',
  frame: 'The mirror of the dream',
  status: {
    empty: 'Choose three pieces of a dream',
    more: '{n} more to choose',
    one: 'One more to choose',
    full: 'The dream is ready to be read',
  },
  hint: 'Tap a piece or drag it into the mirror; tap it again to take it out.',
  takeOut: '{name}, take out of the dream',
  read: 'Read the dream',
  again: 'Dream again',
  labels: { dreamer: 'The dreamer', branch: 'The leaning', skill: 'Brought out', bringer: 'Had a bringer-out seen it' },
  dreamerLine: 'A dreamer {who}.',
  skillLine: 'From this dream one brings out the skill of {skill}. It holds {holds}.',
  bringerLine: '{thing} would appear {place}{odd}.',
  branches: {
    fighter: {
      name: 'Fighter',
      text: 'Your dreams keep their shape when someone pushes against them. The College would send you to a dream regiment, where the barracks are guarded bedrooms.',
    },
    healer: {
      name: 'Healer',
      text: 'In any dream you notice first what hurts. The College would place you at a hospital or in a noble house, cutting out what people cannot bear to remember.',
    },
    bringer: {
      name: 'Bringer-out',
      text: 'What you dream lingers for a moment after you wake. There are perhaps twenty like you in the empire, and the College would send a carriage tonight.',
    },
  },
  book: 'Dream book',
  count: '{n} of {total}',
  empty: 'No dreams written down yet',
  reopen: '{dreamer}, read again',
  fragments: [
    {
      id: 'lighthouse',
      name: 'Lighthouse',
      alt: 'A small white lighthouse on a single rock, floating in the air, its lamp lit',
      dreamer: 'The Watcher',
      who: 'who always finds the shore, even in other people’s dreams',
      skill: 'not drowning',
      holds: 'until the next high tide',
      thing: 'a small white lighthouse',
      place: 'in the harbour',
      odd: ', visible only to those who are lost',
      tell: 'The lighthouse gives it away: you look for the ones who have lost their way.',
    },
    {
      id: 'stair',
      name: 'Stair',
      alt: 'A short flight of marble stairs whose top steps turn into cloud',
      dreamer: 'The Climber',
      who: 'who climbs out of every fall before waking',
      skill: 'never missing a step in the dark',
      holds: 'for as many hours as you slept',
      thing: 'a marble stair that ends in cloud',
      place: 'on the roof of the Senate',
      odd: ', never quite where it stood the day before',
      tell: 'The stair gives it away: you go up to meet whatever is coming.',
    },
    {
      id: 'mask',
      name: 'Mask',
      alt: 'A gilded masquerade mask with a silk ribbon, a piece of night sky in its eye holes',
      dreamer: 'The Masquer',
      who: 'who is never quite the same person twice in one night',
      skill: 'speaking in another person’s voice',
      holds: 'until someone calls you by your own name',
      thing: 'a gilded mask with stars in its eyes',
      place: 'in the empress’s ballroom',
      odd: ', and every witness would describe it differently',
      tell: 'The mask gives it away: you change your face before the dream does.',
    },
    {
      id: 'door',
      name: 'Door',
      alt: 'A tall palace door standing alone in calm sea water, half open, candlelight inside',
      dreamer: 'The Guest',
      who: 'who walks into other people’s dreams without knocking',
      skill: 'finding the way out of any room',
      holds: 'until you next close a door behind you',
      thing: 'a palace door standing in the water',
      place: 'in the middle of the river',
      odd: ', there only while nobody looks straight at it',
      tell: 'The door gives it away: you never leave a dream empty-handed.',
    },
    {
      id: 'candle',
      name: 'Candle',
      alt: 'A lit candle in a silver holder under clear water, a few bubbles rising',
      dreamer: 'The Diver',
      who: 'who stays calm where others wake in a sweat',
      skill: 'holding your breath as long as a candle burns',
      holds: 'until the candle you woke to burns down',
      thing: 'a candle that burns under water',
      place: 'at the bottom of the palace fountain',
      odd: ', there only between midnight and the first bell',
      tell: 'The candle gives it away: you keep alight what ought to go out.',
    },
    {
      id: 'horse',
      name: 'Horse',
      alt: 'A white horse on a polished parquet floor that ends in mid-air at its hooves',
      dreamer: 'The Rider',
      who: 'who never sleeps in the same dream twice',
      skill: 'staying in the saddle of anything that moves',
      holds: 'until noon',
      thing: 'a white horse on a square of parquet',
      place: 'in the courtyard of the College',
      odd: ', and nobody could bring themselves to touch it',
      tell: 'The horse gives it away: you go forward before you think.',
    },
    {
      id: 'key',
      name: 'Key',
      alt: 'An ornate old key made of pale moonlight, with a silk tassel',
      dreamer: 'The Locksmith',
      who: 'who remembers the dreams that others lose',
      skill: 'opening a lock by listening to it',
      holds: 'until you tell anyone how',
      thing: 'a key cast from moonlight',
      place: 'on the steps of the archive',
      odd: ', remembered by people who never saw it',
      tell: 'The key gives it away: you open what others have locked away inside themselves.',
    },
    {
      id: 'swallows',
      name: 'Swallows',
      alt: 'A small flock of swallows flying out of an open book',
      dreamer: 'The Reader',
      who: 'who dreams in words and wakes with them still on the tongue',
      skill: 'reading a letter without breaking the seal',
      holds: 'until the swallows leave for the south',
      thing: 'a flock of swallows that never lands',
      place: 'over the public library',
      odd: ', and the city would argue about it for a year',
      tell: 'The swallows give it away: the words you dream fly off the page.',
    },
    {
      id: 'garden',
      name: 'Garden',
      alt: 'A tiny clipped garden with a fountain on a round island of grass, lit by a pastel dawn',
      dreamer: 'The Gardener',
      who: 'who comes back to the same place every night and finds it grown',
      skill: 'sleeping a whole night in a single hour',
      holds: 'until the next sunrise',
      thing: 'a clipped garden on a round island',
      place: 'in the lake of the regular park',
      odd: ', where it would always be the hour before dawn',
      tell: 'The garden gives it away: you tend a dream until it is real enough to stay.',
    },
  ],
};
