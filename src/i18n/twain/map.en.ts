/** Twain page, the map of the kingdom of Calvere. Draft text, English. */

export type RegionId = 'crown' | 'corvel' | 'vos' | 'merenne' | 'hush';

export type PlaceId =
  | 'aubrelle'
  | 'esterlay'
  | 'brecy'
  | 'corvel'
  | 'gannet'
  | 'wrack'
  | 'hautvos'
  | 'ysel'
  | 'grimault'
  | 'merenne'
  | 'verac'
  | 'briar'
  | 'stilllake'
  | 'ombre'
  | 'lantern';

export interface KingdomPlace {
  /** matches PLACE_SPOTS in components/world/twain/kingdom-places.ts */
  id: PlaceId;
  name: string;
  /** the short note written in the place's cartouche */
  note: string;
  /** books of “The Quiet Crown” the place appears in (1–3) */
  books: number[];
}

export interface KingdomRegion {
  /** matches REGION_SPOTS in components/world/twain/kingdom-places.ts and the arms file name */
  id: RegionId;
  name: string;
  /** one line, under the name on the banner and in the list of regions */
  line: string;
  text: string;
  places: KingdomPlace[];
}

export interface KingdomFeature {
  /** matches FEATURE_SPOTS in components/world/twain/kingdom-places.ts */
  id: 'sea' | 'aube' | 'mere';
  name: string;
}

export interface KingdomMapContent {
  title: string;
  lead: string;
  /** accessible name of the list of regions */
  legend: string;
  /** the control that zooms back out */
  back: string;
  /** accessible prefixes of the buttons that move to the neighbouring region */
  prev: string;
  next: string;
  /** accessible name of the list of places in a region */
  places: string;
  /** names of the sea and rivers drawn on the map (decorative) */
  features: KingdomFeature[];
  regions: KingdomRegion[];
}

export const map: KingdomMapContent = {
  title: 'The kingdom of Calvere',
  lead: 'Five regions under a crown nobody is wearing. Each keeps its own customs, its own saints and its own account of the last war. Choose a region to look closer.',
  legend: 'Regions of Calvere',
  back: 'Back to the kingdom',
  prev: 'Previous region',
  next: 'Next region',
  places: 'Places',
  features: [
    { id: 'aube', name: 'Aube' },
    { id: 'mere', name: 'Mere' },
  ],
  regions: [
    {
      id: 'crown',
      name: 'The Crownlands',
      line: 'Flat, rich country around a throne that stands empty.',
      text: 'Wheat and water meadows along the Aube, with Aubrelle in the middle of them. The great houses keep town residences here so as not to miss a word said at court. Since the king died the council has met every morning, and every morning both claimants send someone to listen.',
      places: [
        {
          id: 'aubrelle',
          name: 'Aubrelle',
          note: 'The capital, on both banks of the Aube. In the cathedral of the Two Lights, Light keeps the north door and Shadow the south, and both claim the altar.',
          books: [1, 2, 3],
        },
        {
          id: 'esterlay',
          name: 'Esterlay',
          note: 'The royal hunting lodge in the beechwoods, where the king spent his last autumn. Both claimants keep a guard at its gate, and neither lets the other in.',
          books: [1],
        },
        {
          id: 'brecy',
          name: 'The Lists at Brécy',
          note: 'The tilt-yard where the orders of Merging hold their trials each spring. This year half the knights rode in wearing Vos colours.',
          books: [1],
        },
      ],
    },
    {
      id: 'corvel',
      name: 'Corvel Coast',
      line: 'Harbours, lighthouses and a coast that no longer answers the crown.',
      text: 'Cliffs and fishing towns along the Evening Sea, where the wind decides most things. For two years the towns have paid their dues in herring and salt to Rosamund Teague instead of the crown. Royal ships keep well out: every pilot who knows these channels lives here.',
      places: [
        {
          id: 'corvel',
          name: 'Corvel',
          note: 'The chief harbour, at the mouth of the Aube. Rosamund Teague holds council in a net-loft above the fish market, and the town bell rings only for the tides.',
          books: [2, 3],
        },
        {
          id: 'gannet',
          name: 'Gannet Head',
          note: 'A lighthouse on the last headland, lit every night. The keeper signals to the royal fleet and to the smugglers with the same lamp, and charges both.',
          books: [2],
        },
        {
          id: 'wrack',
          name: 'The Wrack Isles',
          note: 'Low islands where cargo from the Crooked Way comes ashore at night. Nobody on the coast asks where the boats come from.',
          books: [2],
        },
      ],
    },
    {
      id: 'vos',
      name: 'The Vos March',
      line: 'Sheep, old fortresses and a family that has waited three hundred years.',
      text: 'Hill pastures in the east, where the wool for half the kingdom is shorn and the forts still face a border that has been quiet for generations. The house of Vos holds every valley. People here speak of the Vos claim as a debt owed to them, not as an ambition.',
      places: [
        {
          id: 'hautvos',
          name: 'Hautvos',
          note: 'The seat of the house of Vos, a grey keep above the wool town. Maren grew up here, and the hall is known for how quiet it is at dinner.',
          books: [1, 3],
        },
        {
          id: 'ysel',
          name: 'Ysel Fair',
          note: 'The wool fair on the river meadows, where the March sells its clip each autumn. This year the merchants want to know under which crown their credit will be paid.',
          books: [1],
        },
        {
          id: 'grimault',
          name: 'Grimault’s Keep',
          note: 'A ruined fort from the last war. The Vos call its siege a defence of the realm, the crown calls it a rebellion, and shepherds use it as a pen.',
          books: [3],
        },
      ],
    },
    {
      id: 'merenne',
      name: 'Vale of Merenne',
      line: 'Vineyards, monasteries, printing presses and a university that argues with everyone.',
      text: 'A warm valley of terraced vines running down to the salt marshes. Merenne has trained the kingdom’s lawyers and priests for two centuries, and its new presses can put a pamphlet in every tavern by morning. Both claimants court the doctors of the university, and the doctors are in no hurry to choose.',
      places: [
        {
          id: 'merenne',
          name: 'Merenne',
          note: 'The university town on the Mere: forty colleges, two schools of theology that will not share a lecture hall, and three presses that have not stopped since the king died.',
          books: [1, 2],
        },
        {
          id: 'verac',
          name: 'Vérac Abbey',
          note: 'A monastery of the Light whose vineyards pay for half its prayers. The abbot lends his cellars to the princess’s friends and his presses to nobody.',
          books: [2],
        },
        {
          id: 'briar',
          name: 'The Briar Gate',
          note: 'A Scar into Ylmara: a thicket in the salt marshes that stays green in every season. Eel-fishers keep away from it and cannot say why.',
          books: [],
        },
      ],
    },
    {
      id: 'hush',
      name: 'The Hush',
      line: 'Moors, mist and the monasteries of Shadow, where people speak quietly out of habit.',
      text: 'High moorland in the north, under mist for most of the year. The monasteries of Shadow were here before the kingdom, and travellers on the moor roads lower their voices, a custom older than anyone can explain. Both branches of the church say the quiet is holy; they disagree about whose it is.',
      places: [
        {
          id: 'stilllake',
          name: 'The Still Lake',
          note: 'A dark lake that never ripples, even in a gale. A Scar into Revenne: at dusk the reflection stops being a reflection and becomes a door.',
          books: [2, 3],
        },
        {
          id: 'ombre',
          name: 'Saint-Ombre',
          note: 'The oldest house of the Shadow branch, sunk into the moor so that only its bell-tower shows from the road. Novices keep silent for their first year.',
          books: [2],
        },
        {
          id: 'lantern',
          name: 'Lantern Stone',
          note: 'A standing stone where the moor roads meet, with a lamp the monks keep lit in fog. Pilgrims wait here for the mist to lift, sometimes for days.',
          books: [2],
        },
      ],
    },
  ],
};
