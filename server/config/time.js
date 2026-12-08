export const APP_TZ = 'Asia/Kolkata';
const IST_OFFSET = '+05:30';

export const toInstant = (dateStr, timeStr = '00:00') => {
  const d = new Date(`${dateStr}T${timeStr}:00.000${IST_OFFSET}`);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date/time');
  return d;
};

export const addHours = (d, h) => new Date(d.getTime() + h * 3600000);

export const istDateStr = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: APP_TZ }).format(d);

export const istDayStart = (d = new Date()) => toInstant(istDateStr(d));
