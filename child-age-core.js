const DAY = 86400000;
const iso = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseChildDate(value) {
  if (typeof value !== 'string') return null;
  const m = iso.exec(value);
  if (!m) return null;
  const [,y,mo,d] = m.map(Number);
  if (y < 1900 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const stamp = Date.UTC(y,mo-1,d), parsed = new Date(stamp);
  return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === mo - 1 && parsed.getUTCDate() === d ? {y,mo,d,stamp} : null;
}

export function childToday(now = new Date()) {
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].map((x,i)=>String(x).padStart(i?2:4,'0')).join('-');
}

// For months with no matching day, the anniversary is the last day of that month.
export function monthAnniversary(date, months) {
  const a = parseChildDate(date);
  if (!a || !Number.isSafeInteger(months) || months < 0 || months > 240) return null;
  const next = a.y * 12 + a.mo - 1 + months;
  const y = Math.floor(next/12), m = next % 12;
  const d = Math.min(a.d, new Date(Date.UTC(y,m+1,0)).getUTCDate());
  return [y,m+1,d].map((x,i)=>String(x).padStart(i?2:4,'0')).join('-');
}

export function childFeedingBand(months) {
  if (!Number.isInteger(months) || months < 0) return null;
  return months < 6 ? 'birth-u6' : months < 9 ? '6-8' : months < 12 ? '9-11' : months < 24 ? '12-23' : months < 36 ? '24-35' : months < 60 ? '36-59' : months <= 228 ? '60-228' : null;
}

export function childAge({dateOfBirth,assessmentDate,documentedAgeDays} = {}, {today=childToday()}={}) {
  const at = parseChildDate(assessmentDate), now = parseChildDate(today);
  if (!at || !now || at.stamp > now.stamp) return {status:'invalid-assessment-date'};
  if (!dateOfBirth) {
    if (documentedAgeDays == null || documentedAgeDays === '') return {status:'unknown-age',ageDays:null,completedMonths:null,completedYears:null,feedingBand:null};
    if (!Number.isSafeInteger(documentedAgeDays) || documentedAgeDays<0 || documentedAgeDays>7000) return {status:'invalid-documented-age'};
    // Day-only recorded age cannot establish a calendar-month anniversary.
    return {status:'documented-days-only',ageDays:documentedAgeDays,completedMonths:null,completedYears:null,feedingBand:null};
  }
  const birth = parseChildDate(dateOfBirth);
  if (!birth || birth.stamp > at.stamp) return {status:'invalid-birth-date'};
  let months = (at.y-birth.y)*12+at.mo-birth.mo;
  if (months > 229) return {status:'outside-child-range'};
  if (assessmentDate < monthAnniversary(dateOfBirth,months)) months--;
  const feedingBand=childFeedingBand(months);
  if (!feedingBand) return {status:'outside-child-range'};
  const ageDays=(at.stamp-birth.stamp)/DAY;
  return {status:'exact',ageDays,completedMonths:months,completedYears:Math.floor(months/12),feedingBand,
    growthReferenceBand:months<60?'who-2006-age-day-domain':'who-2007-month-domain'};
}
