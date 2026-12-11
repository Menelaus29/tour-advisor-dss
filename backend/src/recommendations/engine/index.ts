import {
  MIN_LEAD_DAYS,
  TIME_SCORE_DECAY,
  TIME_SCORE_FLOOR,
} from './parameters.js';

export type Profile = 'balanced' | 'economy' | 'quality';

export interface Destination {
  id: string;
  name: string;
  parentId: string | null;
  level: string | null;
}

export interface Departure {
  type: 'fixed' | 'weekday';
  date: string | null;
  weekdays: number[] | null;
  validFrom: string | null;
  validTo: string | null;
  origin: string | null;
}

export interface Tour {
  id: string;
  name: string;
  scope: string;
  active: boolean;
  provider: string;
  originNames: string[];
  destinationIds: string[];
  priceAdult: number | null;
  durationDays: number | null;
  durationNights: number | null;
  durationNeedsConfirmation?: boolean;
  rating: number | null;
  ratingCount: number | null;
  departures: Departure[];
  imageUrl: string | null;
  sourceUrl: string | null;
  description: string | null;
  currency: string;
}

export interface Catalog {
  tours: Tour[];
  destinations: Destination[];
  ratingStats?: { mean: number; medianCount: number } | null;
}

export type Travel =
  | { type: 'date'; date: string; flexibility: number }
  | { type: 'month'; month: string };

export interface RecommendationRequest {
  scope: string;
  origin: string;
  destinationIds: string[];
  adults: number;
  children: number;
  infants: number;
  budget: number | null;
  duration: { min: number; max: number } | null;
  travel: Travel | null;
  profile: Profile;
  requireAll: boolean;
}

export interface RecommendationResult {
  id: string;
  name: string;
  provider: string;
  description: string | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  durationDays: number | null;
  durationNights: number | null;
  durationNeedsConfirmation?: boolean;
  adultPrice: number;
  groupPrice: number;
  currency: string;
  rating: number | null;
  ratingCount: number;
  matchScore: number | null;
  matchedDestinations: string[];
  missingDestinations: string[];
  departureDate: string | null;
  departureDates: string[];
  scheduleLabel: string | null;
  relaxed: boolean;
  relaxationReasons: string[];
  topCriteria: string[];
}

export interface RecommendationResponse {
  results: RecommendationResult[];
  strictCount: number;
  totalCount: number;
  strictMatches?: Pick<RecommendationResult, 'id' | 'name'>[];
}

export interface RecommendationOptions {
  today?: string;
  minLeadDays?: number;
  minimumResults?: number;
  limit?: number;
  includeStrictMatches?: boolean;
}

const DAY = 86_400_000;
const CRITERIA = [
  'Destination',
  'Price',
  'Duration',
  'Departure date',
  'Rating',
] as const;
const AHP_UPPER: Record<Profile, number[][]> = {
  balanced: [[1, 3, 3, 3], [3, 3, 3], [1, 1], [1]],
  economy: [[1 / 3, 1, 2, 2], [5, 5, 5], [1, 1], [1]],
  quality: [[1, 3, 3, 1 / 2], [2, 2, 1 / 3], [1, 1 / 5], [1 / 5]],
};

function weightsFor(profile: Profile): number[] {
  const matrix = Array.from({ length: 5 }, () => Array<number>(5).fill(1));
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 5; j++) {
      matrix[i][j] = AHP_UPPER[profile][i][j - i - 1];
      matrix[j][i] = 1 / matrix[i][j];
    }
  }
  const means = matrix.map((row) =>
    Math.pow(
      row.reduce((p, n) => p * n, 1),
      1 / 5,
    ),
  );
  const total = means.reduce((a, b) => a + b, 0);
  return means.map((value) => value / total);
}

function dateNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY);
}

function dateString(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

function todayInVietnam(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (key: string) => parts.find((part) => part.type === key)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function normalizeOrigin(value: string): string {
  return value.trim().toLocaleLowerCase('vi-VN');
}

function servesOrigin(departure: Departure, origin: string): boolean {
  return (
    !departure.origin ||
    departure.origin
      .split(',')
      .some((location) => normalizeOrigin(location) === normalizeOrigin(origin))
  );
}

function ancestry(
  id: string,
  destinations: Map<string, Destination>,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  let current: string | null = id;
  while (current && !seen.has(current)) {
    seen.add(current);
    result.push(current);
    current = destinations.get(current)?.parentId ?? null;
  }
  return result;
}

function selectedDestinations(
  ids: string[],
  destinations: Map<string, Destination>,
): string[] {
  const unique = [...new Set(ids)];
  return unique.filter(
    (id) =>
      !unique.some(
        (other) =>
          other !== id && ancestry(other, destinations).slice(1).includes(id),
      ),
  );
}

function regionFor(id: string, destinations: Map<string, Destination>): string {
  return (
    ancestry(id, destinations)
      .slice(1)
      .find((ancestor) => {
        const level = destinations.get(ancestor)?.level;
        return level === 'province' || level === 'region';
      }) ?? id
  );
}

function windowFor(
  travel: Travel,
  flexibility: number,
  earliest: number,
): [number, number] {
  if (travel.type === 'date') {
    const desired = dateNumber(travel.date);
    return [Math.max(earliest, desired - flexibility), desired + flexibility];
  }
  const start = dateNumber(`${travel.month}-01`);
  const year = Number(travel.month.slice(0, 4));
  const month = Number(travel.month.slice(5, 7));
  const end = Math.floor(Date.UTC(year, month, 1) / DAY) - 1;
  return [Math.max(earliest, start), end];
}

function departuresInWindow(
  tour: Tour,
  origin: string,
  start: number,
  end: number,
): number[] {
  const dates = new Set<number>();
  for (const departure of tour.departures) {
    if (!servesOrigin(departure, origin)) continue;
    if (departure.type === 'fixed' && departure.date) {
      const day = dateNumber(departure.date);
      if (day >= start && day <= end) dates.add(day);
    } else if (
      departure.type === 'weekday' &&
      departure.validFrom &&
      departure.validTo
    ) {
      const first = Math.max(start, dateNumber(departure.validFrom));
      const last = Math.min(end, dateNumber(departure.validTo));
      for (let day = first; day <= last; day++) {
        if (departure.weekdays?.includes(new Date(day * DAY).getUTCDay()))
          dates.add(day);
      }
    }
  }
  return [...dates].sort((a, b) => a - b);
}

function ratingPrior(
  tours: Tour[],
): { mean: number; medianCount: number } | null {
  const rated = tours.filter(
    (tour) =>
      tour.rating !== null && tour.ratingCount !== null && tour.ratingCount > 0,
  );
  if (!rated.length) return null;
  const mean =
    rated.reduce((sum, tour) => sum + tour.rating!, 0) / rated.length;
  const counts = rated.map((tour) => tour.ratingCount!).sort((a, b) => a - b);
  const mid = Math.floor(counts.length / 2);
  const medianCount =
    counts.length % 2 ? counts[mid] : (counts[mid - 1] + counts[mid]) / 2;
  return { mean, medianCount: Math.max(1, medianCount) };
}

interface Stage {
  flexibility: number;
  budgetMultiplier: number;
  durationExtra: number;
  broadenDestinations: boolean;
}

interface Candidate {
  tour: Tour;
  covered: Set<string>;
  matches: string[];
  dates: number[];
  chosen: number | null;
  relaxed: boolean;
  groupPrice: number;
}

function candidateFor(
  tour: Tour,
  request: RecommendationRequest,
  destinations: Map<string, Destination>,
  wanted: string[],
  stage: Stage,
  earliest: number,
  relaxed: boolean,
): Candidate | null {
  if (
    !tour.active ||
    tour.scope !== request.scope ||
    tour.priceAdult === null ||
    !Number.isFinite(tour.priceAdult) ||
    tour.priceAdult < 0
  )
    return null;
  if (
    !tour.originNames.some(
      (name) => normalizeOrigin(name) === normalizeOrigin(request.origin),
    )
  )
    return null;
  const covered = new Set(
    tour.destinationIds.flatMap((id) => ancestry(id, destinations)),
  );
  const adjusted = [
    ...new Set(
      wanted.map((id) =>
        stage.broadenDestinations ? regionFor(id, destinations) : id,
      ),
    ),
  ];
  const stageMatches = adjusted.filter((id) => covered.has(id));
  if (
    adjusted.length &&
    (request.requireAll
      ? stageMatches.length !== adjusted.length
      : stageMatches.length === 0)
  )
    return null;
  const groupPrice =
    tour.priceAdult * (request.adults + request.children * 0.5);
  if (
    request.budget !== null &&
    groupPrice > request.budget * stage.budgetMultiplier + 1e-8
  )
    return null;
  if (
    request.duration &&
    (tour.durationDays === null ||
      tour.durationDays <
        Math.max(1, request.duration.min - stage.durationExtra) ||
      tour.durationDays > request.duration.max + stage.durationExtra)
  )
    return null;
  let dates: number[] = [];
  let chosen: number | null = null;
  if (request.travel) {
    const [start, end] = windowFor(request.travel, stage.flexibility, earliest);
    dates = departuresInWindow(tour, request.origin, start, end);
    if (!dates.length) return null;
    if (request.travel.type === 'date') {
      const target = dateNumber(request.travel.date);
      chosen = dates.reduce((best, day) =>
        Math.abs(day - target) < Math.abs(best - target) ? day : best,
      );
    } else chosen = dates[0];
  }
  return {
    tour,
    covered,
    matches: wanted.filter((id) => covered.has(id)),
    dates,
    chosen,
    relaxed,
    groupPrice,
  };
}

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const WEEKDAY_LIST = new Intl.ListFormat('en', { type: 'conjunction' });
const DEPARTURE_MONTH = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function scheduleLabel(
  candidate: Candidate,
  request: RecommendationRequest,
  earliest: number,
): string | null {
  if (candidate.chosen !== null) return dateString(candidate.chosen);
  let next: { day: number; departure: Departure } | null = null;
  for (const departure of candidate.tour.departures) {
    if (!servesOrigin(departure, request.origin)) continue;
    if (departure.type === 'fixed' && departure.date) {
      const day = dateNumber(departure.date);
      if (day >= earliest && (!next || day <= next.day))
        next = { day, departure };
    } else if (
      departure.type === 'weekday' &&
      departure.validFrom &&
      departure.validTo
    ) {
      const first = Math.max(earliest, dateNumber(departure.validFrom));
      const last = Math.min(first + 6, dateNumber(departure.validTo));
      for (let day = first; day <= last && (!next || day < next.day); day++) {
        if (departure.weekdays?.includes(new Date(day * DAY).getUTCDay()))
          next = { day, departure };
      }
    }
  }
  if (!next) return null;
  if (next.departure.type === 'fixed')
    return `Next departure ${dateString(next.day)}`;
  const weekdayNames = (next.departure.weekdays ?? []).map(
    (day) => WEEKDAYS[day],
  );
  return `${WEEKDAY_LIST.format(weekdayNames)} in ${DEPARTURE_MONTH.format(new Date(next.day * DAY))}`;
}

function reasonsFor(
  candidate: Candidate,
  request: RecommendationRequest,
  wanted: string[],
): string[] {
  if (!candidate.relaxed) return [];
  const reasons: string[] = [];
  if (request.travel?.type === 'date' && candidate.chosen !== null) {
    const difference = Math.abs(
      candidate.chosen - dateNumber(request.travel.date),
    );
    if (difference > request.travel.flexibility)
      reasons.push(`Departure is ${difference} days from your preferred date`);
  }
  if (request.budget !== null && candidate.groupPrice > request.budget) {
    const excess = (candidate.groupPrice / request.budget - 1) * 100;
    reasons.push(
      `Group price exceeds your budget by ${Number(excess.toFixed(1))}%`,
    );
  }
  if (
    request.duration &&
    candidate.tour.durationDays !== null &&
    (candidate.tour.durationDays < request.duration.min ||
      candidate.tour.durationDays > request.duration.max)
  ) {
    reasons.push(`Duration is outside your selected range`);
  }
  const originallyEligible =
    wanted.length === 0 ||
    (request.requireAll
      ? candidate.matches.length === wanted.length
      : candidate.matches.length > 0);
  if (!originallyEligible)
    reasons.push('Destination was broadened to the surrounding region');
  return reasons;
}

function scoreFor(
  candidate: Candidate,
  request: RecommendationRequest,
  wanted: string[],
  prior: ReturnType<typeof ratingPrior>,
  baseWeights: number[],
): { score: number | null; criteria: string[] } {
  const ratings = Array<number | null>(5).fill(null);
  if (wanted.length) ratings[0] = candidate.matches.length / wanted.length;
  if (request.budget !== null)
    ratings[1] = Math.max(
      0,
      (request.budget - candidate.groupPrice) / request.budget,
    );
  if (request.duration && candidate.tour.durationDays !== null) {
    const midpoint = (request.duration.min + request.duration.max) / 2;
    const sigma = Math.max(
      1,
      (request.duration.max - request.duration.min) / 2,
    );
    const z = (candidate.tour.durationDays - midpoint) / sigma;
    ratings[2] = Math.exp(-(z * z) / 2);
  }
  if (request.travel?.type === 'month') ratings[3] = 1;
  if (request.travel?.type === 'date' && candidate.chosen !== null) {
    const delta = Math.abs(candidate.chosen - dateNumber(request.travel.date));
    const flex = request.travel.flexibility;
    ratings[3] =
      flex === 0
        ? delta === 0
          ? 1
          : TIME_SCORE_FLOOR
        : Math.max(TIME_SCORE_FLOOR, 1 - (TIME_SCORE_DECAY * delta) / flex);
  }
  if (prior) {
    const count =
      candidate.tour.rating !== null && candidate.tour.ratingCount !== null
        ? Math.max(0, candidate.tour.ratingCount)
        : 0;
    const adjusted =
      (count * (candidate.tour.rating ?? 0) + prior.medianCount * prior.mean) /
      (count + prior.medianCount);
    ratings[4] = adjusted / 5;
  }
  const weightSum = baseWeights.reduce(
    (sum, weight, i) => sum + (ratings[i] === null ? 0 : weight),
    0,
  );
  if (!weightSum) return { score: null, criteria: [] };
  let bestDistance = 0;
  let worstDistance = 0;
  const contributions: { name: string; value: number }[] = [];
  ratings.forEach((rating, i) => {
    if (rating === null) return;
    const weight = baseWeights[i] / weightSum;
    const value = weight * rating;
    bestDistance += (value - weight) ** 2;
    worstDistance += value ** 2;
    contributions.push({ name: CRITERIA[i], value });
  });
  const best = Math.sqrt(bestDistance);
  const worst = Math.sqrt(worstDistance);
  return {
    score: worst / (best + worst),
    criteria: contributions
      .sort((a, b) => b.value - a.value)
      .slice(0, 2)
      .map((item) => item.name),
  };
}

export function recommendTours(
  request: RecommendationRequest,
  catalog: Catalog,
  options: RecommendationOptions = {},
): RecommendationResponse {
  const destinationMap = new Map(
    catalog.destinations.map((destination) => [destination.id, destination]),
  );
  const wanted = selectedDestinations(request.destinationIds, destinationMap);
  const earliest =
    dateNumber(options.today ?? todayInVietnam()) +
    (options.minLeadDays ?? MIN_LEAD_DAYS);
  const minimum = options.minimumResults ?? 5;
  const limit = options.limit ?? 10;
  const originalFlexibility =
    request.travel?.type === 'date' ? request.travel.flexibility : 0;
  const stage: Stage = {
    flexibility: originalFlexibility,
    budgetMultiplier: 1,
    durationExtra: 0,
    broadenDestinations: false,
  };
  const found = new Map<string, Candidate>();
  const addStage = (relaxed: boolean) => {
    for (const tour of catalog.tours) {
      if (found.has(tour.id)) continue;
      const candidate = candidateFor(
        tour,
        request,
        destinationMap,
        wanted,
        stage,
        earliest,
        relaxed,
      );
      if (candidate) found.set(tour.id, candidate);
    }
  };
  addStage(false);
  const strictCount = found.size;
  if (found.size < minimum && request.travel?.type === 'date') {
    for (const flexibility of [3, 7, 15, 30]) {
      if (flexibility <= originalFlexibility) continue;
      stage.flexibility = flexibility;
      addStage(true);
      if (found.size >= minimum) break;
    }
  }
  if (found.size < minimum && request.budget !== null) {
    for (const multiplier of [1.1, 1.2]) {
      stage.budgetMultiplier = multiplier;
      addStage(true);
      if (found.size >= minimum) break;
    }
  }
  if (found.size < minimum && request.duration) {
    stage.durationExtra = 1;
    addStage(true);
  }
  if (found.size < minimum && wanted.length) {
    stage.broadenDestinations = true;
    addStage(true);
  }
  const prior =
    catalog.ratingStats === undefined
      ? ratingPrior(catalog.tours.filter((tour) => tour.active))
      : catalog.ratingStats;
  const weights = weightsFor(request.profile);
  const scored = [...found.values()].map((candidate) => ({
    candidate,
    ...scoreFor(candidate, request, wanted, prior, weights),
  }));
  scored.sort((a, b) => {
    const tierA =
      (a.candidate.relaxed ? 2 : 0) +
      (a.candidate.matches.length === wanted.length ? 0 : 1);
    const tierB =
      (b.candidate.relaxed ? 2 : 0) +
      (b.candidate.matches.length === wanted.length ? 0 : 1);
    return (
      tierA - tierB ||
      (b.score ?? 0) - (a.score ?? 0) ||
      (b.candidate.tour.ratingCount ?? 0) -
        (a.candidate.tour.ratingCount ?? 0) ||
      a.candidate.tour.priceAdult! - b.candidate.tour.priceAdult! ||
      a.candidate.tour.id.localeCompare(b.candidate.tour.id, 'en', {
        numeric: true,
      })
    );
  });
  const results = scored
    .slice(0, limit)
    .map(({ candidate, score, criteria }): RecommendationResult => {
      const { tour } = candidate;
      return {
        id: tour.id,
        name: tour.name,
        provider: tour.provider,
        description: tour.description,
        imageUrl: tour.imageUrl,
        sourceUrl: tour.sourceUrl,
        durationDays: tour.durationDays,
        durationNights: tour.durationNights,
        ...(tour.durationNeedsConfirmation
          ? { durationNeedsConfirmation: true }
          : {}),
        adultPrice: tour.priceAdult!,
        groupPrice: candidate.groupPrice,
        currency: tour.currency,
        rating: tour.rating,
        ratingCount: tour.ratingCount ?? 0,
        matchScore: score,
        matchedDestinations: candidate.matches.map(
          (id) => destinationMap.get(id)?.name ?? id,
        ),
        missingDestinations: wanted
          .filter((id) => !candidate.covered.has(id))
          .map((id) => destinationMap.get(id)?.name ?? id),
        departureDate:
          candidate.chosen === null ? null : dateString(candidate.chosen),
        departureDates: candidate.dates.map(dateString),
        scheduleLabel: scheduleLabel(candidate, request, earliest),
        relaxed: candidate.relaxed,
        relaxationReasons: reasonsFor(candidate, request, wanted),
        topCriteria: criteria,
      };
    });
  const response: RecommendationResponse = {
    results,
    strictCount,
    totalCount: found.size,
  };
  if (options.includeStrictMatches) {
    response.strictMatches = scored
      .filter(({ candidate }) => !candidate.relaxed)
      .map(({ candidate }) => ({
        id: candidate.tour.id,
        name: candidate.tour.name,
      }));
  }
  return response;
}
