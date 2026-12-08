/** Altessa page, Heart and Will block ("Hold"). Draft text, English. */
export interface HoldContent {
  title: string;
  text: string;
  /** one line on what to do */
  hint: string;
  /** under the stage: the whole archipelago is held the same way */
  caption: string;
  /** what the stage shows, for screen readers */
  stage: string;
  /** name of the stage as a control, for keyboard and screen-reader users */
  grip: string;
}

export const hold: HoldContent = {
  title: 'Everything pulls away',
  text: 'When the world broke, the Heart of Freedom fell into Altessa, and it wants everything loose of everything else. Weight is weak here: a dropped cup takes its time to reach the floor. The land cracked and rose into the sky in pieces, and the crystals in the rock push away from the core and from one another. A crystal nobody has bound will work its way out of a wall in a season. Only runes can hold this force. Each rune sets one limit or one direction, and a stave is an exact sequence of them.',
  hint: 'Press and hold the island. Let go, and it comes apart again.',
  caption: 'The whole archipelago is held the same way, by one ancient stave. Parts of it have worn away, and nobody remembers the full text.',
  stage:
    'A broken piece of an island: sunlit rock with a small tree on top, roots hanging from its underside and pale violet crystals set in the stone, ringed by the runes of an old stave. Left alone, the rock splits and the pieces drift upward while the crystals slide out and float away. Held, the runes light up one by one and lines of light pull every piece back into place.',
  grip: 'The island. Press and hold, or hold Space, to bind it with the stave.',
};
