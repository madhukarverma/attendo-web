import { defineAttendoConfig } from '@attendo/config/eslint';

const appTypes = ['route', 'feature', 'server', 'lib', 'sw'];
const packageTypes = ['core', 'db', 'sync', 'ui', 'config'];

export default [
  ...defineAttendoConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    // Spec 4.5 purity, as in the shared preset, plus the two test-only packages spec 3.3 approves
    // for this folder: the test runner and ical.js (feed parsing tests only).
    files: ['src/**/*.test.ts'],
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          checkAllOrigins: true,
          policies: [
            {
              from: { element: { type: 'core' } },
              disallow: [
                { to: { element: { types: [...appTypes, ...packageTypes] } } },
                { to: { module: { origin: ['external', 'core'] } } },
              ],
              message:
                'packages/core tests import only zod, date-fns, uuid, vitest and ical.js (spec 3.3, 4.5).',
            },
            {
              from: { element: { type: 'core' } },
              allow: {
                to: {
                  module: {
                    origin: 'external',
                    source: ['zod', 'date-fns', 'uuid', 'vitest', 'ical.js'],
                  },
                },
              },
            },
          ],
        },
      ],
    },
  },
  // The test runner's own config may import vitest.
  { files: ['vitest.config.ts'], rules: { 'boundaries/dependencies': 'off' } },
];
