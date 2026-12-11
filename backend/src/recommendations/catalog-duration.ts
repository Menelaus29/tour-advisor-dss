const verifiedDayTrips = new Map([
  ['intour.com.vn/tour-du-lich-long-hai/tour-du-lich-long-hai-1-ngay.html', 2],
  ['vietourist.com.vn/vn/tour/du-lich-vung-tau/tour-vt-964.html', 3],
]);

function sourceKey(source: string | null) {
  if (!source) return '';
  try {
    const url = new URL(source);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/$/, '');
  } catch {
    return '';
  }
}

function statedLength(title: string, pattern: RegExp) {
  const values = new Set(
    Array.from(title.matchAll(pattern), (match) => Number(match[1])),
  );
  return values.size === 1 ? values.values().next().value : undefined;
}

export function catalogDuration(
  name: string,
  sourceUrl: string | null,
  durationDays: number | null,
  durationNights: number | null,
) {
  const title = name.normalize('NFC');
  const titleDays = statedLength(
    title,
    /(?<!\d\s*[-–/]\s*)(?<![\p{L}\p{N}.,])([1-9]\d?)\s*(?:ngày|days?)(?![\p{L}\p{N}])/giu,
  );
  const titleNights = statedLength(
    title,
    /(?<!\d\s*[-–/]\s*)(?<![\p{L}\p{N}.,])(\d{1,2})\s*(?:đêm|nights?)(?![\p{L}\p{N}])/giu,
  );
  const hasConflict =
    (titleDays !== undefined &&
      durationDays !== null &&
      titleDays !== durationDays) ||
    (titleNights !== undefined &&
      durationNights !== null &&
      titleNights !== durationNights);
  if (!hasConflict) return { durationDays, durationNights };

  // These two provider pages list one-day itineraries. Apply the correction
  // only to the conflicting values observed in the catalog export.
  if (
    titleDays === 1 &&
    (titleNights === undefined || titleNights === 0) &&
    durationDays === verifiedDayTrips.get(sourceKey(sourceUrl)) &&
    durationNights === durationDays - 1
  ) {
    return { durationDays: 1, durationNights: 0 };
  }

  return {
    durationDays: null,
    durationNights: null,
    durationNeedsConfirmation: true,
  };
}
