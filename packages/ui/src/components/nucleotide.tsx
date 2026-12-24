import type { CSSProperties } from 'react';
import { cx, drawingAria } from './helpers';
import { Mascot } from './mascot';

// The onboarding finish (spec 9.7): the three mascots, the parts of a DNA nucleotide, slide
// together into one as the drawing appears, once, in 600 ms (components.css).

export interface NucleotideProps {
  /** Width and height of each shape in px. */
  size?: number;
  /** What the drawing shows, for a meaningful image; leave out when it only decorates. */
  label?: string;
  className?: string;
}

export function Nucleotide({ size = 120, label, className }: NucleotideProps) {
  return (
    <div
      className={cx('ui-nucleotide', className)}
      style={{ '--ui-part-size': `${String(size)}px` } as CSSProperties}
      {...drawingAria(label)}
    >
      <Mascot kind="phosphate" size={size} />
      <Mascot kind="pentose" size={size} />
      <Mascot kind="base" size={size} />
    </div>
  );
}
