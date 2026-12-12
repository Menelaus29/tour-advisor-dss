# Tour Advisor DSS

Tour Advisor ranks packaged tours for a travel party. Choose a scope and departure point, then add destinations, budget, duration, travel dates, or a priority profile. The recommendations explain which preferences each tour meets and which conditions were relaxed.

## Run locally

Use the Node.js version in `.nvmrc`. The app runs Next.js on port 3000 and NestJS on port 3001. Next.js forwards `/api` requests to NestJS using the server-side `BACKEND_URL` setting.

Copy `backend/.env.example` to `backend/.env`, then choose a PostgreSQL source.

- For the shared catalog, set `DATABASE_URL` in the Git-ignored `backend/.env` to the Session pooler URL from the Supabase dashboard for project `ipfswkmmxoiakzvcpayr`. Use the `postgres` database and a role that can read the catalog tables. Add `sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt` as query parameters. Run the backend from `backend/` so the driver can find the bundled public Supabase CA. The shared database already has the tables and data. [Supabase project](https://supabase.com/dashboard/project/ipfswkmmxoiakzvcpayr) · [Supabase TLS setup](https://supabase.com/docs/guides/database/psql#connecting-with-ssl)
- For local development, run `docker compose up -d` in the repo root and keep the default local URL. Run `npx prisma migrate deploy` from `backend/` after installing its dependencies. The migrations create an empty catalog. Load a normalized catalog export to try searches locally.

Start the backend in one terminal.

```sh
cd backend
npm ci
npx prisma generate
npm run start:dev
```

Copy `frontend/.env.example` to `frontend/.env.local`, then start the frontend in another terminal.

```sh
cd frontend
npm ci
npm run dev
```

Open the [Tour Advisor landing page](http://localhost:3000) or go straight to the [tour finder](http://localhost:3000/find). Language and theme preferences are saved in the browser. The backend at [port 3001](http://localhost:3001) exposes these routes.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/` | Backend health message |
| `GET` | `/api/catalog` | Searchable departure points and hierarchical destinations by scope |
| `POST` | `/api/recommendations` | Rank up to ten tours and explain individual matches |
| `GET` | `/api/tours/:id` | Day-by-day itinerary for an active tour |

## Recommendation model

The model implements Chapter III of the Group 03 report. PostgreSQL finds active candidates within the possible scope, origin, destination, and budget limits. The engine enforces the original request, expands fixed and recurring weekday departures, and relaxes date, budget, duration, and destination constraints in that order if fewer than five tours qualify. Group prices use the tour-level adult price and the report's age multipliers. For date searches, a departure with explicit origins must serve the selected origin.

Before filtering by duration, the app corrects two catalog entries whose provider listings describe a one-day trip. Other explicit conflicts between the title and the catalog duration are marked for confirmation and excluded from searches with a trip-length filter. This check runs as the app reads the catalog. [INTOUR listing](https://intour.com.vn/tour-du-lich-long-hai/tour-du-lich-long-hai-1-ngay.html) · [Vietourist listing](https://www.vietourist.com.vn/vn/tour/du-lich-vung-tau/tour-vt-964.html)

The Balanced, Economy, and Quality AHP profiles weight destination, price, duration, date, and rating. Ratings use Bayesian adjustment from the latest catalog reviews. Fixed-anchor TOPSIS ranks the eligible tours within each destination and relaxation tier. Displayed match scores should be interpreted within their tier. The implementation follows Chapter III's deterministic tie-breaks. The report overview mentions provider diversification without defining how it changes those rankings. Provider names, descriptions, and itineraries retain the language of the catalog records.

## Database and checks

The local migrations capture the report's catalog tables and constraints. Keep migration and reset commands pointed at the local development database. The populated shared project has its own schema history and requires a separately reviewed baseline before adopting Prisma migrations there.

```sh
# In backend/
npx prisma validate
npm test
npm run lint
npm run build
npm run test:e2e

# In frontend/
npm run lint
npm run build
```

The backend e2e suite needs a configured database with the catalog tables. `GET /api/catalog` exercises the database connection and returns the available options. Integration checks can use catalog fixtures in an isolated local database or a catalog read role on the shared project.

To verify NestJS against the shared project, set `TOUR_ADVISOR_LIVE_DATABASE_URL` in the Git-ignored `backend/.env` to the same Session pooler URL, including the CA path. From `backend/`, run `npm run build` followed by `npm run test:live`. The smoke test enforces full server certificate verification and uses the production application module to read the catalog, verify group pricing on recommendations, and fetch an itinerary.

## Free hosting for a course demo

Use **Vercel Hobby for Next.js**, **Render Free for NestJS**, and the existing Supabase project for PostgreSQL. Vercel Hobby is restricted to personal, noncommercial use. Render Free web services spin down after 15 minutes without traffic and can take about a minute to restart. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Render Free](https://render.com/docs/free)

1. Create a Render Free Web Service with `backend` as its root. Set the build command to `npm ci && npx prisma generate && npm run build`, the start command to `npm run start:prod`, and the runtime to the Node version in `.nvmrc`. Set `DATABASE_URL` in Render's environment to the Session pooler URL for a dedicated catalog read role, including the SSL parameters above.
2. Import the repo into Vercel and select `frontend` as the root with the Next.js preset. Set `BACKEND_URL` to the Render service's HTTPS URL. The frontend routes browser requests to `/api` through the existing Next.js rewrite. [Vercel monorepo setup](https://vercel.com/docs/monorepos)

**Netlify Free** can host the frontend with the same backend. It supports Next.js rewrites and image optimization, and its free plan has a shared 300-credit monthly limit. **Vercel also supports NestJS functions** if you prefer both apps on one platform. That option needs a separate test of the backend build and database connection pooling in the function runtime. [Netlify Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) · [Netlify pricing](https://www.netlify.com/pricing/) · [NestJS on Vercel](https://vercel.com/docs/frameworks/backend/nestjs)
