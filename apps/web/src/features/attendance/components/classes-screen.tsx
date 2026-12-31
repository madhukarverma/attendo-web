import 'server-only';
import { subjectsCopy } from '../../academics';
import { MascotLine } from '../../calendar';
import { Classes } from './classes';
import { classesCopy } from './copy-server';

/**
 * /app/classes (spec 8.4). The page itself holds nothing of the student's but their ID (Stage 2
 * D3): all of it is read in the browser.
 */
export async function ClassesScreen() {
  const [copy, subjects] = await Promise.all([classesCopy(), subjectsCopy()]);
  return <Classes copy={copy} subjects={subjects} todaysLine={<MascotLine />} />;
}
