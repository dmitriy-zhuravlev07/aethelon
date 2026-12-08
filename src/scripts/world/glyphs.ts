export type PartId = 'core' | 'capacitor' | 'valve' | 'flywheel' | 'lens' | 'conductor' | 'spring' | 'regulator';

// glyphs drawn in a 40×40 box around 0,0
export const GLYPH: Record<PartId, string> = {
  core: 'M0 -14 L12 -7 L12 7 L0 14 L-12 7 L-12 -7 Z M0 -6 L5 -3 L5 3 L0 6 L-5 3 L-5 -3 Z',
  capacitor: 'M-5 -13 L-5 13 M5 -13 L5 13 M-14 0 L-5 0 M5 0 L14 0',
  valve: 'M-13 -9 L13 9 L13 -9 L-13 9 Z M0 0 L0 -15 M-5 -15 L5 -15',
  flywheel: 'M0 0 m-13 0 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 M0 -13 L0 13 M-13 0 L13 0 M-9 -9 L9 9 M9 -9 L-9 9',
  lens: 'M0 0 m-14 0 a14 8 0 1 0 28 0 a14 8 0 1 0 -28 0 M-6 -2 Q0 -6 6 -2',
  // a straight copper rod with a crystal point
  conductor: 'M-14 10 L8 -8 M8 -8 L10 -15 L15 -10 Z M-10 6 L-6 10 M-4 1 L0 5',
  // a coil between two end plates
  spring: 'M-13 -9 V9 M13 -9 V9 M-13 0 C-10 -8 -6 -8 -6 0 C-6 8 -2 8 -2 0 C-2 -8 2 -8 2 0 C2 8 6 8 6 0 C6 -8 10 -8 13 0',
  regulator: 'M0 0 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M0 0 L7 -7 M0 -12 L0 -15 M12 0 L15 0 M-12 0 L-15 0',
};

/** sheet numbers of the Workbench: the tabs and the sheet's own title */
export const NUMERALS = ['I', 'II', 'III', 'IV'];
