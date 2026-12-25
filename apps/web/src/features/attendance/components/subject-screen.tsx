import 'server-only';
import { subjectCopy } from './copy-server';
import { Subject } from './subject';

/**
 * /app/classes/[subjectId] (spec 8.4). Like Classes, the page itself holds nothing of the
 * student's but their ID, and nothing of the subject either (Stage 2 D3).
 */
export async function SubjectScreen() {
  return <Subject copy={await subjectCopy()} />;
}
