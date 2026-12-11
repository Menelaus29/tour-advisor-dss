import { describe, expect, it } from 'vitest';
import {
  recommendTours,
  type Catalog,
  type RecommendationRequest,
  type Tour,
} from './index.js';

const request: RecommendationRequest = {
  scope: 'domestic',
  origin: 'Hanoi',
  destinationIds: [],
  adults: 1,
  children: 0,
  infants: 0,
  budget: null,
  duration: null,
  travel: null,
  profile: 'balanced',
  requireAll: false,
};

const baseTour: Tour = {
  id: '1',
  name: 'Tour',
  scope: 'domestic',
  active: true,
  provider: 'Provider',
  originNames: ['Hanoi'],
  destinationIds: [],
  priceAdult: 100,
  durationDays: 3,
  durationNights: 2,
  rating: 4,
  ratingCount: 10,
  departures: [],
  imageUrl: null,
  sourceUrl: null,
  description: null,
  currency: 'VND',
};

const destinations = [
  { id: 'country', name: 'Vietnam', parentId: null, level: 'country' },
  { id: 'province', name: 'Quang Nam', parentId: 'country', level: 'province' },
  { id: 'hoi-an', name: 'Hoi An', parentId: 'province', level: 'city' },
  { id: 'my-son', name: 'My Son', parentId: 'province', level: 'attraction' },
  { id: 'danang', name: 'Da Nang', parentId: 'country', level: 'city' },
];

function catalog(tours: Partial<Tour>[]): Catalog {
  return {
    tours: tours.map((tour, i) => ({
      ...baseTour,
      id: String(i + 1),
      ...tour,
    })),
    destinations,
  };
}

const options = { today: '2026-12-12', minimumResults: 1 };

describe('recommendTours', () => {
  it('includes all strict matches for comparisons without expanding the shortlist', () => {
    const result = recommendTours(
      { ...request, budget: 100 },
      catalog([
        { name: 'First match', priceAdult: 60 },
        { name: 'Second match', priceAdult: 80 },
        { name: 'Relaxed option', priceAdult: 110 },
      ]),
      { ...options, limit: 1, minimumResults: 3, includeStrictMatches: true },
    );

    expect(result.results).toHaveLength(1);
    expect(result.totalCount).toBe(3);
    expect(result.strictMatches).toEqual([
      { id: '1', name: 'First match' },
      { id: '2', name: 'Second match' },
    ]);
  });
  it('matches ancestors and removes a redundant selected parent', () => {
    const data = catalog([
      { destinationIds: ['hoi-an'] },
      { destinationIds: ['danang'] },
    ]);
    const result = recommendTours(
      { ...request, destinationIds: ['province', 'hoi-an'] },
      data,
      options,
    );
    expect(result.strictCount).toBe(1);
    expect(result.results[0].matchedDestinations).toEqual(['Hoi An']);
    expect(result.results[0].missingDestinations).toEqual([]);
  });

  it('ranks exact destination coverage before partial coverage', () => {
    const data = catalog([
      { destinationIds: ['hoi-an'], priceAdult: 10 },
      { destinationIds: ['hoi-an', 'danang'], priceAdult: 90 },
    ]);
    const result = recommendTours(
      { ...request, destinationIds: ['hoi-an', 'danang'], budget: 100 },
      data,
      options,
    );
    expect(result.results.map((tour) => tour.id)).toEqual(['2', '1']);
  });

  it('uses group budget and excludes tours without a known base price', () => {
    const data = catalog([
      { priceAdult: 100 },
      { priceAdult: 50 },
      { priceAdult: null },
    ]);
    const result = recommendTours(
      { ...request, adults: 2, children: 1, infants: 2, budget: 125 },
      data,
      options,
    );
    expect(result.results.map((tour) => tour.id)).toEqual(['2']);
    expect(result.results[0].groupPrice).toBe(125);
  });

  it('expands weekday schedules, chooses nearest departure and keeps earlier date on ties', () => {
    const data = catalog([
      {
        departures: [
          {
            type: 'weekday',
            date: null,
            weekdays: [0, 6],
            validFrom: '2026-12-01',
            validTo: '2026-12-31',
            origin: 'Hanoi',
          },
          {
            type: 'fixed',
            date: '2026-12-16',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: 'Other',
          },
        ],
      },
    ]);
    const result = recommendTours(
      {
        ...request,
        travel: { type: 'date', date: '2026-12-16', flexibility: 3 },
      },
      data,
      options,
    );
    expect(result.results[0].departureDates).toEqual([
      '2026-12-13',
      '2026-12-19',
    ]);
    expect(result.results[0].departureDate).toBe('2026-12-13');
  });

  it('cuts the date window at today and takes the earliest departure in a month', () => {
    const data = catalog([
      {
        departures: [
          {
            type: 'fixed',
            date: '2026-12-10',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: null,
          },
          {
            type: 'fixed',
            date: '2026-12-13',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: null,
          },
          {
            type: 'fixed',
            date: '2026-12-15',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: null,
          },
        ],
      },
    ]);
    const result = recommendTours(
      { ...request, travel: { type: 'month', month: '2026-12' } },
      data,
      options,
    );
    expect(result.results[0].departureDates).toEqual([
      '2026-12-13',
      '2026-12-15',
    ]);
    expect(result.results[0].departureDate).toBe('2026-12-13');
  });

  it('accepts a departure that lists the chosen origin among multiple cities', () => {
    const data = catalog([
      {
        departures: [
          {
            type: 'fixed',
            date: '2026-12-20',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: 'Ho Chi Minh City, Hanoi',
          },
        ],
      },
    ]);
    const result = recommendTours(
      {
        ...request,
        travel: { type: 'date', date: '2026-12-20', flexibility: 0 },
      },
      data,
      options,
    );
    expect(result.strictCount).toBe(1);
    expect(result.results[0].departureDate).toBe('2026-12-20');
  });

  it('describes a future weekday schedule without scoring a date preference', () => {
    const data = catalog([
      {
        departures: [
          {
            type: 'weekday',
            date: null,
            weekdays: [6, 0],
            validFrom: '2027-01-01',
            validTo: '2027-01-31',
            origin: null,
          },
        ],
      },
    ]);
    const result = recommendTours(request, data, options);
    expect(result.results[0].departureDate).toBeNull();
    expect(result.results[0].scheduleLabel).toBe(
      'Saturday and Sunday in January 2027',
    );
  });

  it('adds relaxed matches after strict matches and reports only violations', () => {
    const data = catalog([
      {
        priceAdult: 90,
        departures: [
          {
            type: 'fixed',
            date: '2026-12-20',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: null,
          },
        ],
      },
      {
        priceAdult: 105,
        departures: [
          {
            type: 'fixed',
            date: '2026-12-24',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: null,
          },
        ],
      },
    ]);
    const result = recommendTours(
      {
        ...request,
        budget: 100,
        travel: { type: 'date', date: '2026-12-20', flexibility: 0 },
      },
      data,
      { ...options, minimumResults: 2 },
    );
    expect(result.strictCount).toBe(1);
    expect(result.results.map((tour) => tour.id)).toEqual(['1', '2']);
    expect(result.results[1].relaxationReasons).toEqual([
      'Departure is 4 days from your preferred date',
      'Group price exceeds your budget by 5%',
    ]);
  });

  it('scores a relaxed departure against the original date flexibility', () => {
    const data = catalog([
      {
        rating: null,
        ratingCount: null,
        departures: [
          {
            type: 'fixed',
            date: '2026-12-23',
            weekdays: null,
            validFrom: null,
            validTo: null,
            origin: null,
          },
        ],
      },
    ]);
    const result = recommendTours(
      {
        ...request,
        travel: { type: 'date', date: '2026-12-20', flexibility: 0 },
      },
      data,
      options,
    );
    expect(result.strictCount).toBe(0);
    expect(result.results[0].matchScore).toBeCloseTo(0.1, 10);
    expect(result.results[0].relaxationReasons).toEqual([
      'Departure is 3 days from your preferred date',
    ]);
  });

  it('uses normalized AHP weights with fixed ideal TOPSIS anchors', () => {
    const data = catalog([{ priceAdult: 50, rating: 4, ratingCount: 10 }]);
    data.ratingStats = { mean: 4, medianCount: 10 };
    const result = recommendTours({ ...request, budget: 100 }, data, options);
    const worst = Math.hypot(0.75 * 0.5, 0.25 * 0.8);
    const best = Math.hypot(0.75 * 0.5, 0.25 * 0.2);
    expect(result.results[0].matchScore).toBeCloseTo(
      worst / (best + worst),
      10,
    );
    expect(result.results[0].topCriteria).toEqual(['Price', 'Rating']);
  });

  it('broadens a destination without claiming it matched the original location', () => {
    const data = catalog([{ destinationIds: ['my-son'] }]);
    const result = recommendTours(
      { ...request, destinationIds: ['hoi-an'] },
      data,
      options,
    );
    expect(result.strictCount).toBe(0);
    expect(result.results[0].relaxed).toBe(true);
    expect(result.results[0].matchedDestinations).toEqual([]);
    expect(result.results[0].missingDestinations).toEqual(['Hoi An']);
    expect(result.results[0].relaxationReasons).toContain(
      'Destination was broadened to the surrounding region',
    );
  });

  it('produces no score when no criteria are available and breaks ties by review count, price, then id', () => {
    const data = catalog([
      { priceAdult: 100, rating: null, ratingCount: null },
      { priceAdult: 50, rating: null, ratingCount: null },
    ]);
    const result = recommendTours(request, data, options);
    expect(result.results.map((tour) => tour.id)).toEqual(['2', '1']);
    expect(result.results[0].matchScore).toBeNull();
  });

  it('does not let a single five-star review outrank a well-reviewed tour', () => {
    const data = catalog([
      { rating: 5, ratingCount: 1 },
      { rating: 4.8, ratingCount: 200 },
      { rating: 4, ratingCount: 100 },
    ]);
    const result = recommendTours(request, data, options);
    expect(result.results[0].id).toBe('2');
  });

  it('uses global rating statistics even if the candidate set is filtered', () => {
    const data = catalog([{ rating: 5, ratingCount: 1 }]);
    data.ratingStats = { mean: 4, medianCount: 10 };
    const result = recommendTours(request, data, options);
    expect(result.results[0].matchScore).toBeCloseTo((5 + 10 * 4) / 11 / 5, 8);
  });

  it('retains strict results when the fallback minimum is already met', () => {
    const data = catalog([{ priceAdult: 90 }, { priceAdult: 101 }]);
    const result = recommendTours({ ...request, budget: 100 }, data, options);
    expect(result.strictCount).toBe(1);
    expect(result.results).toHaveLength(1);
    expect(result.results[0].relaxed).toBe(false);
  });
});
