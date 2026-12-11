import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';

const PROJECT_REF = 'ipfswkmmxoiakzvcpayr';

function liveConnectionString() {
  const configured = process.env.TOUR_ADVISOR_LIVE_DATABASE_URL;
  assert.ok(configured, 'Set TOUR_ADVISOR_LIVE_DATABASE_URL in backend/.env.');

  let url;
  try {
    url = new URL(configured);
  } catch {
    throw new Error('The Supabase connection string must be a PostgreSQL URI.');
  }
  const direct = url.hostname === `db.${PROJECT_REF}.supabase.co`;
  const pooled =
    url.hostname.endsWith('.pooler.supabase.com') &&
    url.username.endsWith(`.${PROJECT_REF}`);
  assert.ok(
    ['postgres:', 'postgresql:'].includes(url.protocol) && (direct || pooled),
    'The database URL must identify the Tour Advisor Supabase project.',
  );
  url.searchParams.set('sslmode', 'verify-full');
  return url.href;
}

test(
  'queries the live catalog through the NestJS API',
  { timeout: 45_000 },
  async () => {
    process.env.DATABASE_URL = liveConnectionString();
    const { AppModule } = await import('../dist/app.module.js');
    const app = await NestFactory.create(AppModule, {
      logger: false,
      abortOnError: false,
    });

    try {
      await app.listen(0, '127.0.0.1');
      const baseUrl = await app.getUrl();

      async function fetchJson(path, options) {
        const response = await fetch(baseUrl + path, {
          ...options,
          signal: AbortSignal.timeout(15_000),
        });
        assert.equal(
          response.status,
          200,
          `${path} returned HTTP ${response.status}`,
        );
        return response.json();
      }

      const catalog = await fetchJson('/api/catalog');
      assert.ok(
        catalog.destinations.length > 0,
        'The live catalog must have destinations.',
      );
      const origin =
        catalog.origins.find(({ id }) => id === 'Hồ Chí Minh') ??
        catalog.origins.find(({ scopes }) => scopes.includes('domestic'));
      assert.ok(
        origin,
        'The live catalog must have a domestic departure point.',
      );

      const recommendations = await fetchJson('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'domestic',
          origin: origin.id,
          adults: 2,
          children: 1,
          infants: 1,
        }),
      });
      assert.ok(
        recommendations.results.length > 0 &&
          recommendations.results.length <= 10,
      );
      assert.ok(
        recommendations.results.every(
          (tour) => tour.groupPrice === tour.adultPrice * 2.5,
        ),
      );

      const tourId = recommendations.results[0].id;
      const details = await fetchJson(
        `/api/tours/${encodeURIComponent(tourId)}`,
      );
      assert.ok(Array.isArray(details.itinerary));
      console.log(
        `Live Supabase returned ${catalog.origins.length} origins, ${catalog.destinations.length} destinations, and ${recommendations.strictCount} strict matches.`,
      );
    } finally {
      await app.close();
    }
  },
);
