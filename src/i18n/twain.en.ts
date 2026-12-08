/** Twain world page — English draft, written from the approved lore (docs 02, 03, 20, 25). */
import { windows } from './twain/windows.en';
import { rite } from './twain/rite.en';
import { halves } from './twain/halves.en';
import { thread } from './twain/thread.en';
import { map } from './twain/map.en';

export default {
  meta: {
    description: 'Twain: a quiet late-medieval kingdom where every person walks beside a pale double of themselves.',
  },
  hero: {
    line: 'Stone cities, long twilights, two branches of one church, and beside every person a pale double of light: their Totem. The king is dead, and two women have a claim to his crown.',
  },

  windows,
  halves,
  map,
  thread,
  rite,

  faces: {
    title: 'People of Calvere',
    lead: 'Three women could end the quarrel over the crown. None of them is in any hurry to.',
    open: 'Open',
    people: [
      { slug: 'maren-vos' },
      { slug: 'teodor-kell' },
      {
        slug: 'ysane-vos',
        name: 'Lady Ysane Vos',
        role: 'Claimant to the throne, Maren’s mother',
        line: 'Raised her daughter never to lie, and stands on a lie herself.',
        story: 'One of the two claimants to the throne of Calvere. She wants the crown not for herself but for the house of Vos, which has felt cheated of it for three hundred years. Her claim rests on an old charter. The charter is forged, and she knows it.',
        can: ['Charm and patience; she never shows her hand first', 'A fox Totem on a thread so fine almost nobody notices it', 'Wears one glove in the colour of house Vos and one in the colour of the crown'],
      },
      {
        slug: 'aurelie',
        name: 'Princess Aurélie',
        role: 'The late king’s daughter, the rival claimant',
        line: 'Her lynx came a year late, and the Shadow branch has never stopped counting.',
        story: 'Eighteen, the late king’s lawful daughter, with the church and half of the knightly orders behind her. She never asked for the crown, but if she gives it to the Vos there will be war. Her Totem, a lynx, came to her a year later than to anyone else, and there are whispers that it is a sign of Shadow.',
        can: ['Merging with the lynx: a leap five times her height and a strike nobody sees', 'Asks plain questions, and waits as long as it takes for a plain answer', 'Leaves the palace over the rooftops; the whole city knows, except her advisers'],
      },
      {
        slug: 'rosamund-teague',
        name: 'Rosamund Teague',
        role: 'Leader of the rebel Corvel Coast',
        line: 'Collects the coast’s taxes in herring and salt, and nobody in Corvel complains.',
        story: 'A fisherman’s daughter and a captain of the coast guard who took her people into rebellion. The Corvel Coast listens to her, not to the crown, and she trusts neither claimant. She feeds the rebellion with goods smuggled through the Crooked Way and does not know where they really come from.',
        can: ['Merging with the boar: goes into a fight and feels no wound until it is over', 'Then every wound arrives at once, and she hides the week it costs her', 'Carries her father’s fishing knife instead of a sword'],
      },
    ],
  },

  cycle: {
    title: 'The Quiet Crown',
    plot: [
      'Lady Ysane Vos claims the crown of Calvere on the strength of an old charter. Her daughter Maren argues the claim at council, in true sentences arranged to mislead, with Teodor Kell, sworn to the Vos, at her back. Across the table sits Princess Aurélie, whose lynx came a year late. On the Corvel Coast, Rosamund Teague arms a rebellion with whatever the Crooked Way brings in.',
      'Then the church splits over what a Merging does to the soul, and the quarrel over a crown becomes everyone’s war. Maren finds out that the charter is forged and turns against her own house. What she fights for by the end is something nobody in Calvere has had: the right to choose whom she stays bound to.',
    ],
    books: [
      { blurb: 'At council Maren wins every exchange against Princess Aurélie without telling a single lie. Her heron is less disciplined: it keeps turning to look at the princess.' },
      { blurb: 'The Shadow branch declares Aurélie’s lynx a sign against her, and the moors close their roads. Teodor buys another month for his wolf from the Ledger, with one of Maren’s letters.' },
      { blurb: 'Maren holds proof that the Vos charter is forged, and her heron has finally learned to stand still. The council meets for the last time, and her mother is waiting to hear her speak.' },
    ],
    read: 'Where to read',
    book: 'Book',
    stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],
  },

  next: {
    label: 'Next world',
  },
};
