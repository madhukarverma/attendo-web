import { cx, drawingAria } from './helpers';

// Mascot (spec 9.7): the three parts of a DNA nucleotide. Pentose (a rounded pentagon), Phosphate
// (a circle on two short legs) and Base (a 4:3 rectangle, radius 12, on two short legs), each a
// flat fill with a 4 px --ink outline, two vertical eye strokes and a mouth, over a soft shadow.
// Static, so a server page can draw it: moving-mascot.tsx adds the idle loops.

export type MascotKind = 'pentose' | 'phosphate' | 'base';
export type MascotMood = 'happy' | 'neutral' | 'sad';

export interface MascotProps {
  kind: MascotKind;
  mood?: MascotMood;
  /** Width and height in px (the drawing is 120 by 120). */
  size?: number;
  /** What the drawing shows, for a meaningful image; leave out when it only decorates. */
  label?: string;
  className?: string;
}

/** Where each face sits: the centre between the eyes. */
const FACE: Record<MascotKind, { x: number; y: number }> = {
  pentose: { x: 60, y: 60 },
  phosphate: { x: 60, y: 52 },
  base: { x: 60, y: 58 },
};

/** A regular pentagon around (60, 60), radius 44, point up. */
const PENTAGON = '60,16 101.8,46.4 85.9,95.6 34.1,95.6 18.2,46.4';

/** The mouth below a face centre: a smile, a straight line or a frown. */
export function mouthPath(mood: MascotMood, x: number, y: number): string {
  const top = y + 10;
  if (mood === 'neutral') return `M${String(x - 9)} ${String(top + 3)}H${String(x + 9)}`;
  const bend = mood === 'happy' ? 9 : -7;
  const start = mood === 'happy' ? top : top + 6;
  return `M${String(x - 10)} ${String(start)}Q${String(x)} ${String(start + bend)} ${String(x + 10)} ${String(start)}`;
}

function Body({ kind }: { kind: MascotKind }) {
  if (kind === 'pentose') {
    return <polygon className="ui-mascot__body" points={PENTAGON} />;
  }
  if (kind === 'phosphate') {
    return (
      <>
        <path className="ui-mascot__leg" d="M50 86v14M70 86v14" />
        <circle className="ui-mascot__body" cx="60" cy="52" r="36" />
      </>
    );
  }
  return (
    <>
      <path className="ui-mascot__leg" d="M46 86v14M74 86v14" />
      <rect className="ui-mascot__body" x="22" y="29" width="76" height="57" rx="12" />
    </>
  );
}

export function Mascot({ kind, mood = 'happy', size = 120, label, className }: MascotProps) {
  const face = FACE[kind];
  const shadowY = kind === 'pentose' ? 104 : 106;
  return (
    <svg
      className={cx('ui-mascot', `ui-mascot--${kind}`, className)}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      {...drawingAria(label)}
      focusable="false"
    >
      <ellipse className="ui-mascot__shadow" cx="60" cy={shadowY} rx="30" ry="5" />
      {/* What moves; the shadow stays on the ground. */}
      <g className="ui-mascot__figure">
        <Body kind={kind} />
        <path
          className="ui-mascot__face"
          d={`M${String(face.x - 10)} ${String(face.y - 9)}v10M${String(face.x + 10)} ${String(face.y - 9)}v10`}
        />
        <path className="ui-mascot__face" d={mouthPath(mood, face.x, face.y)} />
      </g>
    </svg>
  );
}
