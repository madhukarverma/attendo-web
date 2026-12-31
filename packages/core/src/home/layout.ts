// Which cards Home has, and in what order (HOME-F-002, 8.3): what "Edit Home" makes of the student's
// `home_layout` (6.6). It names every card of the spec, also those that a later stage brings, so
// each rule takes the cards that exist (`cards`) and leaves the others where they are.

export interface CardLayout<Card extends string> {
  order: Card[];
  hidden: Card[];
}

/** Every card: the student's order, then what it doesn't name, such as one of a later release. */
function wholeOrder<Card extends string>(
  { order }: Pick<CardLayout<Card>, 'order'>,
  cards: readonly Card[],
): Card[] {
  return [...new Set([...order, ...cards])];
}

/** The cards that exist, in the student's order, hidden ones too. */
export function cardsInOrder<Card extends string>(
  layout: Pick<CardLayout<Card>, 'order'>,
  cards: readonly Card[],
): Card[] {
  return wholeOrder(layout, cards).filter((card) => cards.includes(card));
}

/**
 * Moves a card past the one above it, or the one below it: past the next that exists, so one press
 * always shows. The first can't go up, nor the last down.
 */
export function moveCard<Card extends string>(
  layout: CardLayout<Card>,
  cards: readonly Card[],
  card: Card,
  way: 'up' | 'down',
): CardLayout<Card> {
  const shown = cardsInOrder(layout, cards);
  const past = shown[shown.indexOf(card) + (way === 'up' ? -1 : 1)];
  if (past === undefined) return layout;
  const order = wholeOrder(layout, cards).filter((one) => one !== card);
  order.splice(order.indexOf(past) + (way === 'up' ? 0 : 1), 0, card);
  return { ...layout, order };
}

/** Shows a card, or hides it where it is. */
export function showCard<Card extends string>(
  layout: CardLayout<Card>,
  card: Card,
  shown: boolean,
): CardLayout<Card> {
  const others = layout.hidden.filter((one) => one !== card);
  return { ...layout, hidden: shown ? others : [...others, card] };
}
