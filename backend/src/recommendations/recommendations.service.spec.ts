import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { RecommendationsService } from './recommendations.service.js';

function serviceWithCatalog(
  tour: {
    name?: string;
    source_url?: string;
    duration_days?: number;
    duration_nights?: number;
  } = {},
  tourCount = 1,
) {
  const tourIds = Array.from({ length: tourCount }, (_, index) => index + 1);
  const query = vi
    .fn()
    .mockResolvedValueOnce(
      tourIds.map((id) => ({
        tour_id: id,
        name: 'Coastal tour',
        tour_scope: 'domestic',
        is_active: true,
        provider: 'Example Travel',
        price_adult: 1000000,
        duration_days: 3,
        duration_nights: 2,
        description: null,
        image_url: null,
        source_url: null,
        rating_average: 4,
        rating_count: 20,
        rating_scale: 5,
        ...tour,
      })),
    )
    .mockResolvedValueOnce([
      {
        destination_id: 10,
        name: 'Province',
        parent_id: null,
        level: 'province',
      },
      { destination_id: 11, name: 'City', parent_id: 10, level: 'city' },
    ])
    .mockResolvedValueOnce([{ tour_id: 1, destination_id: 11 }])
    .mockResolvedValueOnce(
      tourIds.map((id) => ({ tour_id: id, departure_location: 'Hà Nội' })),
    )
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      { ancestor_id: 10, descendant_id: 11 },
      { ancestor_id: 11, descendant_id: 11 },
    ])
    .mockResolvedValueOnce([
      { rating_average: 4, rating_count: 20, rating_scale: 5 },
    ]);
  const prisma = {
    $queryRaw: query,
    $transaction: (work: (tx: unknown) => unknown) =>
      work({ $queryRaw: query }),
  };
  return {
    service: new RecommendationsService(prisma as unknown as PrismaService),
    query,
  };
}

describe('RecommendationsService', () => {
  it('exposes linked destinations and their ancestors for the correct scope', async () => {
    const { service } = serviceWithCatalog();
    const catalog = await service.getCatalog();
    expect(catalog.origins).toEqual([
      { id: 'Hà Nội', name: 'Hà Nội', scopes: ['domestic'] },
    ]);
    expect(catalog.destinations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: '10', scopes: ['domestic'] }),
        expect.objectContaining({
          id: '11',
          parentId: '10',
          scopes: ['domestic'],
        }),
      ]),
    );
  });

  it('maps a request into the engine using group prices and hierarchical matching', async () => {
    const { service } = serviceWithCatalog();
    const response = await service.recommend({
      scope: 'domestic',
      origin: 'Hà Nội',
      destinationIds: ['10'],
      adults: 2,
      children: 1,
      budget: 3000000,
    });
    expect(response.strictCount).toBe(1);
    expect(response.results[0]).toMatchObject({
      id: '1',
      groupPrice: 2500000,
      matchedDestinations: ['Province'],
      relaxed: false,
    });
  });

  it('returns every ranked match on request and keeps the default shortlist', async () => {
    const request = { scope: 'domestic', origin: 'Hà Nội' };
    const shortlist = await serviceWithCatalog({}, 17).service.recommend(request);
    const full = await serviceWithCatalog({}, 17).service.recommend(
      request,
      true,
      true,
    );

    expect(shortlist.totalCount).toBe(17);
    expect(shortlist.results).toHaveLength(10);
    expect(full.results.map(({ id }) => id)).toEqual(
      Array.from({ length: 17 }, (_, index) => String(index + 1)),
    );
    expect(full.results.slice(0, 10)).toEqual(shortlist.results);
    expect(full.strictMatches).toHaveLength(17);
  });

  it('uses the verified length of a misclassified day tour for duration searches', async () => {
    const { service } = serviceWithCatalog({
      name: 'Tour Du Lịch 1 Ngày: TP. Hồ Chí Minh - Vũng Tàu',
      source_url:
        'https://www.vietourist.com.vn/vn/tour/du-lich-vung-tau/tour-vt-964.html',
      duration_days: 3,
      duration_nights: 2,
    });
    const response = await service.recommend({
      scope: 'domestic',
      origin: 'Hà Nội',
      minDays: 1,
      maxDays: 1,
    });
    expect(response.strictCount).toBe(1);
    expect(response.results[0]).toMatchObject({
      durationDays: 1,
      durationNights: 0,
    });
  });

  it('flags unverified duration conflicts and excludes them from duration searches', async () => {
    const listing = { name: 'Tour bờ biển 1 ngày' };
    const request = { scope: 'domestic', origin: 'Hà Nội' };
    const broad = await serviceWithCatalog(listing).service.recommend(request);
    expect(broad.results[0]).toMatchObject({
      durationDays: null,
      durationNights: null,
      durationNeedsConfirmation: true,
    });
    const filtered = await serviceWithCatalog(listing).service.recommend({
      ...request,
      minDays: 2,
      maxDays: 4,
    });
    expect(filtered.results).toHaveLength(0);
  });

  it('rejects malformed travel dates and group sizes before querying the database', async () => {
    const { service, query } = serviceWithCatalog();
    await expect(
      service.recommend({
        scope: 'domestic',
        origin: 'Hà Nội',
        travelDate: '2027-02-30',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.recommend({ scope: 'domestic', origin: 'Hà Nội', adults: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });
});
