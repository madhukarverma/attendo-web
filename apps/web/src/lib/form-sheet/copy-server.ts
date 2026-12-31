import 'server-only';
import { getTranslations } from 'next-intl/server';
import { deviceCopy } from '../device-copy-server';
import type { SheetCopy } from './copy';

export async function sheetCopy(): Promise<SheetCopy> {
  const [t, device] = await Promise.all([getTranslations('common'), deviceCopy()]);
  return { ...device, close: t('close'), save: t('save'), cancel: t('cancel') };
}
