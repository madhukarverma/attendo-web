import 'server-only';
import { nextSemesterCopy } from './copy-server';
import { NextSemester } from './next-semester';

/** Home's card for the move to the next semester (ACAD-F-002), with its words. */
export async function SemesterMoveCard() {
  return <NextSemester copy={await nextSemesterCopy()} />;
}
