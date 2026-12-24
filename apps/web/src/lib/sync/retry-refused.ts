import { retryDeadEntries } from '@attendo/sync';
import { writeOnDevice } from './device-write';

/** SYNC-204's "Retry" (spec 4.4.5): the changes that were set aside wait again, in their order. */
export async function retryRefused(userId: string): Promise<void> {
  await writeOnDevice(userId, ({ db }) => retryDeadEntries(db));
}
