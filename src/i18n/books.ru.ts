/** The books page and the store modal. Russian. */
export default {
  meta: {
    title: 'Книги',
    description: 'Пятнадцать книг в пяти циклах, по циклу на каждый мир Этелона.',
  },
  /** read by screen readers only; the page opens straight onto the shelves */
  title: 'Пятнадцать книг',
  /** accessible name of the bookcase */
  shelves: 'Книжный шкаф',
  /** "{n}" is the book's number in its cycle */
  spine: 'Книга {n}',
  visit: 'В мир {world}',
  book: 'Книга',
  read: 'Где читать',
  stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],

  /** the modal behind every store button: the books are a concept, so there is no shop page */
  store: {
    title: 'Только на этой полке',
    text: 'Осколки Этелона — концепт: пять подробно продуманных миров и пятнадцать книг, которых пока нет. Если бы они вышли, эта кнопка открыла бы цикл «{cycle}» на {store}.',
    back: 'Назад к книгам',
    close: 'Закрыть',
  },
};
