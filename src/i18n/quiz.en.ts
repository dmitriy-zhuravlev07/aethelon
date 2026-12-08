/** The quiz modal (docs/32-quiz.md). English draft. The effect of every answer lives in data/quiz.ts. */
export default {
  /** "{n}" — the question, "{total}" — how many */
  progress: 'Question {n} of {total}',
  back: 'Back',
  close: 'Close',
  shows: 'What your answers show',
  also: 'And a little of {name}',
  story: 'Read their story',
  visit: 'Go to {world}',
  again: 'Take it again',
  /** on the hero card opened from the result */
  backToResult: 'Back to your result',

  questions: [
    {
      q: 'You are handed a task and not a word of instruction.',
      a: ['I draw up a plan first.', 'I start and work it out as I go.', 'I ask why it needs doing at all.', 'I find someone who has done it before and quietly pick their brains.'],
    },
    {
      q: 'A friend has made a mistake, and other people will pay for it.',
      a: ['I tell them straight.', 'I fix it myself and say nothing.', 'I steer them until they see it for themselves.', 'I warn the people it will hurt.'],
    },
    {
      q: 'A promise you made has become inconvenient.',
      a: ['I keep it anyway.', 'I think again. Things have changed.', 'I keep it in words and do it my own way.', 'I break it and say exactly why.'],
    },
    {
      q: 'An unfamiliar road, the last lamp behind you, and it is getting dark.',
      a: ['I keep walking.', 'I wait for morning.', 'I go on, marking the way back.', 'I find someone to come with me.'],
    },
    {
      q: 'When things go badly, you…',
      a: ['talk to the people closest to me.', 'deal with it alone.', 'bury myself in work.', 'make jokes, and nobody guesses.'],
    },
    {
      q: 'A rule stands between you and helping someone.',
      a: ['I break it.', 'I keep it and look for another way.', 'I get round it so that nobody ever knows.', 'I get the rule changed.'],
    },
    {
      q: 'A free evening, the first in weeks.',
      a: ['I finish what I started.', 'Somewhere loud and full of people.', 'Somewhere quiet, with nobody around.', 'Somewhere I have never been.'],
    },
    {
      q: 'An argument you know you are right about.',
      a: ['I prove it, point by point.', 'I let it go. The person matters more.', 'I let them have the last word, then do it my way.', 'I lose my temper.'],
    },
    {
      q: 'Which frightens you more?',
      a: ['Running out of time.', 'Losing someone close.', 'Losing control.', 'Being tied to one place for good.'],
    },
    {
      q: 'What do you look for first in a person?',
      a: ['Loyalty.', 'A sharp mind.', 'Nerve.', 'Kindness.'],
    },
    {
      q: 'Someone offers you what you have wanted for years. The price is not mentioned.',
      a: ['I take it.', 'I find out the price down to the last coin.', 'I turn it down. It is too good to be true.', 'I take it and make sure someone else pays.'],
    },
    {
      q: 'A door in a wall where yesterday there was no door.',
      a: ['I open it.', 'I listen at it first.', 'I remember the place and come back ready.', 'I tell no one, and open it when nobody is looking.'],
    },
  ],

  /** one word or two for each pole of each trait (data/quiz.ts) */
  traits: {
    A: { plus: 'Plans before acting', minus: 'Acts, then thinks' },
    B: { plus: 'Says it straight', minus: 'Prefers the side door' },
    C: { plus: 'Bound by their word', minus: 'Answers to nobody' },
    D: { plus: 'Careful', minus: 'Drawn to risk' },
    E: { plus: 'Open with people', minus: 'Keeps to themselves' },
    F: { plus: 'Led by the head', minus: 'Led by the heart' },
  },

  /** why the reader is like each hero: habits, not compliments */
  why: {
    'edmund-harrowgate':
      'You would rather do a thing slowly than do it twice. Edmund keeps every calculation and every promise in writing, and believes most things can be mended by someone patient enough. Your answers lean the same way: order first, then nerve.',
    'elias-vane':
      'You do not wait for permission. Elias Vane counts his life in seconds and spends them on work nobody asked him to do, and he will not take help even when he needs it most. You share his hurry, and probably his pride.',
    'ilena-cortaz':
      'You keep your own counsel and your own map. Ilena Cortaz draws false charts so the people she cares about stay hidden, and clips herself to the ship so nobody sees she is afraid. Your answers have the same quiet false bottom.',
    'tomas-verel':
      'You say what you think and expect very little back. Tomás Verel left the rules behind long ago, grumbles at everyone and still carves toy boats for any child who asks. Like him, you know exactly what you will never do again.',
    dryw: 'You would rather go unnoticed, and you are good at it. Dryw can make the whole forest stop hearing her, and after a long silence she talks to the trees out loud to check they still can. You answer to yourself first, and keep your exits open.',
    brannoc:
      'You do what you said you would, and you do it in plain sight. Brannoc is the best in the Order at carrying out an order and the worst at doubting one, until a single road teaches him otherwise. Your answers have his straight back.',
    'maren-vos':
      'You think before you speak and choose every word on purpose. Maren Vos has never told a lie; she simply knows which true things to say, and in what order. Your answers are just as careful, and just as hard to read.',
    'teodor-kell':
      'Your word matters more to you than your comfort. Teodor Kell serves a cause he does not believe in because he promised, and quietly goes into debt to keep an old wolf alive. Like him, you are loyal first and keep the cost to yourself.',
    'sabine-orlova':
      'You seem cooler than you are. Sabine Orlova has a sharp tongue, breaks the law for her sister and keeps a box of memories she could never bring herself to sell. Your answers show the same split: guarded outside, soft where it counts.',
    'felix-arkadin':
      'You improvise, and you enjoy it. Félix Arkadin left the College two years early, falls asleep in the worst places and wins duels he had no business winning. You share his taste for risk and his knack for talking his way out.',
  } as Record<string, string>,
};
