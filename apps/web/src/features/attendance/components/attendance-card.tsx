import 'server-only';
import { overviewCopy } from './copy-server';
import { OverviewCard } from './overview-card';

/** Home's attendance card (spec 8.3), with its words. */
export async function AttendanceCard() {
  return <OverviewCard copy={await overviewCopy()} />;
}
