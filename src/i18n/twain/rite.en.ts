/** Twain page, mini-game "The Rite of Meeting". Draft text, English. Nine Totems follow docs/03-lore-theses.md;
 *  heron and stag follow the lore as well; the hare is a new draft. */

export type RiteStepId = 'door' | 'light' | 'track' | 'altar';
export type RiteOptionId =
  | 'oak'
  | 'hedge'
  | 'field'
  | 'candle'
  | 'moon'
  | 'dawn'
  | 'forest'
  | 'stops'
  | 'circle'
  | 'key'
  | 'feather'
  | 'stone';
export type TotemId = 'wolf' | 'lynx' | 'bear' | 'hawk' | 'boar' | 'fox' | 'snake' | 'raven' | 'turtle' | 'heron' | 'hare' | 'stag';

export interface RiteShade {
  id: string;
  name: string;
  twist: string;
}

export interface RiteTotem {
  id: TotemId;
  name: string;
  /** how the Totem holds itself: one line */
  manner: string;
  merging: string;
  thread: string;
  eyes: string;
  price: string;
  /** [the shade of those who walk alone, the shade of those who walk with others] */
  shades: [RiteShade, RiteShade];
}

export interface RiteStep {
  id: RiteStepId;
  /** the line above the three cards */
  prompt: string;
  /** visible caption under each card, also its accessible name */
  options: { id: RiteOptionId; label: string }[];
}

export interface RiteContent {
  title: string;
  lead: string;
  /** accessible name of the four candles; "{n}" is the step being chosen, "{total}" the number of steps */
  progress: string;
  /** phones: the button that takes the picture standing in the middle of the row */
  choose: string;
  steps: RiteStep[];
  /** the line shown while the dark falls, before the Totem appears */
  dark: string;
  /** the labels inside the result card */
  facets: { merging: string; thread: string; eyes: string; price: string };
  /** heading of the pair of shades on the card */
  shades: string;
  /** under the shade the walker did not get */
  otherShade: string;
  /** label of the four small pictures of the path that was walked */
  path: string;
  again: string;
  bestiary: string;
  /** "{n} of {total}" */
  count: string;
  notYet: string;
  /** accessible name of a found slot: "{name}, open" */
  open: string;
  totems: RiteTotem[];
}

export const rite: RiteContent = {
  title: 'The Rite of Meeting',
  lead: 'Everyone in Calvere meets their Totem once, in youth, on an evening the priest chooses. Four choices, made quickly and without explaining them, and something steps out of the dark that will walk beside you for the rest of your life.',
  progress: 'Choice {n} of {total}',
  choose: 'Choose',
  steps: [
    {
      id: 'door',
      prompt: 'Choose a door',
      options: [
        { id: 'oak', label: 'An oak door with light under it' },
        { id: 'hedge', label: 'A low door in a thorn hedge' },
        { id: 'field', label: 'A door alone in a snowy field' },
      ],
    },
    {
      id: 'light',
      prompt: 'Choose a light',
      options: [
        { id: 'candle', label: 'A candle that does not flicker' },
        { id: 'moon', label: 'Moonlight on a stone floor' },
        { id: 'dawn', label: 'The first line of dawn' },
      ],
    },
    {
      id: 'track',
      prompt: 'Choose a track in the snow',
      options: [
        { id: 'forest', label: 'Paw prints into the forest' },
        { id: 'stops', label: 'Bird prints that stop' },
        { id: 'circle', label: 'Heavy prints around a stone' },
      ],
    },
    {
      id: 'altar',
      prompt: 'Choose what lies on the altar',
      options: [
        { id: 'key', label: 'An iron key' },
        { id: 'feather', label: 'A grey feather' },
        { id: 'stone', label: 'A river stone' },
      ],
    },
  ],
  dark: 'The candles go out.',
  facets: { merging: 'Merging', thread: 'Thread', eyes: 'Through its eyes', price: 'Price' },
  shades: 'Two shades',
  otherShade: 'The other shade',
  path: 'Your rite',
  again: 'Walk the rite again',
  bestiary: 'Bestiary',
  count: '{n} of {total}',
  notYet: 'Not met yet',
  open: '{name}, open',
  totems: [
    {
      id: 'wolf',
      name: 'Wolf',
      manner: 'Stands still with its head low, looking straight ahead, alert and patient.',
      merging: 'You feel every enemy around you, even the ones behind your back.',
      thread: 'Long and strong: the wolf ranges far without losing strength.',
      eyes: 'Follows a trail a week old.',
      price: 'Hard to leave a fight while an enemy is still on his feet.',
      shades: [
        { id: 'lone', name: 'Lone wolf', twist: 'Stronger when alone.' },
        { id: 'leader', name: 'Leader', twist: 'Sharpens the senses of allies close by.' },
      ],
    },
    {
      id: 'lynx',
      name: 'Lynx',
      manner: 'Crouches low with its ears forward, always a moment away from the spring.',
      merging: 'A leap five times your height, and claws that tear through mail.',
      thread: 'Short, but almost impossible to break.',
      eyes: 'Sees at dusk as clearly as by day.',
      price: 'Strength for one rush, then you need a breath.',
      shades: [
        { id: 'ambush', name: 'Ambush', twist: 'The first strike always comes unexpected.' },
        { id: 'chase', name: 'Chase', twist: 'Never loses its quarry from sight.' },
      ],
    },
    {
      id: 'bear',
      name: 'Bear',
      manner: 'Heavy and calm; it turns its head only when it has decided to.',
      merging: 'Your body takes the blows, and your strength breaks doors.',
      thread: 'Thick, and it lashes like a flail.',
      eyes: 'Smells wounds and sickness in people and in beasts.',
      price: 'Slowness.',
      shades: [
        { id: 'rogue', name: 'Rogue', twist: 'The worse it is wounded, the harder it hits.' },
        { id: 'wall', name: 'Wall', twist: 'Holds the line for three.' },
      ],
    },
    {
      id: 'hawk',
      name: 'Hawk',
      manner: 'Hangs in the air on half-open wings, head turned down, watching.',
      merging: 'For a few heartbeats the world moves slower for you.',
      thread: 'You can throw the Totem at a target like a stone from a sling.',
      eyes: 'Sees the battlefield from above, for miles.',
      price: 'After the slowing the world takes a moment to catch up: you sway, your aim slips. Two or three times in a fight, no more.',
      shades: [
        { id: 'hunter', name: 'Hunter', twist: 'The slowing lasts longer.' },
        { id: 'watcher', name: 'Watcher', twist: 'Sees farther.' },
      ],
    },
    {
      id: 'boar',
      name: 'Boar',
      manner: 'Plants its feet and lowers its head. It has already decided to charge.',
      merging: 'Ram and fury; you feel no wound until the fight is over.',
      thread: 'Short; it drags the Totem after you into the attack.',
      eyes: 'Senses water, roots, hollows and tunnels under the ground.',
      price: 'When the fight is over, every wound arrives at once.',
      shades: [
        { id: 'berserker', name: 'Berserker', twist: 'Stronger with every wound.' },
        { id: 'stubborn', name: 'Stubborn', twist: 'Nothing can knock you off your feet.' },
      ],
    },
    {
      id: 'fox',
      name: 'Fox',
      manner: 'Sits with its tail around its paws, head tilted, watching you sideways.',
      merging: 'In an instant you change places with your Totem.',
      thread: 'Thin, almost invisible to anyone else.',
      eyes: 'Catches a lie in the manner of someone else’s Totem.',
      price: 'Each exchange costs more strength than the one before.',
      shades: [
        { id: 'trickster', name: 'Trickster', twist: 'The exchange is faster.' },
        { id: 'diplomat', name: 'Diplomat', twist: 'Reads other Totems like an open book.' },
      ],
    },
    {
      id: 'snake',
      name: 'Snake',
      manner: 'Lies in a loose coil, head raised and still, tongue just out.',
      merging: 'Suppleness, and strikes nobody can step away from.',
      thread: 'Coils and chokes, and can catch another person’s thread.',
      eyes: 'Feels the warmth of bodies through walls.',
      price: 'The Totem has to get right up close.',
      shades: [
        { id: 'venom', name: 'Venom', twist: 'A bite from the Totem numbs an enemy’s Totem, and the enemy loses his gift.' },
        { id: 'constrictor', name: 'Constrictor', twist: 'A grip on the thread that nobody breaks out of.' },
      ],
    },
    {
      id: 'raven',
      name: 'Raven',
      manner: 'Perches on nothing, wings folded, and looks at you with one eye.',
      merging: 'You see the fight from above and know a moment early where the blow will fall.',
      thread: 'It remembers the way: the Totem always finds its road back.',
      eyes: 'Remembers everything it has seen, every detail.',
      price: 'While you watch from above, you feel your own body less.',
      shades: [
        { id: 'scavenger', name: 'Scavenger', twist: 'Finds the weak place in any defence.' },
        { id: 'strategist', name: 'Strategist', twist: 'Sees the whole formation at once.' },
      ],
    },
    {
      id: 'turtle',
      name: 'Turtle',
      manner: 'Walks slowly, shell high, head stretched forward.',
      merging: 'The thread stretches into a dome that holds against a battering ram.',
      thread: 'The strongest of all threads, and the slowest.',
      eyes: 'Lies in wait for hours and breathes under water.',
      price: 'While you hold the dome, you cannot attack.',
      shades: [
        { id: 'shell', name: 'Shell', twist: 'A smaller dome that holds against anything.' },
        { id: 'shield', name: 'Shield', twist: 'A wider dome that covers the whole party.' },
      ],
    },
    {
      id: 'heron',
      name: 'Heron',
      manner: 'Stands on one leg, neck curved, restless, as if about to take flight.',
      merging: 'While you stand still, nobody notices you, neither people nor their Totems. The longer you wait, the harder the first blow; after a long wait it finds the gap in any armour.',
      thread: 'A blow through the thread: your thrust lands where the heron stands. Send it across the hall and strike an enemy at the far wall without moving.',
      eyes: 'Sees the smallest movement and knows who is about to move before they do.',
      price: 'Everything rests on stillness. In the crush of close fighting the gift fades, and a heron’s bearer fights like anyone else.',
      shades: [
        { id: 'spear', name: 'Spear', twist: 'The first blow is crushing.' },
        { id: 'shadow', name: 'Shadow by the water', twist: 'The stillness hides not only you but whoever stands beside you.' },
      ],
    },
    {
      id: 'hare',
      name: 'Hare',
      manner: 'Sits upright with its ears raised, perfectly still, listening.',
      merging: 'You hear a blow before it is thrown and are already a step aside.',
      thread: 'Springy: one tug and it snaps you back to wherever the hare sits, out of a ring of blades.',
      eyes: 'Sees almost all the way round and hears a whisper through a wall.',
      price: 'When the hare bolts, you bolt with it, even when you meant to stand your ground.',
      shades: [
        { id: 'runner', name: 'Runner', twist: 'The thread snaps you back from twice as far.' },
        { id: 'warren', name: 'Warren', twist: 'Hears for everyone near you, and your allies get the warning too.' },
      ],
    },
    {
      id: 'stag',
      name: 'Stag',
      manner: 'Stands tall under broad antlers, head raised, looking into the distance.',
      merging: 'A ramming rush, and a bellow that buckles the knees of the enemy.',
      thread: 'It leads to the goal: whoever walks with a stag never loses the way.',
      eyes: 'Senses danger early, by the trembling of the ground.',
      price: 'When the Totem is wounded, the pain is worse than for anyone else.',
      shades: [
        { id: 'wanderer', name: 'Wanderer', twist: 'Leads a party where there are no paths.' },
        { id: 'banner', name: 'Banner', twist: 'The bellow lifts your own side.' },
      ],
    },
  ],
};
