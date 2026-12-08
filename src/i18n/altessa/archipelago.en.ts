/** Altessa page, the map of the archipelago. Draft text, English; place names are drafts for the author. */
export type IslandId = 'valcera' | 'porto-lume' | 'serreval' | 'teeth' | 'tessaly' | 'aldaya';

export interface ArchipelagoPlace {
  id: string;
  name: string;
  /** one short sentence on the cartouche */
  note: string;
  /** books of Beyond the Charted Sky where the place matters: 1, 2, 3 */
  books: number[];
}

export interface ArchipelagoIsland {
  id: IslandId;
  name: string;
  /** a few words lettered under the name on the chart */
  kind: string;
  /** the one line under the name on the pennant */
  line: string;
  places: ArchipelagoPlace[];
}

export interface ArchipelagoContent {
  title: string;
  /** lettered along the ruled edge of the chart */
  edge: string;
  /** what the hearsay places of Aldaya are marked with */
  hearsay: string;
  /** before the small book marks on a cartouche */
  booksLabel: string;
  placesLabel: string;
  islandsLabel: string;
  back: string;
  prev: string;
  next: string;
  islands: ArchipelagoIsland[];
}

export const archipelago: ArchipelagoContent = {
  title: 'The archipelago',
  edge: 'Edge of the charts',
  hearsay: 'Hearsay',
  booksLabel: 'Books',
  placesLabel: 'Places on the island',
  islandsLabel: 'Islands',
  back: 'The whole chart',
  prev: 'Previous island',
  next: 'Next island',
  islands: [
    {
      id: 'valcera',
      name: 'Valcera',
      kind: 'Kingdom',
      line: 'The largest crown, and the busiest port over the drop.',
      places: [
        {
          id: 'puerto-alto',
          name: 'Puerto Alto',
          note: 'The capital’s harbour on stone piers; ships are winched in the last yards.',
          books: [1],
        },
        {
          id: 'astillero-real',
          name: 'Astillero Real',
          note: 'Royal shipyards. Hulls are built upside down and turned over with runes.',
          books: [1, 2],
        },
        {
          id: 'casa-de-los-vientos',
          name: 'Casa de los Vientos',
          note: 'The crown’s wind charts, under three keys. No copy leaves the building.',
          books: [1, 2],
        },
      ],
    },
    {
      id: 'porto-lume',
      name: 'Porto Lume',
      kind: 'Trading republic',
      line: 'A republic of merchant houses that lends to every crown.',
      places: [
        {
          id: 'banco-di-san-teo',
          name: 'Banco di San Teo',
          note: 'The oldest bank. It holds more of Valcera’s debt than Valcera does.',
          books: [2],
        },
        {
          id: 'loggia-dei-venti',
          name: 'Loggia dei Venti',
          note: 'Shares in voyages not yet sailed. News of new islands moves prices here first.',
          books: [1, 2],
        },
        {
          id: 'compagnia-del-sale',
          name: 'Compagnia del Sale',
          note: 'Cloud salt scraped off low-sailing hulls, sold by the ounce as medicine and luck.',
          books: [2],
        },
      ],
    },
    {
      id: 'serreval',
      name: 'Serreval',
      kind: 'Rune masters',
      line: 'The rune masters’ monastery. No expedition sails without its seal.',
      places: [
        {
          id: 'sala-del-capitolo',
          name: 'Sala del Capitolo',
          note: 'Where expedition charters are sealed. The Gaviota’s still carries its grey wax.',
          books: [1],
        },
        {
          id: 'celda-cerrada',
          name: 'Celda Cerrada',
          note: 'A sealed cell of forbidden staves. Tomás Verel’s is here.',
          books: [1, 3],
        },
        {
          id: 'piedra-del-texto',
          name: 'Piedra del Texto',
          note: 'The last lines of the old stave that holds the archipelago together.',
          books: [3],
        },
      ],
    },
    {
      id: 'teeth',
      name: 'The Teeth',
      kind: 'Pirates and privateers',
      line: 'Broken rocks low over the clouds, where no flag flies for long.',
      places: [
        {
          id: 'boca-negra',
          name: 'Boca Negra',
          note: 'The only passage wide enough for a ship. Pilots take silver, not names.',
          books: [1],
        },
        {
          id: 'mercado-de-cartas',
          name: 'Mercado de Cartas',
          note: 'Stolen charts sold by the page. Half of them are forged.',
          books: [1, 2],
        },
        {
          id: 'ancla-rota',
          name: 'Ancla Rota',
          note: 'A tavern hung on chains, its ceiling cut with the names of lost crews.',
          books: [2],
        },
      ],
    },
    {
      id: 'tessaly',
      name: 'Tessaly',
      kind: 'Alone for centuries',
      line: 'Iruné’s island, left alone for centuries until the crown’s ships came.',
      places: [
        {
          id: 'los-nudos',
          name: 'Los Nudos',
          note: 'A cliff of knotted cords: wind charts only Tessalians can read.',
          books: [2],
        },
        {
          id: 'amarre-del-rey',
          name: 'Amarre del Rey',
          note: 'The crown’s first mooring, royal arms carved beside it before anyone asked.',
          books: [2],
        },
        {
          id: 'pozo-del-canto',
          name: 'Pozo del Canto',
          note: 'A shaft sung into at funerals. The song is of a land below.',
          books: [3],
        },
      ],
    },
    {
      id: 'aldaya',
      name: 'Aldaya',
      kind: 'Sighted twice, charted never',
      line: 'Past the edge of the charts, known only from two ships’ logs.',
      places: [
        {
          id: 'last-bearing',
          name: 'The last bearing',
          note: 'From Captain Cortaz’s last letter. The letter came home; the ship did not.',
          books: [1, 3],
        },
        {
          id: 'light-below',
          name: 'A light below',
          note: 'A steady light under the island, where nothing should burn.',
          books: [3],
        },
      ],
    },
  ],
};
