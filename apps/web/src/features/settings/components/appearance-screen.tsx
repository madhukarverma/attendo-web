import 'server-only';
import { appearanceCopy } from '../copy-server';
import { AppearanceForm } from './appearance-form';
import { SectionScreen } from './section-screen';

/** /app/settings/appearance (SET-F-010, SET-F-030). */
export async function AppearanceScreen() {
  return (
    <SectionScreen section="appearance">
      <AppearanceForm copy={await appearanceCopy()} />
    </SectionScreen>
  );
}
