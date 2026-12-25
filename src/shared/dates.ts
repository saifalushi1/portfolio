import type { Month } from '../content/index.ts';

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatMonth = (month: Month) => monthFormat.format(new Date(`${month}-01T00:00:00Z`));

export const formatPeriod = (start: Month, end?: Month) =>
  `${formatMonth(start)} – ${end ? formatMonth(end) : 'Present'}`;
