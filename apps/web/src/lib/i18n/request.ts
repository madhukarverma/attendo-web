import { getRequestConfig } from 'next-intl/server';
import messages from '../../../messages/en.json';

// One locale for now (spec 4.7): en-IN, so numbers group the Indian way (1,00,000). Dates and
// times are shown in India Standard Time.
export default getRequestConfig(() =>
  Promise.resolve({ locale: 'en-IN', timeZone: 'Asia/Kolkata', messages }),
);
