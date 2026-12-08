/** Revenne page, Heart and Will block ("Under the edge of sleep"). Draft text, English. */
export interface LensContent {
  title: string;
  text: string;
  /** one line on what to do */
  hint: string;
  /** what the stage shows, for screen readers */
  stage: string;
  /** small label that travels with the lens */
  label: string;
  /** name of the lens for keyboard and screen-reader users */
  grip: string;
}

export const lens: LensContent = {
  title: 'Under the edge of sleep',
  text: 'When the world broke, the Heart of Memory fell into Revenne. Its power did not settle in stone or water. It gathered in sleep, in a layer called the Reverie. Everyone who sleeps brushes against its edge every night and wakes with nothing more than a dream, so for most people the world stays exactly as it is. Only oneiromancers go down into the Reverie on purpose, and only they can change what they find there.',
  hint: 'Move over the room to see under it. Press and hold to look further.',
  stage:
    'A palace bedroom at night: a canopied bed with a sleeper, a tall window onto a moonlit park, a desk with one candle. Under the lens the same room shows in the Reverie: the window opens onto a sea at dawn, and a marble staircase climbs into clouds under the ceiling.',
  label: 'Reverie',
  grip: 'The dream lens. Use the arrow keys to move it; Enter widens it.',
};
