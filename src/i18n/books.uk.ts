/** The books page and the store modal. Ukrainian. */
export default {
  meta: {
    title: 'Книги',
    description: 'П’ятнадцять книг у п’яти циклах, по циклу на кожен світ Етелону.',
  },
  /** read by screen readers only; the page opens straight onto the shelves */
  title: 'П’ятнадцять книг',
  /** accessible name of the bookcase */
  shelves: 'Книжкова шафа',
  /** "{n}" is the book's number in its cycle */
  spine: 'Книга {n}',
  visit: 'До світу {world}',
  book: 'Книга',
  read: 'Де читати',
  stores: ['Amazon', 'Apple Books', 'Kobo', 'Audible'],

  /** the modal behind every store button: the books are a concept, so there is no shop page */
  store: {
    title: 'Лише на цій полиці',
    text: 'Осколки Етелону — концепт: п’ять докладно продуманих світів і п’ятнадцять книг, яких поки немає. Якби вони вийшли, ця кнопка відкрила б цикл «{cycle}» на {store}.',
    back: 'Назад до книг',
    close: 'Закрити',
  },
};
