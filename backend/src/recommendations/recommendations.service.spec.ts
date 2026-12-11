import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { RecommendationsService } from './recommendations.service.js';

function serviceWithCatalog() {
  const query = vi
    .fn()
    .mockResolvedValueOnce([
      {
        tour_id: 1,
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
      },
    ])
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
    .mockResolvedValueOnce([{ tour_id: 1, departure_location: 'Hà Nội' }])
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
