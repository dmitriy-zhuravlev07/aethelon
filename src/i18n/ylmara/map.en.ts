/** Ylmara page, the living map block. Draft text, English. */

export interface YlmaraPlace {
  /** matches the coordinates in scripts/world/ylmara-map.ts */
  id: 'ardwyn' | 'vael' | 'wenlow' | 'seedfair' | 'fens' | 'carn' | 'meithrin' | 'rhyd' | 'lastdoor' | 'smugglers' | 'tangle' | 'llanfoddi' | 'tawel';
  name: string;
  /** a short line on where and what it is */
  where: string;
  /** only on the map after dark */
  night?: boolean;
  books: number[];
  text: string;
}

export interface YlmaraFeature {
  /** matches FEATURE_SPOTS in components/world/ylmara/map-places.ts */
  id: 'sea' | 'hills' | 'wood' | 'river';
  name: string;
}

export interface YlmaraMapContent {
  /** accessible name of the section; the map prints its own title */
  title: string;
  /** the title block in the corner of the map */
  mapName: string;
  mapNote: string;
  /** the letter on the compass */
  north: string;
  /** accessible name of the day/night switch */
  time: string;
  day: string;
  night: string;
  /** accessible name of the place list under the map on small screens */
  list: string;
  /** accessible names of the zoom buttons on small screens */
  zoomIn: string;
  zoomOut: string;
  book: string;
  /** names of the sea, hills, woods and rivers drawn on the map (decorative) */
  features: YlmaraFeature[];
  places: YlmaraPlace[];
}

export const map: YlmaraMapContent = {
  title: 'Map of Ylmara',
  mapName: 'Ylmara',
  mapNote: 'as the Listeners draw it',
  north: 'N',
  time: 'Time of day',
  day: 'Day',
  night: 'Night',
  list: 'Places on the map',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  book: 'Book',
  features: [
    { id: 'sea', name: 'Sea of Morva' },
    { id: 'hills', name: 'The Cerrig Hills' },
    { id: 'wood', name: 'Coed Du' },
    { id: 'river', name: 'The Ysca' },
  ],
  places: [
    {
      id: 'ardwyn',
      name: 'Ardwyn',
      where: 'Tree-castle, the western domains',
      books: [2],
      text: 'The largest domain in Ylmara, grown around one ash older than any family that claims it. Lady Morwen holds court in the upper boughs, the stables are hollowed out of the roots, and the hall leans a little towards whoever sounds strongest in it. This year the guest wing stopped growing, and nobody at court asks why.',
    },
    {
      id: 'vael',
      name: 'Vael Hollow',
      where: 'Seat of the Order of Listeners',
      books: [1, 3],
      text: 'A hollow in the hills where the oldest roots in Ylmara break the surface. Listeners sit on them in shifts, day and night, and write down what the world says. Pilgrims wait on the lower terraces for a verdict on a harvest, a marriage or a war, and Oswin Hale signs every verdict himself.',
    },
    {
      id: 'wenlow',
      name: 'Wenlow',
      where: 'Village at the edge of the marshes',
      books: [1],
      text: 'Thirty houses on stilts, a smokehouse and a ferry rope across the reed channel. Cadoc the healer dries his roots under the eaves, and Dryw grew up in his house learning which of them stop a fever and which stop a heart. When collectors from the Order come through, the whole village goes very quiet.',
    },
    {
      id: 'seedfair',
      name: 'Seedfair',
      where: 'Market town where four roads meet',
      books: [1],
      text: 'One green, four roads and a fair that runs from the first frost to the last. Breeders sell riding beasts by the hand, seed merchants sell by the thimble, and the best stalls are the ones the Order has not licensed yet. Anyone who wants to disappear in Ylmara tries Seedfair first.',
    },
    {
      id: 'fens',
      name: 'The Mirror Fens',
      where: 'Marshes in the south-west, the Briar Gate',
      books: [1],
      text: 'Black water so still that the sky lies on it all day. In the middle a briar grows the wrong way, thorns pointing inwards, and whoever pushes through it comes out in Twain. The marsh people call it the Briar Gate and do not cut reeds anywhere near it.',
    },
    {
      id: 'carn',
      name: 'Carn Ithel',
      where: 'Hermitage of the Listeners, the Cerrig Hills',
      books: [1, 3],
      text: 'A stone hut on a bare hilltop, the only building in Ylmara that was not grown. Novices of the Order are sent up for one winter to learn to listen with nothing alive nearby. Most come down early. The few who stay the whole winter are given the keys to the archives.',
    },
    {
      id: 'meithrin',
      name: 'The Meithrin',
      where: 'The gardeners’ nursery, west of Seedfair',
      books: [2],
      text: 'Rows of seedling castles under netting, none of them taller than a man. Lords buy them on a hundred years’ credit, and a domain’s future is settled by which seed it chooses. The failures are meant to be burned in autumn. Not all of them are.',
    },
    {
      id: 'rhyd',
      name: 'Rhyd Fawr',
      where: 'The great ford on the Ysca',
      books: [1],
      text: 'The only place for twenty miles where a loaded cart can cross the Ysca. Drovers swim their beasts over at dawn while the water is low, and the toll-keeper’s family has had gills for four generations. Every rumour in the south crosses here first, usually ahead of the cattle.',
    },
    {
      id: 'lastdoor',
      name: 'The Last Door',
      where: 'A clearing in Coed Du, the Scar into Revenne',
      night: true,
      books: [3],
      text: 'A doorway of living wood in a clearing where nothing else will grow. It is the only seam between Ylmara and Revenne, and it opens only for someone asleep. The Order and Lady Morwen’s people have fought over the clearing for years, and neither side admits it exists.',
    },
    {
      id: 'smugglers',
      name: 'The smugglers’ path',
      where: 'East to the Rot on the coast, and on to Ossmark',
      night: true,
      books: [2],
      text: 'Marks of glow-moss scratched into the bark at hand height, leading east to a gallery where the ground rots from the inside. Cut crystals come in that way, and Ylmaran medicine goes out at a hundred times its price. Whatever crosses arrives a little wrong: brass grows a green skin, seeds come up the wrong shape.',
    },
    {
      id: 'tangle',
      name: 'The Tangle',
      where: 'Thicket in the northern hills',
      night: true,
      books: [2],
      text: 'Where the breeders’ failures go once they get loose: beasts grown for one job and abandoned for another. Nobody counts them, but every hill village has heard them at night, calling in voices that are almost right. Hunters go in for chitin and come back with fewer dogs.',
    },
    {
      id: 'llanfoddi',
      name: 'Llanfoddi',
      where: 'A drowned village in the Mirror Fens',
      night: true,
      books: [1],
      text: 'A village the fens took back in one wet spring, roofs and all. By day there is only black water. At night the glow-moss on the old walls lights up under the surface, and fen families row out to look down at the street where their grandparents lived.',
    },
    {
      id: 'tawel',
      name: 'Tawel Glade',
      where: 'A clearing in the eastern woods where the forest goes quiet',
      night: true,
      books: [3],
      text: 'A clearing where no bird calls and the hum of the forest simply stops. The Order forbids Listeners to go there, and hunters say their dogs lie down at the edge and will not cross. On the map of the veins it is a hole, and every year it is a little wider.',
    },
  ],
};
