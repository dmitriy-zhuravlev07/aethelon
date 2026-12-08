/** Revenne world page — English draft, written from the approved lore (docs 02, 03, 20, 27). */
import { clouds } from './revenne/clouds.en';
import { lens } from './revenne/lens.en';
import { dreams } from './revenne/dreams.en';
import { sonnik } from './revenne/sonnik.en';
import { map as plan } from './revenne/map.en';

export default {
  meta: {
    description: 'Revenne: an empire of palaces and masquerades where a handful of people can bring things back from their dreams.',
  },
  hero: {
    line: 'Palaces, regular parks, masquerades and a licensed college of dreamers. Everyone here sleeps and dreams; only a few can carry something back, and the empire licenses each of them like a gunsmith.',
  },

  clouds,
  lens,
  plan,
  dreams,
  sonnik,

  faces: {
    title: 'People of Orlenne',
    lead: 'The empress forgets a little more each night. These are the people who notice first.',
    open: 'Open',
    people: [
      { slug: 'sabine-orlova' },
      { slug: 'felix-arkadin' },
      {
        slug: 'valerie-iii',
        name: 'Empress Valérie III',
        role: 'Empress of Revenne, who forgets by night',
        line: 'Holds an empire together by memory, and once chose to forget.',
        story: 'Forty years on the throne, and for the last few months she has been losing memories in the night: laws, alliances, the faces of her ministers. She wants to hold the empire while she still remembers who her enemies are, and to find out who is stealing from her. Long ago she cut one memory out herself. That is the one the thief is looking for.',
        can: ['Even forgetting, she is the empress: the whole court is afraid of her', 'Writes notes to herself and hides them in her sleeve', 'In the morning she finds notes she does not remember writing'],
      },
      {
        slug: 'armand-delisle',
        name: 'Chancellor Armand Delisle',
        role: 'Chancellor of the empire, first minister',
        line: 'Signs a new decree for every gap in the empress’s memory.',
        story: 'He has outlasted three rivals and two favourites. He means to rule in the empress’s name while she forgets: every gap in her memory becomes a new decree of his. He is not the one stealing her memories, but he knows who is and says nothing, because it suits him.',
        can: ['Remembers everything and keeps a notebook on every courtier', 'Never sleeps more than three hours and lets no oneiromancer near him', 'Wears the key to his own bedroom on a chain and locks himself in'],
      },
      {
        slug: 'odile-marchetti',
        name: 'Odile Marchetti',
        role: 'Bringer-out of the imperial court',
        line: 'Brought a garden out of a dream, and lost the colour green doing it.',
        story: 'She brought the garden of endless dawn out of a dream and set it beside the empress’s rooms. She wants recognition: the College treats bringers-out as craftsmen, not scholars. The last thing she brought out of the empress’s dreams was not a garden. She does not know what it was, or where it is now.',
        can: ['Brings whole places out of dreams: stairs, lakes, doors', 'After every bringing-out she loses something of her own: a colour, a taste, an acquaintance’s name', 'One of her eyes has turned the colour of a dawn sky, and she does not hide it'],
      },
    ],
  },

  cycle: {
    title: 'The Forgetting Empress',
    plot: [
      'The empress is forgetting, and the court assumes a thief. Her healer of memory, Sabine Orlova, is the obvious suspect, so she hires the one man in Orlenne who breaks into dreams for a living: Félix Arkadin, two years short of a licence and asleep in every other chair.',
      'They are looking for a thief. The memories are going to something the court’s bringer-out carried out of the empress’s dream last winter and lost: a figure in a mask that knows the palace better than the guards and looks a little more like the empress every week.',
    ],
    books: [
      { blurb: 'At the Thursday masquerade Félix follows a guest who knows every door in the palace. When he catches up, the mask is lying on the floor and nobody is wearing it.' },
      { blurb: 'Odile Marchetti admits she brought something out of the empress’s dream and lost it the same night. She cannot say what it was. That memory has gone too.' },
      { blurb: 'The masked figure now answers to the empress’s name, and the chancellor finds it much easier to work with.' },
    ],
    read: 'Where to read',
    book: 'Book',
    stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],
  },

  next: {
    label: 'Next world',
  },
};
