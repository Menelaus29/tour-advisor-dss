import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  recommendTours,
  type Catalog,
  type RecommendationRequest,
} from './engine/index.js';
import { catalogDuration } from './catalog-duration.js';

type DatabaseNumber = number | bigint | { toString(): string };
type TourRow = {
  tour_id: DatabaseNumber;
  name: string;
  tour_scope: string;
  is_active: boolean;
  provider: string;
  price_adult: DatabaseNumber | null;
  duration_days: number | null;
  duration_nights: number | null;
  description: string | null;
  image_url: string | null;
  source_url: string | null;
  rating_average: DatabaseNumber | null;
  rating_count: number | null;
  rating_scale: DatabaseNumber | null;
};
type DestinationRow = {
  destination_id: DatabaseNumber;
  name: string;
  parent_id: DatabaseNumber | null;
  level: string | null;
};
type LinkRow = { tour_id: DatabaseNumber; destination_id: DatabaseNumber };
type OriginRow = { tour_id: DatabaseNumber; departure_location: string };
type ClosureRow = {
  ancestor_id: DatabaseNumber;
  descendant_id: DatabaseNumber;
};
type RatingRow = {
  rating_average: DatabaseNumber | null;
  rating_count: number | null;
  rating_scale: DatabaseNumber | null;
};
type DepartureRow = {
  tour_id: DatabaseNumber;
  schedule_type: string;
  departure_date: Date | string | null;
  recurrence_weekdays: number[] | null;
  valid_from: Date | string | null;
  valid_to: Date | string | null;
  departure_location: string | null;
};
type ItineraryRow = {
  day_no: number;
  title: string | null;
  content: string | null;
};

const asId = (value: DatabaseNumber) => String(value);
const asNumber = (value: DatabaseNumber | null) =>
  value === null ? null : Number(value);
const asDate = (value: Date | string | null) =>
  value === null
    ? null
    : value instanceof Date
      ? value.toISOString().slice(0, 10)
      : value.slice(0, 10);

function groupByTour<T extends { tour_id: DatabaseNumber }>(
  rows: T[],
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = asId(row.tour_id);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return groups;
}

function numberField(
  value: unknown,
  name: string,
  fallback: number,
  minimum: number,
): number {
  const result = value === undefined ? fallback : value;
  if (
    typeof result !== 'number' ||
    !Number.isSafeInteger(result) ||
    result < minimum
  ) {
    throw new BadRequestException(
      `${name} must be an integer of at least ${minimum}.`,
    );
  }
  return result;
}

function currentDateInVietnam(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseRequest(body: unknown): RecommendationRequest {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Enter your travel preferences.');
  }
  const input = body as Record<string, unknown>;
  if (input.scope !== 'domestic' && input.scope !== 'international') {
    throw new BadRequestException('Choose domestic or international travel.');
  }
  if (typeof input.origin !== 'string' || !input.origin.trim()) {
    throw new BadRequestException('Choose a departure point.');
  }
  const destinations = input.destinationIds ?? [];
  if (
    !Array.isArray(destinations) ||
    destinations.some(
      (value) => typeof value !== 'string' || !/^\d+$/.test(value),
    )
  ) {
    throw new BadRequestException('Choose valid destinations.');
  }
  const budget =
    input.budget === undefined || input.budget === null ? null : input.budget;
  if (
    budget !== null &&
    (typeof budget !== 'number' || !Number.isFinite(budget) || budget <= 0)
  ) {
    throw new BadRequestException('Budget must be greater than zero.');
  }
  let duration: RecommendationRequest['duration'] = null;
  if (input.minDays !== undefined || input.maxDays !== undefined) {
    const min = numberField(input.minDays, 'Minimum duration', 1, 1);
    const max = numberField(input.maxDays, 'Maximum duration', 15, 1);
    if (min > max || max > 15)
      throw new BadRequestException(
        'Choose a valid duration between 1 and 15 days.',
      );
    if (min !== 1 || max !== 15) duration = { min, max };
  }
  const flexibility = input.flexDays ?? 7;
  if (typeof flexibility !== 'number' || ![0, 3, 7, 15].includes(flexibility)) {
    throw new BadRequestException('Choose a valid date flexibility.');
  }
  let travel: RecommendationRequest['travel'] = null;
  if (
    input.travelDate !== undefined &&
    input.travelDate !== null &&
    input.travelDate !== ''
  ) {
    if (
      typeof input.travelDate !== 'string' ||
      !/^\d{4}-\d{2}(-\d{2})?$/.test(input.travelDate)
    ) {
      throw new BadRequestException('Choose a valid travel date or month.');
    }
    const fullDate =
      input.travelDate.length === 7
        ? `${input.travelDate}-01`
        : input.travelDate;
    const parsed = new Date(`${fullDate}T00:00:00Z`);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== fullDate
    ) {
      throw new BadRequestException('Choose a valid travel date or month.');
    }
    const today = currentDateInVietnam();
    if (input.travelDate < today.slice(0, input.travelDate.length)) {
      throw new BadRequestException('Choose a date or month in the future.');
    }
    travel =
      input.travelDate.length === 7
        ? { type: 'month', month: input.travelDate }
        : { type: 'date', date: input.travelDate, flexibility };
  }
  const profile = input.profile ?? 'balanced';
  if (
    profile !== 'balanced' &&
    profile !== 'economy' &&
    profile !== 'quality'
  ) {
    throw new BadRequestException('Choose a valid priority profile.');
  }
  if (input.requireAll !== undefined && typeof input.requireAll !== 'boolean') {
    throw new BadRequestException(
      'The all-destinations setting must be true or false.',
    );
  }
  return {
    scope: input.scope,
    origin: input.origin.trim(),
    destinationIds: [...new Set(destinations)],
    adults: numberField(input.adults, 'Adults', 1, 1),
    children: numberField(input.children, 'Children', 0, 0),
    infants: numberField(input.infants, 'Infants', 0, 0),
    budget,
    duration,
    travel,
    profile,
    requireAll: input.requireAll === true,
  };
}

@Injectable()
export class RecommendationsService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadCatalog(request?: RecommendationRequest): Promise<Catalog> {
    const candidates = request
      ? Prisma.sql`
      AND t.tour_scope = ${request.scope}
      AND t.price_adult IS NOT NULL
      AND EXISTS (SELECT 1 FROM tour_departure_points o
                  WHERE o.tour_id = t.tour_id AND lower(trim(o.departure_location)) = lower(trim(${request.origin})))
      ${
        request.budget === null
          ? Prisma.empty
          : Prisma.sql`
        AND t.price_adult * ${request.adults + request.children * 0.5} <= ${request.budget * 1.2}`
      }
      ${
        request.destinationIds.length === 0
          ? Prisma.empty
          : Prisma.sql`
        AND EXISTS (
          SELECT 1 FROM tour_destination_links l
          JOIN destination_closure hit ON hit.descendant_id = l.destination_id
          JOIN destination_closure requested ON requested.ancestor_id = hit.ancestor_id
          JOIN tour_destinations ancestor ON ancestor.destination_id = requested.ancestor_id
          WHERE l.tour_id = t.tour_id
            AND requested.descendant_id::text IN (${Prisma.join(request.destinationIds)})
            AND (requested.depth = 0 OR ancestor.level IN ('province', 'region'))
        )`
      }`
      : Prisma.empty;
    const [tours, destinations, links, origins, departures, closure, ratings] =
      await this.prisma.$transaction(
        async (tx) =>
          Promise.all([
            tx.$queryRaw<TourRow[]>`
        SELECT t.tour_id, t.name, t.tour_scope, t.is_active, p.name AS provider,
               t.price_adult, t.duration_days, t.duration_nights, t.description,
               t.image_url, t.source_url, rating.rating_average, rating.rating_count, rating.rating_scale
        FROM tours t
        JOIN providers p ON p.provider_id = t.provider_id
        LEFT JOIN LATERAL (
          SELECT r.rating_average, r.rating_count, r.rating_scale
          FROM tour_rating_snapshots r WHERE r.tour_id = t.tour_id
          ORDER BY r.observed_at DESC NULLS LAST, r.rating_snapshot_id DESC LIMIT 1
        ) rating ON TRUE
        WHERE t.is_active = TRUE ${candidates}`,
            tx.$queryRaw<
              DestinationRow[]
            >`SELECT destination_id, name, parent_id, level FROM tour_destinations`,
            tx.$queryRaw<
              LinkRow[]
            >`SELECT tour_id, destination_id FROM tour_destination_links ORDER BY position`,
            tx.$queryRaw<
              OriginRow[]
            >`SELECT tour_id, departure_location FROM tour_departure_points`,
            tx.$queryRaw<DepartureRow[]>`
        SELECT tour_id, schedule_type, departure_date, recurrence_weekdays, valid_from, valid_to, departure_location
        FROM tour_departures WHERE is_active = TRUE AND schedule_type IN ('fixed', 'weekday')`,
            tx.$queryRaw<
              ClosureRow[]
            >`SELECT ancestor_id, descendant_id FROM destination_closure`,
            tx.$queryRaw<RatingRow[]>`
        SELECT rating.rating_average, rating.rating_count, rating.rating_scale
        FROM tours t JOIN LATERAL (
          SELECT r.rating_average, r.rating_count, r.rating_scale
          FROM tour_rating_snapshots r WHERE r.tour_id = t.tour_id
          ORDER BY r.observed_at DESC NULLS LAST, r.rating_snapshot_id DESC LIMIT 1
        ) rating ON TRUE WHERE t.is_active = TRUE`,
          ]),
        { isolationLevel: 'RepeatableRead' },
      );
    const tourLinks = groupByTour(links);
    const tourOrigins = groupByTour(origins);
    const tourDepartures = groupByTour(departures);
    const validRatings = ratings.filter(
      (rating) =>
        rating.rating_average !== null &&
        rating.rating_count !== null &&
        rating.rating_count > 0,
    );
    const counts = validRatings
      .map((rating) => rating.rating_count!)
      .sort((a, b) => a - b);
    const mid = Math.floor(counts.length / 2);
    const ratingStats = validRatings.length
      ? {
          mean:
            validRatings.reduce((sum, rating) => {
              const value = asNumber(rating.rating_average)!;
              const scale = asNumber(rating.rating_scale);
              return sum + (scale && scale > 0 ? (value * 5) / scale : value);
            }, 0) / validRatings.length,
          medianCount: Math.max(
            1,
            counts.length % 2
              ? counts[mid]
              : (counts[mid - 1] + counts[mid]) / 2,
          ),
        }
      : null;
    const catalog = {
      ratingStats,
      destinations: destinations.map((row) => ({
        id: asId(row.destination_id),
        name: row.name,
        parentId: row.parent_id === null ? null : asId(row.parent_id),
        level: row.level,
      })),
      tours: tours.map((row) => {
        const id = asId(row.tour_id);
        const rating = asNumber(row.rating_average);
        const scale = asNumber(row.rating_scale);
        return {
          id,
          name: row.name,
          scope: row.tour_scope,
          active: row.is_active,
          provider: row.provider,
          originNames: (tourOrigins.get(id) ?? []).map(
            (origin) => origin.departure_location,
          ),
          destinationIds: (tourLinks.get(id) ?? []).map((link) =>
            asId(link.destination_id),
          ),
          priceAdult: asNumber(row.price_adult),
          ...catalogDuration(
            row.name,
            row.source_url,
            row.duration_days,
            row.duration_nights,
          ),
          rating:
            rating === null
              ? null
              : scale && scale > 0
                ? (rating * 5) / scale
                : rating,
          ratingCount: row.rating_count,
          currency: 'VND',
          description: row.description,
          imageUrl: row.image_url,
          sourceUrl: row.source_url,
          departures: (tourDepartures.get(id) ?? []).map((departure) => ({
            type: departure.schedule_type as 'fixed' | 'weekday',
            date: asDate(departure.departure_date),
            weekdays:
              departure.recurrence_weekdays?.map((day) => day % 7) ?? null,
            validFrom: asDate(departure.valid_from),
            validTo: asDate(departure.valid_to),
            origin: departure.departure_location,
          })),
        };
      }),
    };
    return Object.assign(catalog, { closure });
  }

  async getCatalog() {
    const catalog = await this.loadCatalog();
    const closure = (catalog as Catalog & { closure: ClosureRow[] }).closure;
    const ancestors = new Map<string, string[]>();
    for (const row of closure) {
      const descendant = asId(row.descendant_id);
      const group = ancestors.get(descendant) ?? [];
      group.push(asId(row.ancestor_id));
      ancestors.set(descendant, group);
    }
    const destinationScopes = new Map<string, Set<string>>();
    const originScopes = new Map<string, Set<string>>();
    for (const tour of catalog.tours) {
      if (tour.scope !== 'domestic' && tour.scope !== 'international') continue;
      for (const origin of tour.originNames) {
        if (!origin) continue;
        const scopes = originScopes.get(origin) ?? new Set<string>();
        scopes.add(tour.scope);
        originScopes.set(origin, scopes);
      }
      for (const id of tour.destinationIds) {
        for (const ancestor of ancestors.get(id) ?? [id]) {
          const scopes = destinationScopes.get(ancestor) ?? new Set<string>();
          scopes.add(tour.scope);
          destinationScopes.set(ancestor, scopes);
        }
      }
    }
    return {
      destinations: catalog.destinations
        .filter((destination) => destinationScopes.has(destination.id))
        .map((destination) => ({
          ...destination,
          scopes: [...destinationScopes.get(destination.id)!],
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en')),
      origins: [...originScopes]
        .map(([name, scopes]) => ({ id: name, name, scopes: [...scopes] }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en')),
    };
  }

  async recommend(
    body: unknown,
    includeStrictMatches = false,
    includeAllResults = false,
  ) {
    const request = parseRequest(body);
    const catalog = await this.loadCatalog(request);
    if (
      request.destinationIds.some(
        (id) =>
          !catalog.destinations.some((destination) => destination.id === id),
      )
    ) {
      throw new BadRequestException('Choose valid destinations.');
    }
    return recommendTours(request, catalog, {
      today: currentDateInVietnam(),
      includeStrictMatches,
      limit: includeAllResults ? catalog.tours.length : undefined,
    });
  }

  async getTour(id: string) {
    if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)))
      throw new BadRequestException('Invalid tour ID.');
    const tours = await this.prisma.$queryRaw<{ tour_id: number }[]>`
      SELECT tour_id FROM tours WHERE tour_id = ${Number(id)} AND is_active = TRUE`;
    if (!tours.length) throw new NotFoundException('Tour not found.');
    const itinerary = await this.prisma.$queryRaw<ItineraryRow[]>`
      SELECT day_no, title, content FROM tour_itineraries
      WHERE tour_id = ${Number(id)} ORDER BY day_no, itinerary_id`;
    return {
      itinerary: itinerary.map((item) => ({
        day: item.day_no,
        title: item.title,
        content: item.content,
      })),
    };
  }
}
