import type { CSSProperties } from 'react';
import { cx, drawingAria } from './helpers';
import { Mascot } from './mascot';

// The onboarding finish (spec 9.7): the three mascots, the parts of a DNA nucleotide, slide
// together into one, once, in 600 ms. components.css starts them apart when the drawing appears.

export interface NucleotideProps {
  /** Slides the shapes together as the drawing appears; without it they already are. */
  play?: boolean;
  /** Width and height of each shape in px. */
  size?: number;
  /** What the drawing shows, for a meaningful image; leave out when it only decorates. */
  label?: string;
  className?: string;
}

export function Nucleotide({ play = false, size = 120, label, className }: NucleotideProps) {
  return (
    <div
      className={cx('ui-nucleotide', play && 'ui-nucleotide--play', className)}
      style={{ '--ui-part-size': `${String(size)}px` } as CSSProperties}
      {...drawingAria(label)}
    >
      <Mascot kind="phosphate" size={size} />
      <Mascot kind="pentose" size={size} />
      <Mascot kind="base" size={size} />
    </div>
  );
}
