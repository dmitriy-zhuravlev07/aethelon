/** Revenne page, the engraved plan of the capital Orlenne. Draft text, English. */

export type PlanPlaceId = 'palace' | 'dawn' | 'college' | 'barracks' | 'market' | 'opera' | 'hospital' | 'delisle' | 'stair' | 'gate';
export type PlanSlotId = 'lices' | 'reach' | 'tower';

export interface PlanPlace {
  /** matches PLACE_SPOTS in components/world/revenne/orlenne-places.ts */
  id: PlanPlaceId;
  name: string;
  /** a short line on what it is */
  where: string;
  note: string;
  /** books of “The Forgetting Empress” the place appears in (1–3) */
  books: number[];
}

/** a place that a bringer-out rewrites in the night: it flips between two states */
export interface PlanSlot {
  /** matches SLOTS in components/world/revenne/orlenne-places.ts */
  id: PlanSlotId;
  /** the printed name, and the name written in by hand after the change */
  a: string;
  b: string;
  /** said in the cartouche while it happens: when it turns into b, and when it turns back into a */
  toB: string;
  toA: string;
}

export interface PlanContent {
  title: string;
  /** accessible name of the list of places */
  placesLabel: string;
  /** the line over a change in the cartouche */
  changed: string;
  /** the control that stops the changes */
  pause: string;
  resume: string;
  /** the small clock beside it: time to the next change ({n} is seconds), a change under way, paused */
  timer: { next: string; now: string; held: string };
  /** the river's name, lettered on the plan */
  river: string;
  places: PlanPlace[];
  slots: PlanSlot[];
}

export const map: PlanContent = {
  title: 'A plan of Orlenne',
  placesLabel: 'Places in Orlenne',
  changed: 'Rewritten just now',
  pause: 'Pause the changes',
  resume: 'Let the city change',
  timer: { next: 'Next change in {n} s', now: 'Changing now', held: 'Changes paused' },
  river: 'The Orle',
  places: [
    {
      id: 'palace',
      name: 'Palais Saint-Clair',
      where: 'The empress’s palace',
      note: 'Forty years of rule are run from here, and lately from a bedroom nobody may enter after dark. Every morning the empress finds notes in her sleeve that she does not remember writing.',
      books: [1, 2, 3],
    },
    {
      id: 'dawn',
      name: 'The Garden of Endless Dawn',
      where: 'Beside the empress’s rooms',
      note: 'Odile Marchetti brought it out of a dream: a garden where it is always the minute before sunrise. The empress walks here when she cannot sleep, which is most nights now.',
      books: [2],
    },
    {
      id: 'college',
      name: 'The Imperial College',
      where: 'Seat of the oneiromancers',
      note: 'It teaches, licenses and watches everyone who works in Reverie. A College seal decides who may fight in dreams, who may heal and who may bring things out. Félix Arkadin left two years short of his.',
      books: [1, 2],
    },
    {
      id: 'barracks',
      name: 'The Sleeping Barracks',
      where: 'Quarters of the dream regiments',
      note: 'Rows of beds behind barred doors, guarded day and night. The soldiers here fight in their sleep, and what they bring back lasts only until the next evening.',
      books: [2],
    },
    {
      id: 'market',
      name: 'The Lantern Market',
      where: 'Under the fish market, by night',
      note: 'Memories cut from other people change hands here in sealed glass beads. A first kiss sells for more than a carriage and pair, and the cellar keeps no names.',
      books: [1, 3],
    },
    {
      id: 'opera',
      name: 'Théâtre des Masques',
      where: 'Masquerades every Thursday',
      note: 'The court comes masked, and some of the faces are borrowed for the night from people who are asleep. The first book of the cycle opens at a ball here.',
      books: [1],
    },
    {
      id: 'hospital',
      name: 'Hospital of Saint-Lys',
      where: 'Healers of memory',
      note: 'Nightmares are lifted here, and lost memories are put back where they can be found. Sabine Orlova trained in its wards before the empress took her into the palace.',
      books: [1, 2],
    },
    {
      id: 'delisle',
      name: 'Hôtel Delisle',
      where: 'The chancellor’s residence',
      note: 'Its windows are lit all night. Armand Delisle sleeps three hours, locks his bedroom from the inside and keeps a notebook on every courtier.',
      books: [1, 2, 3],
    },
    {
      id: 'stair',
      name: 'The Unlit Stair',
      where: 'A Scar into Ossmark',
      note: 'A palace stair brought out of a dream and never lit since. It goes down further than the palace does and ends in an abandoned mine in another world.',
      books: [3],
    },
    {
      id: 'gate',
      name: 'Porte des Provinces',
      where: 'The road from the provinces',
      note: 'Every coach from the provinces stops here to be entered in the Table of Ranks. Half the empire dreams of passing this gate, and the clerks know it.',
      books: [1],
    },
  ],
  slots: [
    {
      id: 'tower',
      a: 'Tour de l’Horloge',
      b: 'Lac de l’Heure',
      toB: 'A bringer-out has just worked here: the Clock Tower is now a lake. The hour still strikes under the water.',
      toA: 'The College has undone the work: the lake is the Clock Tower again, and it is running eleven minutes slow.',
    },
    {
      id: 'lices',
      a: 'Place des Lices',
      b: 'Escalier des Nuées',
      toB: 'A bringer-out has just worked here: a stair now rises from the Place des Lices into a cloud. Nobody has yet climbed to the top.',
      toA: 'The stair has faded back into the dream it came from. The Place des Lices is only a square again.',
    },
    {
      id: 'reach',
      a: 'Bras Mort',
      b: 'Île du Phare',
      toB: 'A bringer-out has just worked here: an island with a lighthouse stands in the Bras Mort. Its light is seen only by people who are lost.',
      toA: 'The island has gone under again, lighthouse and all. The Bras Mort is an empty reach of the river.',
    },
  ],
};
