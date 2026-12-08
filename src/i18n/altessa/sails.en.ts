/**
 * Altessa page, "How Altessa lives": six painted sails on one mast, from the masthead down (first item on top).
 * English draft from docs 02 and 29; ids match the sail paintings in assets/altessa/sails/{id}.webp.
 */
export interface SailItem {
  id: string;
  title: string;
  text: string;
}
export interface SailsContent {
  title: string;
  lead: string;
  /** accessible name of the row of tabs */
  pick: string;
  items: SailItem[];
}

export const sails: SailsContent = {
  title: 'How Altessa lives',
  lead: 'Before a long voyage the sails are painted, and what a crew paints on them says where it comes from. Six sails on one mast, from the masthead down.',
  pick: 'Sails of the mainmast',
  items: [
    {
      id: 'crowns',
      title: 'Crowns and companies',
      text: 'The archipelago has no single ruler. Valcera, the largest kingdom, builds its fleets in the royal yards and sends them out under charters signed by the king. Porto Lume, a republic of banks and trading companies, sends its own and keeps the accounts. Between them hang hundreds of small islands: some free, some paying for protection, a few that change flags every decade.',
    },
    {
      id: 'charts',
      title: 'Charts of the wind',
      text: 'A good navigator is paid like a minister, and a rune master who can hold a ship steady in a crosswind is paid more. Cartographers work behind locked doors: a chart of the winds shows which currents run between which islands, and in which month. In Valcera, selling one abroad is treason, so sailors learn the routes by heart and are careful about where they drink.',
    },
    {
      id: 'water',
      title: 'Water',
      text: 'Rain is the only fresh water most islands have, and everyone counts it. Every roof slopes to a gutter and every gutter runs to a cistern. A house without a cistern is not reckoned a house: you cannot marry into it or borrow against it. Ships carry water by the barrel and ration it from the day they leave port.',
    },
    {
      id: 'below',
      title: 'What lies below',
      text: 'What lies under the sea of clouds is the oldest quarrel in the archipelago, because nobody who went down has come back. Some say it is the realm of the dead, and lower their dead through the clouds on long ropes. Some say it is the roots of the world, and bury theirs deep in the rock to feed the island. Those who believe there is nothing down there burn their dead and keep the ash at home.',
    },
    {
      id: 'edge',
      title: 'The edge of the charts',
      text: 'Every chart ends somewhere, and past that line the islands have no names yet. Expeditions go out under royal charters and come back, when they come back, with spices, strange timber and new maps. Some of the islands they find are home to peoples who have lived alone on their rocks for centuries. Those people are usually the last to learn that their island now belongs to someone.',
    },
    {
      id: 'teeth',
      title: 'Teeth and privateers',
      text: 'The Teeth are a cluster of broken rocks on the busiest routes, and the crews who live there take whatever passes. Half of them carry letters from a crown that allow them to rob its rivals, which makes them privateers rather than pirates for as long as the war lasts. A stolen chart of the winds fetches more than a hold of spice. Every port keeps a wall of names: ships that sailed past the edge and never came back.',
    },
  ],
};
