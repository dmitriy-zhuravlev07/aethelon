import ossmark from './ossmark.en';
import ylmara from './ylmara.en';
import twain from './twain.en';
import revenne from './revenne.en';
import altessa from './altessa.en';
import books from './books.en';
import quizModal from './quiz.en';

// English copy. DRAFT — home blocks 1–3 are waiting for the author's approval.

const en = {
  meta: {
    siteName: 'The Shards of Aethelon',
    homeTitle: 'The Shards of Aethelon',
    homeDescription:
      'Five worlds that were once one, fifteen books, and the Scars between them. A fictional fantasy universe.',
  },

  /** names shown on the page; data/*.ts keep the English ones as ids. Book titles stay English in every language. */
  names: {
    worlds: { ossmark: 'Ossmark', ylmara: 'Ylmara', twain: 'Twain', revenne: 'Revenne', altessa: 'Altessa' } as Record<string, string>,
    cycles: {
      ossmark: 'The Remaking',
      ylmara: 'The Unheard',
      twain: 'The Quiet Crown',
      revenne: 'The Forgetting Empress',
      altessa: 'Beyond the Charted Sky',
    } as Record<string, string>,
    heroes: {
      'edmund-harrowgate': 'Edmund Harrowgate',
      'elias-vane': 'Elias Vane',
      dryw: 'Dryw',
      brannoc: 'Brannoc',
      'maren-vos': 'Maren Vos',
      'teodor-kell': 'Teodor Kell',
      'sabine-orlova': 'Sabine Orlova',
      'felix-arkadin': 'Félix Arkadin',
      'ilena-cortaz': 'Ilena Cortaz',
      'tomas-verel': 'Tomás Verel',
      'iolanthe-cray': 'Iolanthe Cray',
      tamsin: 'Tamsin',
      bryn: 'Bryn',
      'the-grey-clerk': 'The Grey Clerk',
      'casimir-lenoir': 'Casimir Lenoir',
      'nico-sabral': 'Nico Sabral',
      maelis: 'Maelis',
    } as Record<string, string>,
  },

  /** small interface words used by shared scripts (the phone carousels) */
  ui: {
    carousel: 'carousel',
    cards: 'Cards',
    prev: 'Previous card',
    next: 'Next card',
    /** "{n}" — the card, "{total}" — how many */
    of: '{n} of {total}',
  },

  nav: {
    logo: 'The Shards of Aethelon',
    /** the wordmark: the small upper line and the big name */
    logoTop: 'The Shards of',
    logoMain: 'Aethelon',
    worlds: 'Worlds',
    books: 'Books',
    cta: 'Start reading',
    language: 'Language',
    soon: 'soon',
    languages: [
      { code: 'en', label: 'English', ready: true },
      { code: 'uk', label: 'Українська', ready: true },
      { code: 'ru', label: 'Русский', ready: true },
    ],
    skip: 'Skip to content',
    menu: 'Menu',
    close: 'Close',
  },

  worlds: {
    ossmark: {
      will: 'Transmutation',
      line: 'Iron cities over a bottomless chasm, run on a power too heavy to move by hand.',
    },
    ylmara: {
      will: 'Harmony',
      line: 'Castles are grown, armour is bred, and the forest is always listening.',
    },
    twain: {
      will: 'Bond',
      line: 'A quiet kingdom where every person walks beside a pale double of themselves.',
    },
    revenne: {
      will: 'Memory',
      line: 'An empire where a handful of people can bring things back from their dreams.',
    },
    altessa: {
      will: 'Freedom',
      line: 'No ground at all: islands adrift above the clouds, and ships that sail between them.',
    },
  },

  hero: {
    title: 'Aethelon',
    scroll: 'Scroll',
    after: 'Fifteen hundred years ago one world broke into five.',
    enter: 'Enter',
  },

  mechanics: {
    section: 'The Source',
    steps: [
      {
        id: 'source',
        short: 'The Source',
        title: 'One world, one Source',
        text: 'Aethelon was a single world. At its centre lay the Source, a living force of creation with five Wills woven through it: Transmutation, Harmony, Bond, Memory and Freedom. Each Will touched the two beside it, and together they made everything there was.',
      },
      {
        id: 'break',
        short: 'The Break',
        title: 'The Break',
        text: 'The priests and scholars of Aethelon wanted each Will on its own, so they could command it. They spent generations working the strands apart. About fifteen hundred years ago the Source gave way along the seams they had opened, and the world went with it.',
      },
      {
        id: 'hearts',
        short: 'The Hearts',
        title: 'Five Hearts',
        text: 'Five torn pieces of the Source fell into the cores of five new worlds. Over the centuries each Heart rebuilt its world around its own Will, down to the weather, the trade and what people pray to.',
      },
      {
        id: 'aether',
        short: 'Aether',
        title: 'Aether, five ways',
        text: 'The power of the Hearts is called aether. It is one force, and no two worlds wear it alike.',
      },
    ],
    aether: {
      ossmark: {
        name: 'Od',
        text: 'Dense, inert, buried deep. It moves only through machines and exact sums. Get the proportions wrong and it either stays put or goes all at once.',
      },
      ylmara: {
        name: 'The common rhythm',
        text: 'One pulse shared by everything alive. Healing, growing and speaking to animals are the same act: asking the whole.',
      },
      twain: {
        name: 'The thread',
        text: 'It runs between a person and their Totem. You can look through it, strike with it, shelter behind it. The further the Totem, the weaker it holds.',
      },
      revenne: {
        name: 'The Reverie',
        text: 'A layer of dream that every sleeper brushes and only oneiromancers can enter. What they bring back may last an hour, or stand in a square for years.',
      },
      altessa: {
        name: 'Crystal',
        text: 'It pulls away from the ground and from itself. Runes are the only way to bind it, and the archipelago is held together by one stave nobody remembers in full.',
      },
    },
  },

  scars: {
    section: 'The Scars',
    title: 'Where the worlds still touch',
    lead: 'The seams of the Break never fully closed. Sixty Scars still join the five worlds: at the bottom of a lake, in a cathedral wall, in a mine under Vellmouth, in open sky. Some have held for centuries. Others last a season.',
    legend: 'Each torn line is a handful of Scars. The denser the tears, the closer the two worlds.',
    hint: 'Point at a world or a rift.',
    notable: 'Worth knowing',
    law: 'Where two Wills touched in the Source, the seams tore thickest. Former neighbours are still the closest.',
    change: 'Whatever crosses slowly starts to obey the Will of its new world. So does a person who stays too long.',
    /** plural forms by Intl.PluralRules: one / few / many (English uses one and many) */
    one: 'Scar',
    few: 'Scars',
    many: 'Scars',
    leadsTo: 'Leads to',
    known: 'Best known',
    callouts: {
      record: 'the most of any pair',
      only: 'the only one, and a quiet war over it',
      none: 'none found yet',
    },
    pairs: {
      'twain-revenne': { name: 'The Still Lake', text: 'At dusk the reflection on the water becomes a door.' },
      'ylmara-twain': { name: 'The Briar Gate', text: 'A thicket in the marshes of the Mirror Fens.' },
      'ossmark-altessa': { name: 'The Updraft', text: 'A wind that rises from the bottom of the chasm under Vellmouth. The Ledger’s main trade road.' },
      'ossmark-ylmara': { name: 'The Rot', text: 'A rotting mine gallery. Whatever passes through comes out a little wrong. Smugglers use it anyway.' },
      'revenne-altessa': { name: 'The Sleepwalk', text: 'Passable only by someone who is asleep. Some of the eight work only in dreams.' },
      'ylmara-altessa': { name: '', text: '' },
      'ossmark-revenne': { name: 'The Unlit Stair', text: 'A palace stair brought out of a dream. It ends in an abandoned mine.' },
      'ossmark-twain': { name: '', text: '' },
      'ylmara-revenne': { name: 'The Last Door', text: 'The only one between the two worlds, and everyone who knows of it wants it.' },
      'twain-altessa': { name: '', text: 'Not one has ever been found. The Ledger has promised a fortune to whoever finds the first.' },
    } as Record<string, { name: string; text: string }>,
    whoTitle: 'Who walks through',
    groups: [
      {
        name: 'The Unbroken',
        tag: 'Survivors of the Break',
        text: 'Seven apprentices who stood inside the ritual circle. The Break went straight through them. They do not age, and they can feel a Scar from miles away.',
      },
      {
        name: 'The Ledger',
        tag: 'Trading guild',
        text: 'Knows most of the Scars, sells passage through them and keeps the secret, because the secret pays.',
      },
      {
        name: 'The Crooked Way',
        tag: 'Smugglers',
        text: 'Crews who run the unstable Scars the Ledger will not touch, and cargo the Ledger would rather not see.',
      },
      {
        name: 'The Concord',
        tag: 'Secret society',
        text: 'Scholars who think the Break can be undone, and are quietly running the experiments to prove it.',
      },
      {
        name: 'Seamwalkers',
        tag: 'Everyone who crosses',
        text: 'Couriers, healers, loners, ship crews. Anyone who has stepped through a Scar and come back.',
      },
    ],
  },

  timeline: {
    section: 'Chronicle',
    title: 'Fifteen centuries on one thread',
    lead: 'Years in the five worlds are counted from the Break. Almost nobody knows what the count began with.',
    events: [
      {
        era: 'Before the count',
        title: 'One world',
        image: 'one-world',
        imageAlt: 'Morning light falls on a domed temple in a valley of towering trees, stone towns and floating rocks.',
        text: 'Aethelon is whole: one sky, one Source, five Wills woven so tightly that no one thinks of them as five.',
      },
      {
        era: 'The last centuries',
        title: 'The unweaving',
        image: 'the-unweaving',
        imageAlt: 'Five coloured threads are drawn from a white sphere into separate bronze frames.',
        text: 'Its priests and scholars learn to pull a single Will loose. Each generation pulls a little further than the last, and writes down exactly how.',
      },
      {
        era: 'The last night',
        title: 'The circle',
        image: 'the-circle',
        imageAlt: 'Seven apprentices stand inside a glowing ring on a mountain terrace at night.',
        text: 'Seven apprentices stand inside the ritual circle while their masters pull the last strands apart.',
      },
      {
        era: 'Year 0',
        title: 'The Break',
        image: 'the-break',
        imageAlt: 'A sphere cracks open above the mountains and five coloured streaks fall into the night.',
        text: 'The Source tears along every seam that was opened. Five Hearts fall away, each into a world of its own. The seven in the circle live, and stop ageing.',
        break: true,
      },
      {
        era: 'The first centuries',
        title: 'Five worlds forget',
        image: 'five-worlds-forget',
        imageAlt: 'A child eats bread on a bakery step carved with the faint outline of a sphere.',
        text: 'Each Heart remakes its world around its own Will. Within a few lifetimes nobody remembers there was ever anything else.',
      },
      {
        era: 'Early years',
        title: 'The Ledger',
        image: 'the-ledger',
        imageAlt: 'The Grey Clerk writes in an open ledger by candlelight beside a pinned map.',
        text: 'One of the seven, the Grey Clerk, founds a guild that maps the Scars, sells passage through them and tells no one else they exist.',
      },
      {
        era: 'Here and there',
        title: 'The first crossings',
        image: 'the-first-crossings',
        imageAlt: 'A shepherd steps out of a sea cave and sees two moons above the beach.',
        text: 'Now and then someone walks into a cave, a lake or a ruined wall and comes out under another sky. Most never find the way back. A few learn it.',
      },
      {
        era: 'Later',
        title: 'The Crooked Way',
        image: 'the-crooked-way',
        imageAlt: 'A schooner sails through the night towards a tear in the sky that reveals rooftops at dawn.',
        text: 'Smuggling crews start running the unstable Scars the Ledger will not touch, carrying what the Ledger would rather not see.',
      },
      {
        era: 'Centuries later',
        title: 'The Concord',
        image: 'the-concord',
        imageAlt: 'Maelis watches five scholars study a glass sphere filled with mist.',
        text: 'A society of scholars starts asking whether the Wills could be woven back together. Its members believe they answer to no one.',
      },
      {
        era: 'Year 1500',
        title: 'Now',
        image: 'now',
        imageAlt: 'A traveller in a ruined gallery faces a narrow Scar opening onto a sunlit valley.',
        text: 'Sixty Scars are known. In five worlds five stories begin, and none of their heroes knows about the others yet.',
      },
    ],
  },

  web: {
    section: 'Seamwalkers',
    title: 'A web across five worlds',
    lead: 'Seven people walk between the worlds. Through them, the heroes of every cycle are tied to each other, mostly without knowing it.',
    inner: 'Seamwalkers',
    outer: 'Heroes of the cycles',
    open: 'Open',
    close: 'Close',
    story: 'Story',
    can: 'Abilities',
    ties: 'Ties',
    seamwalker: 'Seamwalker',
    slide: 'Picture',
    prev: 'Previous picture',
    next: 'Next picture',
    camp: { ledger: 'Works for the Ledger, without knowing it', concord: 'Works for the Concord, without knowing it' },
  },

  heroes: {
    'edmund-harrowgate': {
      role: 'Inventor from the upper city of Vellmouth',
      line: 'Has never met a problem he could not buy or fix, until his friend fell ill.',
      story: 'Heir to one of the great industrial houses of Vellmouth, Edmund went down to the Sump looking for someone else’s calculations and found the one person who thinks faster than he does. Together they found a way to work od into living flesh: the Quickening. Now every power in the city wants it, and Edmund wants it used slowly, by the rules. He always wears gloves: the od scars on his hands are the one thing his father could not fix.',
      can: ['An arc gauntlet of his own design: od turns into lightning in his palm', 'A featherbelt: leaps the height of a house and lands without harm', 'The Quickening: works od into living flesh to close a wound or wake a dead limb'],
    },
    'elias-vane': {
      role: 'Self-taught scientist from the Sump',
      line: 'Dying of od sickness, and in a hurry.',
      story: 'For ten years the Academy printed his work under other people’s names. Elias has od sickness and keeps a diary in seconds: how long the last attack lasted, how long until the next. The Quickening is his last chance, and the chance of thousands like him in the lower city. He will not wait for the laws to catch up, and he will not take help from Edmund when he needs it most.',
      can: ['Feels a vein of od through stone, without any instrument', 'Runs his own body on od for a few minutes: faster and stronger, until the next attack', 'One touch can push any od machine past its limit, sometimes too far'],
    },
    'ilena-cortaz': {
      role: 'Navigator and cartographer',
      line: 'Draws false maps on purpose, so the crown never finds the islands she discovers.',
      story: 'Daughter of a captain whose expedition vanished past the edge of the charts. Ilena is the best navigator in the archipelago and is always clipped to the ship: nobody on board knows she is afraid of heights. Somewhere past the last chart is her father, and something that should not be there at all.',
      can: ['A crystal bracer with two staves: a wall of wind against arrows and hooks, and a disarm that tears the blade from a hand', 'Reads the winds and knows where an island will drift in a week', 'Her false maps fool even royal navigators'],
    },
    'tomas-verel': {
      role: 'Rune master, exiled from Serreval',
      line: 'Once brought down ships. Now carves toy boats with real runes for children.',
      story: 'In his youth Tomás was a battle stave-wright in the wars over the sky routes. He was exiled for carving a forbidden stave that loosens the bonds of a whole island; he never asked who ordered it, or why. These days he drinks, grumbles and carves little boats that really fly. He has been to Aldaya before, and knows more about it than he says.',
      can: ['Closes a stave on his bracer mid-fight: a circle of weight that drops a boarding party to its knees', '“Let go into the sky”: throws an enemy upward and cuts whatever held him', 'Knows the forbidden stave that loosens the bonds of a whole island'],
    },
    dryw: {
      role: 'Resonant from a village of Ylmara',
      line: 'When she goes quiet, the forest stops hearing her.',
      story: 'Seventeen, raised by a village healer. As a child, hiding from everyone, Dryw found she could sound against her own resonance and fall silent: the forest, the beasts and the Order stop noticing her. To the lords she is the perfect spy; to the Order of Listeners she is a threat. After a long silence she talks to the trees out loud, to check they can still hear her.',
      can: ['Ylmaran resonance: grows, heals, calls beasts out of the forest', 'Silence: walks past guards, beasts and the Order’s traps unnoticed, but cannot cast or be healed while silent', 'Mutes any resonance a step away: breaks an enemy’s healing, knocks a beast off its order'],
    },
    brannoc: {
      role: 'Knight-rider of the Order of Listeners',
      line: 'Chosen by a beast, not by a lord.',
      story: 'A commoner made a knight because a war-beast chose him. The Order rewarded him with night eyes, and since then he has not seen the colours of day. He has been sent to bring Dryw to the Order. On the road, inside her silence, he hears quiet for the first time in his life, and finds he likes it.',
      can: ['Rides a war-beast grown by the Order’s gardeners that answers only to him', 'Night eyes: sees in the dark as by day, and has lost the colours of day for it', 'Hears the forest’s resonance and knows where an ambush is waiting'],
    },
    'maren-vos': {
      role: 'Heir to a claimant to the throne',
      line: 'Has never told a lie. People still leave her table believing several.',
      story: 'Raised from childhood to be a quiet political piece. Her Totem, a heron, is restless and gives away everything Maren hides, so she learned to say only true things, arranged to mislead. Nobody in the kingdom negotiates better. She is also the only one who has noticed that the royal archivist has the same face as in hundred-year-old portraits.',
      can: ['Merging: unseen by people and their Totems while she keeps still; the longer she waits, the harder her first strike', 'Strike through the thread: her thrust lands where the heron stands, across the room', 'Through the heron’s eyes: sees who is about to move before they move'],
    },
    'teodor-kell': {
      role: 'Knight of Merging',
      line: 'Serves a claimant he does not believe in, because he gave his word.',
      story: 'A man of honour with an old wolf for a Totem. The wolf is sick and the thread between them is fading; Teodor is afraid of being left without it. To keep it alive he buys medicine from another world through the Ledger, and the Ledger now holds his debt and uses it.',
      can: ['Merging: feels every enemy around him, even behind his back', 'A long, strong thread: his wolf ranges far without losing strength', 'Through the wolf’s eyes: follows a trail a week old'],
    },
    'sabine-orlova': {
      role: 'Memory healer to the Empress',
      line: 'The first suspect when the Empress starts to forget.',
      story: 'A cold manner, a sharp tongue, and sentimental underneath. To pay for her sister’s treatment Sabine sells other people’s memories on the black market, and keeps a box of the ones she could never bring herself to sell. When someone starts stealing the Empress’s memories at night, she has to work with a dream thief to find out who.',
      can: ['Walks into other people’s dreams and lifts nightmares', 'Cuts a memory out cleanly, or puts a lost one back', 'Reads a stolen memory like a letter: whose it was and whose hands it passed through'],
    },
    'felix-arkadin': {
      role: 'Dream thief, a dropout of the College',
      line: 'The best unlicensed duellist in anyone’s dreams.',
      story: 'Charming and ironic. The skills Félix brings back from sleep fade, so he is always half asleep and nods off at the worst possible moments. He once taught a smuggler captain to steer a ship in his sleep and has never let him forget it. He has never seen a single dream of his own, only other people’s.',
      can: ['Duels in dreams, where a lost fight leaves no mark on the body', 'Brings skills out of sleep: for a few hours he fences like a master, then it fades', 'Slips into a sleeper’s dream uninvited and out before they wake'],
    },
    'the-grey-clerk': {
      role: 'One of the Unbroken, founder of the Ledger',
      line: 'A quiet man with ink on his fingers and a new name in every book.',
      story: 'One of the seven apprentices who stood inside the circle at the Break. He does not age, and no world will keep him for longer than a year. Fifteen centuries ago he founded the Ledger, so that the secret of the Scars would stay with those who profit from keeping it. Anyone who comes too close to the Hearts is quietly crossed out. When he is alone he hums a tune nobody in any of the five worlds knows.',
      can: ['Feels a Scar from miles away and knows when one opens', 'Does not age; the Will of a new world takes hold of him slower than of anyone', 'Knows almost every Scar and the price of every passage'],
    },
    maelis: {
      role: 'One of the Unbroken, hidden head of the Concord',
      line: 'Wants to put the world back together, carefully this time.',
      story: 'The second of the seven, a woman with no age and no home world. Maelis is sure the Break happened because the Wills were unwoven roughly, and that she knows how to weave them back gently. The scholars of the Concord believe they work for science; they work for her. In every world she carries one thing from another.',
      can: ['Feels the Scars as the Clerk does', 'Does not age', 'Has lived in all five worlds and keeps a little of each one’s craft'],
    },
    'iolanthe-cray': {
      role: 'The Ledger’s factor in Vellmouth',
      line: 'Sells insurance on Lantern Row, and passage through the Scars to anyone who asks the right way.',
      story: 'Officially she runs an insurance office. In fact passage through the Scars, smuggled medicine and debts all go through her hands. Once Iolanthe broke the Ledger’s first rule and carried a child through a Scar to save her life. The child was Tamsin, who has no idea.',
      can: ['A brass leg driven by od: runs faster than a horse for a short stretch, kicks through a door', 'A cane with an od charge in the handle, for those who forget their manners', 'Sells passage through the Scars of Ossmark'],
    },
    'nico-sabral': {
      role: 'Smuggler captain of the Crooked Way',
      line: 'Sails a Scar you can only cross asleep.',
      story: 'Captain of the schooner Pardela. Nico runs the Sleepwalk between Altessa and Revenne: the whole crew sleeps and he steers in his dream. After every crossing he is less sure which of his memories really happened. What he wants is an island of his own, with real earth, not crates on a roof.',
      can: ['Steers a ship in his sleep through the Sleepwalk', 'Falls asleep on command, anywhere, in seconds', 'A bracer with one stave: a calm in which no stave works, his own included'],
    },
    'casimir-lenoir': {
      role: 'Professor of the Imperial College, scholar of the Concord',
      line: 'Believes the Break is an illness, and that it can be cured.',
      story: 'Gentle, absent-minded, brilliant. Casimir studies the nature of dreams and, in secret, the nature of the Hearts. Through a front society he funds Edmund Harrowgate’s work in Ossmark. Years in the Reverie have left him unsure, some mornings, which world he woke up in. He writes letters to Maelis and never sends them.',
      can: ['A minor Bearer: brings small things out of dreams into the waking world, a key, a lamp, a door that was not there', 'Walks the Reverie as easily as a corridor of the College', 'Finds traces of Aethelon in other people’s memories'],
    },
    tamsin: {
      role: 'Scar runner',
      line: 'Born inside a Scar, and belongs to two worlds at once.',
      story: 'Fourteen. Tamsin was born inside the Rot, the rotting Scar between Ossmark and Ylmara: her eyes are amber like od and chitin shows on her shoulders. She crosses Scars that kill or maim everyone else, which makes her the Crooked Way’s best courier and a prize for anyone who knows what she is. She wants to know who her mother was, and why she left her there.',
      can: ['Crosses unstable Scars that kill or maim anyone else', 'The chitin on her shoulders turns a blade', 'Her amber eyes see the glow of od through walls'],
    },
    bryn: {
      role: 'Wandering healer from Ylmara',
      line: 'Went to fight a plague forty years ago and never came home.',
      story: 'Seventy. Forty years ago Bryn went through the Briar Gate to fight a plague in Twain and stayed. The Will of Twain changed her: she is the only Ylmaran with a Totem, a white hare so faint it is barely there. She wants to go home and is afraid of what home would do to her and to the hare.',
      can: ['Ylmaran healing resonance: closes wounds and draws out fever', 'A white hare Totem: faint, but through its eyes she finds the sick in any crowd', 'Hears the forest and feels the thread at the same time'],
    },
  } as Record<string, { role: string; line: string; story: string; can: string[] }>,

  ties: {
    'casimir-lenoir|edmund-harrowgate': 'Secretly funds the Quickening through a front society.',
    'iolanthe-cray|elias-vane': 'Supplies medicine from Ylmara; is paid in formulas.',
    'tamsin|elias-vane': 'Carries his medicine through the Rot.',
    'felix-arkadin|edmund-harrowgate': 'Hired to steal the Quickening straight out of his dreams.',
    'nico-sabral|ilena-cortaz': 'Buys her false maps, knowing they are false.',
    'the-grey-clerk|ilena-cortaz': 'Knows what happened to her father.',
    'maelis|tomas-verel': 'Ordered the forbidden stave under a false name.',
    'bryn|brannoc': 'His grandmother. They have never met.',
    'bryn|dryw': 'Taught the healer who raised her.',
    'tamsin|dryw': 'Friends: both know how to go unnoticed.',
    'iolanthe-cray|teodor-kell': 'Holds his debt.',
    'bryn|teodor-kell': 'Keeps his old wolf alive.',
    'the-grey-clerk|maren-vos': 'The royal archivist she almost sees through.',
    'casimir-lenoir|sabine-orlova': 'Her best buyer of stolen memories.',
    'nico-sabral|felix-arkadin': 'Taught to steer in his sleep; still owes him.',
    'casimir-lenoir|felix-arkadin': 'His employer in the Quickening job.',
    'the-grey-clerk|maelis': 'Fifteen centuries of the same argument.',
    'maelis|casimir-lenoir': 'Leads him without his knowing.',
    'the-grey-clerk|iolanthe-cray': 'His best factor.',
    'iolanthe-cray|tamsin': 'Carried her out of the Rot. Tamsin does not know.',
    'tamsin|nico-sabral': 'Runs his cargo past the Ledger.',
    'bryn|iolanthe-cray': 'Gets her medicines through the Ledger.',
  } as Record<string, string>,

  quiz: {
    title: 'Who in Aethelon is closest to you?',
    /** the same title as the banner sets it, line by line */
    titleLines: ['Who in Aethelon', 'is closest to you?'],
    text: 'Twelve questions, no right answers. At the end you meet the hero whose choices come closest to your own.',
    cta: 'Take the test',
    modal: quizModal,
  },

  footer: {
    ctaTitle: 'Every cycle stands on its own',
    ctaText: 'Begin with whichever world pulls at you. The Scars lead to the others sooner or later.',
    tagline: 'Five worlds that were once one, and fifteen books about what happened after.',
    worlds: 'Worlds',
    explore: 'Explore',
    books: 'All books',
    order: 'Where to start',
    scars: 'The Scars',
    language: 'Language',
    disclaimer: 'A concept project. The worlds and the books are fictional.',
    top: 'Back to top',
  },

  pages: { ossmark, ylmara, twain, revenne, altessa },
  books,

  /** the 404 page (pages/404.astro); one page for every language, picked by the address */
  notFound: {
    meta: 'Page not found',
    title: 'This page fell through a Scar',
    text: 'Whatever was here has crossed into another world. The other five are still where you left them.',
    home: 'Back to Aethelon',
    worlds: 'Or go straight to a world',
  },

  stub: {
    book: 'Book',
    soon: 'This world is still being written.',
    back: 'Back to Aethelon',
  },
};

export default en;
