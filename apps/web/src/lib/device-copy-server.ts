import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { DeviceCopy } from './device-copy';

export async function deviceCopy(): Promise<DeviceCopy> {
  const [common, errors, settings] = await Promise.all([
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('settings'),
  ]);
  return {
    loading: common('loading'),
    stillLoading: common('stillLoading'),
    failed: errors('SYS-900'),
    retry: common('retry'),
    reportProblem: settings('reportProblem'),
  };
}
