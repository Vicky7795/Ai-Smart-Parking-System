export const APP_TZ = 'Asia/Kolkata';

export const todayIST = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: APP_TZ }).format(now);

export const nowTimeIST = (now = new Date()) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(now);

export const toISTInstant = (dateStr, timeStr = '00:00') =>
  new Date(`${dateStr}T${timeStr}:00.000+05:30`);

export const isPastIST = (dateStr, timeStr, now = new Date()) => {
  if (!dateStr || !timeStr) return false;
  const today = todayIST(now);
  return dateStr < today || (dateStr === today && timeStr < nowTimeIST(now));
};

export const nextFullHourIST = (now = new Date()) => {
  const hour = Number(nowTimeIST(now).slice(0, 2));
  if (hour >= 23) return '00:00';
  return `${String(hour + 1).padStart(2, '0')}:00`;
};

export const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: APP_TZ
  }).format(d);
};

export const formatTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: APP_TZ
  }).format(d);
};

export const formatTimeRange = (startAt, endAt) => {
  if (!startAt || !endAt) return '';
  const s = new Date(startAt);
  const e = new Date(endAt);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '';
  const sameDay = todayIST(s) === todayIST(e);
  return `${formatTime(s)} – ${formatTime(e)}${sameDay ? '' : ' (next day)'}`;
};

export const formatBookingTimeRange = (booking, fallbackDateStr = '') => {
  if (booking?.startAt && booking?.endAt) {
    return formatTimeRange(booking.startAt, booking.endAt);
  }
  if (booking?.startTime && booking?.hours) {
    const baseDate = fallbackDateStr || (booking.bookingDate ? todayIST(new Date(booking.bookingDate)) : todayIST());
    const start = toISTInstant(baseDate, booking.startTime);
    if (Number.isNaN(start.getTime())) return '';
    const end = new Date(start.getTime() + Number(booking.hours) * 3600000);
    return formatTimeRange(start, end);
  }
  return '';
};
