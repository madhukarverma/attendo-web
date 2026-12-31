import type { HomeLayout } from '@attendo/db';
import type { SheetCopy } from '../../../lib/form-sheet/copy';

/** A card of Home, by the name it has in `home_layout` (6.6). */
export type HomeCard = HomeLayout['order'][number];

/** The same with its title. */
export interface NamedCard {
  id: HomeCard;
  name: string;
}

/** "Edit Home" (HOME-F-002), with {name}, {place} and {count}. */
export interface EditHomeCopy extends SheetCopy {
  open: string;
  lead: string;
  /** Beside each card's box, whose own name is `showNamed`. */
  show: string;
  showNamed: string;
  up: string;
  down: string;
  /** What a move did, for screen readers. */
  moved: string;
}
