import { getRequestConfig } from 'next-intl/server';
import messages from '../../../messages/en.json';

// One locale for now (spec 4.7). Dates and numbers are shown in India Standard Time.
export default getRequestConfig(() =>
  Promise.resolve({ locale: 'en', timeZone: 'Asia/Kolkata', messages }),
);
