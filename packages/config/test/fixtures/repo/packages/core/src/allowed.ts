import { addDays } from 'date-fns';
import { v7 } from 'uuid';
import { z } from 'zod';

export const schema = z.string();
export const tomorrow = addDays;
export const id = v7;
