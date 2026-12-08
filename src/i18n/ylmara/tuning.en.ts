/** Ylmara page, mini-game "Tuning the Resonance". Draft text, English. */
export type TuningId = 'growth' | 'healing' | 'call' | 'silence';

export interface TuningLever {
  label: string;
  /** words under the track: two for a plain lever (left, right), three for strength (left, middle, right) */
  steps: string[];
}

export interface TuningContent {
  title: string;
  lead: string;
  /** accessible name of the scene */
  scene: string;
  /** accessible name of the row of targets */
  pick: string;
  /** one line at the top of the controls: what to do */
  how: string;
  /** the same, shorter, for phones */
  howShort: string;
  frequency: TuningLever;
  strength: TuningLever;
  overtone: TuningLever;
  /** closeness of one lever to the target */
  marks: { far: string; close: string; there: string };
  /** label under the match ring */
  match: string;
  sound: string;
  again: string;
  /** the live status line under the button */
  status: {
    mute: string;
    cold: string;
    cool: string;
    warm: string;
    ready: string;
    against: string;
    thinning: string;
    still: string;
    miss: string;
  };
  /** the two headings inside a result card */
  use: string;
  danger: string;
  /** the last result (Silence) is a secret: no tab and no journal slot until it is found */
  results: { id: TuningId; title: string; caption: string; use: string; danger: string }[];
}

export const tuning: TuningContent = {
  title: 'Tune to the forest',
  lead: 'In Ylmara, healing a wound, growing a wall and calling a beast are the same act: a resonant finds the wave the forest answers to and holds it. Choose what to ask for, then bring your wave onto the forest’s.',
  scene: 'A forest clearing at night. Your wave and the wave the forest answers to run across it.',
  pick: 'What to ask the forest for',
  how: 'Move the three levers until your bright line lies on the coloured one, then sound it.',
  howShort: 'Lay your bright line on the coloured one.',
  frequency: { label: 'Frequency', steps: ['Few waves', 'Many waves'] },
  strength: { label: 'Strength', steps: ['Against', 'Flat', 'Tall'] },
  overtone: { label: 'Overtone', steps: ['Smooth', 'Ridged'] },
  marks: { far: 'far', close: 'close', there: 'there' },
  match: 'match',
  sound: 'Sound it',
  again: 'Tune again',
  status: {
    mute: 'Your line is flat. The forest goes on humming without it.',
    cold: 'The forest is not listening yet.',
    cool: 'A few spores wake. You are getting closer.',
    warm: 'The grass turns towards the sound. Almost there.',
    ready: 'The two lines lie together. Sound it.',
    against: 'You are sounding against the forest. Somewhere under your wave, its low hum falters.',
    thinning: 'The forest’s hum is thinning, as if something were swallowing it. The clearing goes dark.',
    still: 'You can no longer hear the forest at all. Sound it and see what happens.',
    miss: 'The wave goes out across the clearing, and nothing answers. Bring the lines closer first.',
  },
  use: 'How resonants use it',
  danger: 'What makes it dangerous',
  results: [
    {
      id: 'growth',
      title: 'Growth',
      caption: 'The moss splits, and shoots climb towards the sound.',
      use: 'Gardeners hold this note for hours, in shifts, to raise a wall, a bridge or a hall. Ardwyn was sung up out of a single ash by four generations of the same family.',
      danger: 'Growth does not stop where you meant it to. A tired gardener who lets the note slip can push a root through a sleeping man, or close a door that will never open again.',
    },
    {
      id: 'healing',
      title: 'Healing',
      caption: 'The old wound in the tree fills with light and closes.',
      use: 'Fen healers close cuts, knit bones and draw out fever this way. It is the one thing Ylmara will sell abroad at any price. The wound does not vanish: the body is asked to do in a minute what it would do in a month.',
      danger: 'The body pays for that month all at once. Heal someone too often and they grow thin and old before their time, or start healing over things that were never wounds.',
    },
    {
      id: 'call',
      title: 'Call',
      caption: 'Something very large steps out of the thicket and waits.',
      use: 'Knights call their mounts with it, and lords call whatever lives in their domain. A strong Call brings a herd out of the woods, or a single animal from three valleys away.',
      danger: 'The forest decides what comes. Not every beast that hears the Call was bred by anyone, and the ones that got away from their breeders answer too.',
    },
    {
      id: 'silence',
      title: 'Silence',
      caption: 'Everything stops. For a moment the forest cannot hear anything at all, you included.',
      use: 'A wave set exactly against a hum cancels it. A resonant who turns this on her own hum drops out of the whole: beasts stop scenting her, the forest stops noticing her, the Order cannot find her. Only one girl in Ylmara is known to do it. She taught herself as a child, hiding.',
      danger: 'While the silence holds she cannot grow, heal or call anything, and nothing can heal her. The longer it lasts, the harder it is to find her own voice again.',
    },
  ],
};
