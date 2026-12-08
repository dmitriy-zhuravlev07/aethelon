/** Altessa world page — English draft, written from the approved lore (docs 02, 03, 20, 29). */
import { sails } from './altessa/sails.en';
import { hold } from './altessa/hold.en';
import { archipelago } from './altessa/archipelago.en';
import { binding } from './altessa/binding.en';
import { staves } from './altessa/staves.en';

export default {
  meta: {
    description: 'Altessa: a world with no ground, where islands drift above the clouds, ships sail on the wind between them, and runes are the only way to hold anything in place.',
  },
  hero: {
    line: 'Islands adrift above an ocean of clouds, sailing ships on the wind between them, and crowns racing each other past the edge of the charts. Here nothing stays where it is put unless a rune master binds it.',
  },

  sails,
  hold,
  archipelago,
  binding,
  staves,

  faces: {
    title: 'People of the archipelago',
    lead: 'Everyone on Ilena’s ship has a reason to sail past the edge of the charts. Not all of them have told her.',
    open: 'Open',
    people: [
      { slug: 'ilena-cortaz' },
      { slug: 'tomas-verel' },
      {
        slug: 'rafael-ondarra',
        name: 'Captain Rafael Ondarra',
        role: 'Captain of the expedition ship Gaviota',
        line: 'Sailed with Ilena’s father, and signs her false charts without looking up.',
        story: 'He sails under a royal charter from Valcera, and Ilena is his navigator. He knows her charts are false and says nothing, because long ago he sailed with her father. He wants one last voyage with a discovery big enough to keep his crew for life, and then a quiet harbour. When the crown asks for his report, he will have to choose.',
        can: ['Takes a ship through any storm and holds a crew with one voice', 'His father’s bronze sextant has read two degrees wrong for years; he corrects it in his head', 'Has never broken a royal charter, and is not sure he can start now'],
      },
      {
        slug: 'ines-calderon',
        name: 'Inés Calderón',
        role: 'Cartographer General of the crown',
        line: 'Hunts the forger of the charts, and would rather learn from her.',
        story: 'She keeps the royal atlas of Valcera and checks every chart brought home by an expedition. A false chart is a crime to her: ships are lost because of them. She has known for a long time that someone forges the charts, and she admires the work. Every chart she suspects is kept in a drawer of her own.',
        can: ['Knows whose hand drew a coastline from a single line', 'Carries a silver-rimmed loupe on a cord and looks at people through it too', 'Has never been past the edge of the charts, and is afraid the real world is harder than her atlas'],
      },
      {
        slug: 'irune',
        name: 'Iruné',
        role: 'Wind reader of Tessaly',
        line: 'Guards her island from strangers, and leaves it on a stranger’s ship.',
        story: 'Tessaly lived alone for centuries, until the crown’s ships found it. Iruné helps Ilena because false charts hide her island better than any wall. Her people keep a song about the low land under the clouds. Nobody in the crown has heard it yet.',
        can: ['Feels where an island’s crystals pull, and knows where it will be in a month', 'Ties knotted rope charts of the winds that only her people can read', 'Knows neither the crown’s language nor its laws, and in Valcera she is easy to cheat'],
      },
    ],
  },

  cycle: {
    title: 'Beyond the Charted Sky',
    plot: [
      'Valcera has learned to move islands. With a forbidden stave from Serreval and enough ships on the ropes, a small island can be cut loose and towed home like a prize. The crown has chosen Tessaly, which drifts and which its ships have found exactly once. The navigator ordered to find it again is Ilena Cortaz, who has kept its course off every chart she drew.',
      'The stave is the one Tomás Verel was exiled for, and he would very much like to forget he ever carved it. Ilena needs him to undo his own work. Meanwhile the Cartographer General has noticed that the royal atlas has been lied to, beautifully, for years.',
    ],
    books: [
      { blurb: 'Inés Calderón lays ten years of Ilena’s charts side by side and finds the same small lie in every one. She would very much like to meet whoever drew it.' },
      { blurb: 'The crown’s ships put ropes on Tessaly and start to tow. Iruné’s people are still on it, and so is Ilena.' },
      { blurb: 'Tomás admits the stave was ordered under a false name. The same hand signed the charter of her father’s last voyage.' },
    ],
    read: 'Where to read',
    book: 'Book',
    stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],
  },

  next: {
    label: 'Next world',
  },
};
