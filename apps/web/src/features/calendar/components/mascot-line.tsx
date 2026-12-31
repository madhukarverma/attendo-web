import 'server-only';
import { mascotLineCopy } from './copy-server';
import { TodaysLine } from './todays-line';

/** The mascot line (HOME-F-003), above Home's cards and in Classes, with its words. */
export async function MascotLine() {
  return <TodaysLine copy={await mascotLineCopy()} />;
}
