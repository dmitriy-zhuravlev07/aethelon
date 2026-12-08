/** Ylmara world page — English draft, written from the approved lore (docs 02, 03, 20, 23). */
import { glade } from './ylmara/glade.en';
import { map } from './ylmara/map.en';
import { resonance } from './ylmara/resonance.en';
import { tuning } from './ylmara/tuning.en';

export default {
  meta: {
    description: 'Ylmara: castles grown from living trees, armour bred from beasts, and a forest that hears everything.',
  },
  hero: {
    line: 'Here nothing is built. Castles are grown from trees, armour is bred, knights ride beasts raised for them, and the whole living world keeps one rhythm. Anyone who can catch it can ask the forest for almost anything.',
  },

  scroll: {
    title: 'How Ylmara lives',
    lead: 'The Order of Listeners keeps its account of the world on long scrolls. This one has been read by someone who did not quite agree with it.',
    entries: [
      {
        id: 'domains',
        title: 'Domains',
        text: 'A lord’s land is a grove, and his castle is a tree he did not plant: a great-grandfather sowed it and gardeners grew it for a hundred years. A castle obeys whoever can hear it. When a lord’s resonance fails, the doors stop opening for him first, and then his vassals stop listening too.',
        note: 'The lady of Ardwyn keeps her hands behind her back. Ask why.',
      },
      {
        id: 'order',
        title: 'The Order of Listeners',
        text: 'The mind of the world is vast and slow. It thinks in seasons, and only a few people alive can hear it at all. The Order speaks for it: blesses lords, settles disputes, and says which changes of the body the world allows this year.',
        note: 'Last spring’s verdict was written before the spring.',
      },
      {
        id: 'grown',
        title: 'Gardeners',
        text: 'Gardeners grow houses, bridges and chitin armour, breed mounts the size of barns and graft thorns into blades. The best medicine anywhere is grown here too. Strangers from far countries pay fortunes for it and never say which countries.',
        note: 'The woman on crutches came again. Paid in silver nobody here mints.',
      },
      {
        id: 'changed',
        title: 'Changed bodies',
        text: 'Gills for the divers of the fens, night eyes for the watch, skin that closes in a day for those who can pay. In the south a priest will bless a change; in the north they call it rot. The Order allows changes one year and forbids them the next, and the changed have to live with both.',
        note: '',
      },
      {
        id: 'fields',
        title: 'Fields and fairs',
        text: 'The fields breathe; at dusk you can hear them. Spring brings the seed fairs and the beast fairs, summer the feasts of blossom, and all year the village healers walk from farm to farm. Most of the year the mud is ankle-deep, and the flies arrive with the blossom.',
        note: '',
      },
      {
        id: 'away',
        title: 'What got away',
        text: 'Not every breeding works. The ones that go wrong are meant to be put down; some are let go, and some get away by themselves. They live in the Tangle now. The breeders’ ledgers list every one of them as burned.',
        note: 'They don’t come when called any more. They come when she goes quiet.',
      },
    ],
  },

  glade,
  map,
  resonance,
  tuning,

  faces: {
    title: 'People of Ylmara',
    lead: 'Everyone here wants Dryw for something, including the knight who was sent to fetch her.',
    open: 'Open',
    people: [
      { slug: 'dryw' },
      { slug: 'brannoc' },
      {
        slug: 'oswin-hale',
        name: 'Oswin Hale',
        role: 'Great Listener of the Order, in Vael Hollow',
        line: 'Speaks for the world, and no longer hears it as clearly as he says.',
        story: 'The strongest resonant in Ylmara and the head of the Order of Listeners. He wants to find Dryw and understand her silence before anyone else learns it. For years he has not heard the world as clearly as he tells the Order he does, and in her silence he recognises his own.',
        can: ['Hears the forest for dozens of miles around', 'Feels every beast that belongs to the Order', 'A living shelf fungus on his staff glows when he listens'],
      },
      {
        slug: 'morwen-of-ardwyn',
        name: 'Lady Morwen of Ardwyn',
        role: 'Lady of Ardwyn, the largest domain of Ylmara',
        line: 'Holds the largest castle in Ylmara, for as long as it keeps opening its doors to her.',
        story: 'Her resonance holds a whole tree-castle together. She wants Dryw as a spy against the Order: a person nobody can hear is a weapon no lord has. Her own resonance is weakening, and if that becomes known the castle will stop obeying her, and so will her vassals.',
        can: ['Remembers every vassal’s debt and the name of every vassal’s child', 'A whole castle answers to her, for now', 'A living bindweed bracelet that opens when she lies, so she keeps her hands behind her back'],
      },
      {
        slug: 'cadoc',
        name: 'Cadoc',
        role: 'Village healer from the marshes, who raised Dryw',
        line: 'Taught Dryw which roots stop a fever and which stop a heart. Never told her about her mother.',
        story: 'An old healer from Wenlow at the edge of the marshes, who raised Dryw and taught her to heal. He wants her to have an ordinary life and never meet the Order. He knows where she came from: her mother could go silent too, and the Order killed her for it.',
        can: ['Heals what the Order’s healers gave up on', 'The animals of the marsh come to him by themselves', 'Speaks in a whisper since the day he lost his voice shouting over the forest'],
      },
    ],
  },

  cycle: {
    title: 'The Unheard',
    plot: [
      'Dryw steals because nobody can hear her doing it. This time she takes a castle seed from the Order’s nursery to pay her guardian’s debts, and it turns out to be the one Lady Morwen of Ardwyn has waited twenty years for. The Order sends Brannoc after the seed, and after her.',
      'The seed will sprout for nobody else. Planted, it grows a hall the forest cannot hear: every lord in Ylmara wants one, and the Order cannot allow a single one to stand. Dryw now owns the most dangerous building in the country, and the knight sent to take it from her keeps finding reasons not to.',
    ],
    books: [
      { blurb: 'Dryw lifts a castle seed from the Meithrin and gets as far as Seedfair before she learns whose it was. Brannoc gets there the next morning.' },
      { blurb: 'The stolen seed grows into a hall in a single summer, and no Listener can hear a word said inside it. Lady Morwen holds her councils there now.' },
      { blurb: 'The Order means to burn the silent hall, and the hall has started to grow without Dryw. Its roots are heading for Vael Hollow.' },
    ],
    read: 'Where to read',
    book: 'Book',
    stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],
  },

  next: {
    label: 'Next world',
  },
};
