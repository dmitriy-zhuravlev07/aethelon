/** Altessa page, mini-game "Make a stave". Draft text, English.
 *  Two or three runes, in order: the first says what, the second how, the third how much or towards whom.
 *  Named and secret staves are written out; any other set is described from its runes
 *  (see scripts/world/altessa-staves.ts). */
import type { RuneId } from '~/components/world/altessa/runes';

/** what a stave does on the scene; each named stave has its own */
export type StaveFx =
  | 'sky'
  | 'disarm'
  | 'weight'
  | 'arc'
  | 'wall'
  | 'ice'
  | 'funnel'
  | 'calm'
  | 'leap'
  | 'burst'
  | 'hang'
  | 'snap'
  | 'signal'
  | 'keep'
  | 'squall'
  | 'flash'
  | 'boom'
  | 'hail'
  | 'unbind'
  | 'toy'
  | 'lamp'
  | 'rain';

/** how a stave that argues with itself goes wrong */
export type Failure = 'heel' | 'tangle' | 'fizzle' | 'backwind' | 'crack';

export interface NamedStave {
  /** the runes in order */
  runes: RuneId[];
  name: string;
  text: string;
  fx: StaveFx;
  /** how hard it is on the crystal: 1 light, 2 a fighting stave, 3 a strong one; 9 breaks it */
  wear: number;
  /** a stave that only goes off in your own hand */
  failure?: boolean;
}

/** the parts an unnamed stave is described from, one set for each rune */
export interface RuneParts {
  /** first place, what: "A gust" */
  what: string;
  /** second place, how: "that bites cold" */
  how: string;
  /** third place, how much or towards whom: "to the bone" */
  much: string;
  /** what happens on the other deck when this rune leads */
  scene: string;
}

export interface StavesContent {
  title: string;
  lead: string;
  /** accessible name of the rose of runes */
  rose: string;
  /** the roles of the three places in a stave */
  roles: [string, string, string];
  status: { empty: string; one: string; two: string; full: string; broken: string };
  strike: string;
  clear: string;
  /** the button that fits a new crystal once the old one has started to crack */
  refit: string;
  /** the small popover of hints by the buttons: a few slides, switched by the marks at the bottom */
  hints: {
    /** accessible name of the "?" button */
    label: string;
    close: string;
    /** accessible name of a slide mark; {n} and {total} are filled in */
    slide: string;
    prev: string;
    next: string;
    /** how the order of runes is read: one line per place in the stave */
    order: { title: string; steps: { place: string; text: string }[]; note: string };
    /** gentle nudges towards named staves, never the secret ones */
    nudges: { title: string; items: string[] };
    /** a few named staves set out in full */
    examples: { title: string; items: { runes: RuneId[]; name: string; text: string }[] };
  };
  /** accessible name of the scene */
  scene: string;
  /** the caption under the scene before anything is struck */
  idle: string;
  /** a small mark on a stave struck for the first time */
  found: string;
  /** a small mark on a secret stave */
  secret: string;
  /** what a stave that argues with itself does, by kind */
  failures: Record<Failure, { name: string; text: string; wear: number }>;
  /** the closing line of an unnamed stave, for two runes and for three */
  unnamed: [string, string];
  runes: Record<RuneId, RuneParts>;
  named: NamedStave[];
  secrets: NamedStave[];
  book: string;
  /** "{n} of {total}" */
  count: string;
  /** " · {n} secret" */
  countSecret: string;
  empty: string;
  /** accessible name of a stave in the book: "{name}, strike again" */
  reopen: string;
}

export const staves: StavesContent = {
  title: 'Make a stave',
  lead: 'Set two or three runes on the crystal, in order, and strike. The first rune says what, the second how, the third how much or towards whom.',
  rose: 'Twelve runes',
  roles: ['what', 'how', 'how much'],
  status: {
    empty: 'Choose a rune',
    one: 'One more at least',
    two: 'Strike, or add a third',
    full: 'Ready to strike',
    broken: 'The crystal is spent',
  },
  strike: 'Strike',
  clear: 'Clear',
  refit: 'New crystal',
  hints: {
    label: 'Hints',
    close: 'Close hints',
    slide: 'Hint {n} of {total}',
    prev: 'Previous hint',
    next: 'Next hint',
    order: {
      title: 'Reading a stave',
      steps: [
        { place: 'First', text: 'what the stave does' },
        { place: 'Second', text: 'how it does it' },
        { place: 'Third', text: 'how much, or to whom' },
      ],
      note: 'The same runes the other way round make a different stave.',
    },
    nudges: {
      title: 'Where to look',
      items: ['Weight inside a border', 'Wind that carries light', 'Cold that binds', 'Thunder that turns', 'Runes that pull against each other go off in your hand'],
    },
    examples: {
      title: 'Staves to try',
      items: [
        { runes: ['aun', 'tal'], name: 'Hang in the air', text: 'A barrel stays exactly where you put it.' },
        { runes: ['lis', 'kor'], name: 'Disarm', text: 'The blade leaves the hand and spins away.' },
        { runes: ['ren', 'tal', 'vey'], name: 'Wall of wind', text: 'A wall of moving air. Arrows and hooks stop in it.' },
      ],
    },
  },
  scene: 'Your deck at the edge of an island, an enemy ship across the gap, and the clouds a long way down',
  idle: 'Your deck, their deck, and a long way down between them.',
  found: 'New in the book',
  secret: 'Secret stave',

  failures: {
    heel: {
      name: 'Up and down at once',
      text: 'Rise and weight in one stave. It cannot decide whether the ship should go up or down, so it does both, one side each. Your deck heels over, and everything not tied down finds out where the rail is.',
      wear: 2,
    },
    tangle: {
      name: 'Tied and untied',
      text: 'Bind and release in one stave. Every knot on your own deck comes undone and ties itself again, not always to the same thing. The other ship watches with interest.',
      wear: 3,
    },
    fizzle: {
      name: 'Quiet thunder',
      text: 'Thunder told to keep its voice down. There is a flash in your own hand, a small pop and a smell of singed hair. On the other deck, somebody laughs.',
      wear: 2,
    },
    backwind: {
      name: 'Wind with nowhere to go',
      text: 'Downwind, in a calm. There is no wind, so the stave makes a little and sends it the only way it can find: back into your face. Your own sail fills the wrong way.',
      wear: 2,
    },
    crack: {
      name: 'Let go and grab back',
      text: 'The stave lets go and holds on in the same instant. On the other deck nothing happens at all. In your crystal, quite a lot does.',
      wear: 3,
    },
  },

  unnamed: [
    'No master in Serreval has put a name to this one. It works, more or less.',
    'Three runes, no name in any book, and a crack in the crystal to show for it.',
  ],

  runes: {
    aun: {
      what: 'A lift',
      how: 'that climbs',
      much: 'as high as it will go',
      scene: 'On the other deck a barrel leaves the planks, thinks about it, and comes back down.',
    },
    dess: {
      what: 'A weight',
      how: 'that bears down',
      much: 'ten times over',
      scene: 'Their ship settles a hand’s breadth lower in the air, and every man aboard feels it in his knees.',
    },
    vey: {
      what: 'A gust',
      how: 'that runs downwind',
      much: 'towards whoever stands downwind',
      scene: 'A gust crosses the gap and fills their sail from the wrong side. Their deck tilts and somebody swears.',
    },
    kor: {
      what: 'A turn',
      how: 'that spins',
      much: 'round and round',
      scene: 'A barrel on their deck begins to turn on the spot and shows no sign of stopping.',
    },
    tal: {
      what: 'A grip',
      how: 'that holds fast',
      much: 'for as long as the crystal lasts',
      scene: 'Their rigging locks rigid. For a few breaths nobody over there can haul a single line.',
    },
    lis: {
      what: 'A letting-go',
      how: 'that lets go',
      much: 'and then forgets about it',
      scene: 'Somewhere on their mast a knot gives up, and their pennant comes down with it.',
    },
    mer: {
      what: 'A knot',
      how: 'that ties itself on',
      much: 'to the nearest enemy',
      scene: 'A taut line of wind runs from your rail to theirs and holds the two ships together for a moment.',
    },
    ren: {
      what: 'A line',
      how: 'that keeps to a line',
      much: 'no further than the rail',
      scene: 'A bright line is drawn across the gap between the ships, and nobody is in a hurry to cross it.',
    },
    ilu: {
      what: 'A light',
      how: 'that shines',
      much: 'where everyone can see',
      scene: 'A light opens over their deck. It is very good light. It is not much else.',
    },
    sev: {
      what: 'A frost',
      how: 'that bites cold',
      much: 'to the bone',
      scene: 'Frost runs across their planks, and someone sits down harder than he meant to.',
    },
    bra: {
      what: 'A thunderclap',
      how: 'that strikes',
      much: 'all at once',
      scene: 'A short crack of thunder over their deck. Ears ring; nothing burns.',
    },
    hesh: {
      what: 'A hush',
      how: 'that makes no sound',
      much: 'very politely',
      scene: 'The wind drops for a breath, and both crews look up at their sails.',
    },
  },

  named: [
    {
      runes: ['aun', 'lis'],
      name: 'Release to the sky',
      text: 'Rise, then release. The man on the other deck goes up as if the sky had called his name, and every bond that held him to the ship lets go at once. For a moment he is the freest man in the archipelago. Then he falls.',
      fx: 'sky',
      wear: 2,
    },
    {
      runes: ['lis', 'kor'],
      name: 'Disarm',
      text: 'Release, then turn. The sabre leaves its owner’s hand as if it had been waiting for the chance, spins over the gap for everyone to see, and drops into the clouds. Duelling masters say it ends more fights than it starts.',
      fx: 'disarm',
      wear: 2,
    },
    {
      runes: ['dess', 'ren'],
      name: 'Circle of weight',
      text: 'Weight inside a border. Within the ring everything weighs ten times what it did: boots, blades, the hat on your head. Their boarders go down on their knees and the planks groan. Keep the border tight, or you kneel with them.',
      fx: 'weight',
      wear: 2,
    },
    {
      runes: ['bra', 'vey'],
      name: 'Thunder on the wind',
      text: 'Thunder, carried downwind. The bolt does not go straight: the wind takes it over the crates and down onto the man who thought he was in cover. In the route wars they called it the one that finds you.',
      fx: 'arc',
      wear: 2,
    },
    {
      runes: ['ren', 'tal', 'vey'],
      name: 'Wall of wind',
      text: 'Border, hold, downwind. A wall of moving air stands up along the gap. Arrows stop in it as in thick glass, boarding hooks hang on their ropes and drop. Three runes, slow to close, and the one a crew trusts most.',
      fx: 'wall',
      wear: 3,
    },
    {
      runes: ['sev', 'mer'],
      name: 'Ice bond',
      text: 'Cold that binds. Frost runs from his blade to the rail and from his boots to the planks, and in a breath he is part of the ship. It thaws in a quarter of an hour, which in a boarding fight is the same as never.',
      fx: 'ice',
      wear: 2,
    },
    {
      runes: ['kor', 'dess', 'aun'],
      name: 'The funnel',
      text: 'Turn, weight, rise: three runes that ought to argue and, in this order, do not. A funnel of air opens under the other ship and turns it slowly down into the clouds. Tomás Verel brought down more than one ship this way, and does not talk about any of them.',
      fx: 'funnel',
      wear: 3,
    },
    {
      runes: ['hesh', 'ren'],
      name: 'Dead calm',
      text: 'Calm inside a border. The wind stops, the sails hang slack, and no stave works inside the line, your own included: the crystal on your wrist goes dark with everyone else’s. A weapon of last resort. After it, it is just people with knives.',
      fx: 'calm',
      wear: 3,
    },
    {
      runes: ['mer', 'vey'],
      name: 'Tied to the wind',
      text: 'Bind yourself, downwind. For a few heartbeats the wind holds you like a rope, long enough to cross a gap nobody should be able to jump. Landing is not part of the stave.',
      fx: 'leap',
      wear: 2,
    },
    {
      runes: ['tal', 'lis'],
      name: 'Contradiction',
      text: 'Hold, then release, in the same breath. The stave tries to do both and settles the argument the shortest way it knows: in your hand. Every rune master does this once. The ones who do it twice end up teaching.',
      fx: 'burst',
      wear: 9,
      failure: true,
    },
    {
      runes: ['aun', 'tal'],
      name: 'Hang in the air',
      text: 'Rise, then hold. The barrel lifts off the deck to the height you meant and stays there until somebody needs it. Dockhands use this stave far more than soldiers do.',
      fx: 'hang',
      wear: 1,
    },
    {
      runes: ['tal', 'aun'],
      name: 'Held and hauled',
      text: 'Hold, then rise: the same pair as hanging a thing in the air, the other way round. The barrel is held and hauled up at once, harder and harder, until the hold snaps. It will come down somewhere. Possibly here.',
      fx: 'snap',
      wear: 1,
    },
    {
      runes: ['vey', 'ilu'],
      name: 'Signal fire',
      text: 'Downwind, light. A spark leaves your hand and the wind carries it to whoever you have in mind, across miles of open sky. Ships call each other this way in fog. Smugglers call each other this way more.',
      fx: 'signal',
      wear: 1,
    },
    {
      runes: ['sev', 'hesh'],
      name: 'Still cold',
      text: 'Cold without wind. Air that does not move keeps meat for a month and milk for a week. Every ship’s cook knows this stave, and not one of them calls it magic.',
      fx: 'keep',
      wear: 1,
    },
    {
      runes: ['bra', 'kor'],
      name: 'Squall',
      text: 'Thunder, turning. A short whirling squall drops onto the other deck, takes the hats, fills the sail from every side at once and is gone. It hurts nobody much. It makes everything after it easier.',
      fx: 'squall',
      wear: 2,
    },
    {
      runes: ['ilu', 'bra'],
      name: 'Thunderflash',
      text: 'Light that strikes. A flash over their deck, as bright as the noon sun looked at straight. For a count of ten nobody over there can see a thing, and on a deck a count of ten is a long time.',
      fx: 'flash',
      wear: 2,
    },
    {
      runes: ['kor', 'vey'],
      name: 'The boom swings',
      text: 'Turn, downwind. The wind gets behind their sail and swings the boom across the deck, low and hard. Sailors fear a gybe more than most staves. This one just arrives on purpose.',
      fx: 'boom',
      wear: 2,
    },
    {
      runes: ['dess', 'sev'],
      name: 'Hail',
      text: 'Weight and cold. The damp in the air freezes, grows heavy and comes down on their deck in stones the size of peas. Nobody is badly hurt. Everybody is busy.',
      fx: 'hail',
      wear: 2,
    },
  ],

  secrets: [
    {
      runes: ['lis', 'mer', 'ren'],
      name: 'The unbinding',
      text: 'Release, bind, border. The stave that loosens the bonds of a whole island, and the one Tomás Verel was sent away from Serreval for carving. For a moment the island remembers it was never meant to stay here. Then the old stave of the archipelago, the one nobody remembers in full, takes it back.',
      fx: 'unbind',
      wear: 9,
    },
    {
      runes: ['ilu', 'dess', 'lis'],
      name: 'A lamp for below',
      text: 'Light, weight, let go. Navigators drop these on long nights to see how deep the clouds go. Most go out. This one went on shining a long way down, and something down there shone back.',
      fx: 'lamp',
      wear: 1,
    },
    {
      runes: ['kor', 'aun', 'sev'],
      name: 'Rain from below',
      text: 'Turn, rise, cold. The stave twists a cloud up out of the sea below, chills it and wrings it out over your own deck. On islands that count water by the cup, every cistern-keeper would pay for it, which is why nobody on Valcera has been taught it.',
      fx: 'rain',
      wear: 3,
    },
    {
      runes: ['aun', 'vey', 'tal'],
      name: 'The toy boat',
      text: 'Rise, downwind, hold. Tomás Verel carves this one into toy boats for the children of whatever harbour he is drinking in. A boat the length of your hand lifts off the deck, chooses a heading and keeps it, with great seriousness, past both crews and out of sight. Nobody has ever seen one come down.',
      fx: 'toy',
      wear: 1,
    },
  ],

  book: 'Book of staves',
  count: '{n} of {total}',
  countSecret: ' · {n} secret',
  empty: 'Nothing here yet. Staves with a name are written in once you strike them.',
  reopen: '{name}, strike again',
};
