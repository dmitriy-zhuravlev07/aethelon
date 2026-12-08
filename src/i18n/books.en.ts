/** The books page and the store modal. English draft. */
export default {
  meta: {
    title: 'Books',
    description: 'Fifteen books in five cycles, one cycle for each world of Aethelon.',
  },
  /** read by screen readers only; the page opens straight onto the shelves */
  title: 'Fifteen books',
  /** accessible name of the bookcase */
  shelves: 'The bookcase',
  /** "{n}" is the book's number in its cycle */
  spine: 'Book {n}',
  visit: 'Go to {world}',
  book: 'Book',
  read: 'Where to read',
  stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],

  /** the modal behind every store button: the books are a concept, so there is no shop page */
  store: {
    title: 'Only on this shelf',
    text: 'The Shards of Aethelon is a concept: five worlds worked out in detail and fifteen books that do not exist yet. If they did, this button would open {cycle} on {store}.',
    back: 'Back to the books',
    close: 'Close',
  },
};
