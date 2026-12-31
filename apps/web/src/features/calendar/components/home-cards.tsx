import 'server-only';
import { examsCopy, nextClassCopy } from './copy-server';
import { Exams } from './exams';
import { NextClass } from './next-class';

// Home's two cards of the student's days (8.3), with their words.

export async function NextClassCard() {
  return <NextClass copy={await nextClassCopy()} />;
}

export async function ExamsCard() {
  return <Exams copy={await examsCopy()} />;
}
