import { ready } from '@attendo/core';
import { button } from '@attendo/ui';

export const shown = ready ? button : '';
