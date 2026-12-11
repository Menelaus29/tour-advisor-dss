# Tour Advisor DSS

Tour Advisor ranks packaged tours for a travel party. Choose a scope and departure point, then add destinations, budget, duration, travel dates, or a priority profile. The recommendations explain which preferences each tour meets and which conditions were relaxed.

## Run locally

Use the Node.js version in `.nvmrc`. The app runs Next.js on port 3000 and NestJS on port 3001. Next.js forwards `/api` requests to NestJS using the server-side `BACKEND_URL` setting.

Copy `backend/.env.example` to `backend/.env`, then choose a PostgreSQL source.

- For the shared catalog, set `DATABASE_URL` in the Git-ignored `backend/.env` to the SSL-enabled Session pooler URL from the Supabase dashboard for project `ipfswkmmxoiakzvcpayr`. Use a database role that can read the catalog tables. The shared database already has the tables and data. [Supabase project](https://supabase.com/dashboard/project/ipfswkmmxoiakzvcpayr)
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

Open [Tour Advisor](http://localhost:3000). The backend at [port 3001](http://localhost:3001) exposes these routes.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/` | Backend health message |
| `GET` | `/api/catalog` | Searchable departure points and hierarchical destinations by scope |
| `POST` | `/api/recommendations` | Rank up to ten tours and explain individual matches |
| `GET` | `/api/tours/:id` | Day-by-day itinerary for an active tour |

## Recommendation model

The model implements Chapter III of the Group 03 report. PostgreSQL finds active candidates within the possible scope, origin, destination, budget, and duration limits. The engine enforces the original request, expands fixed and recurring weekday departures, and relaxes date, budget, duration, and destination constraints in that order if fewer than five tours qualify. Group prices use the tour-level adult price and the report's age multipliers. For date searches, a departure with explicit origins must serve the selected origin.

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

To verify NestJS against the shared project, add its SSL-enabled connection string as `TOUR_ADVISOR_LIVE_DATABASE_URL` in the Git-ignored `backend/.env`. From `backend/`, run `npm run build` followed by `npm run test:live`. The smoke test uses the production application module to read the catalog, verify group pricing on recommendations, and fetch an itinerary.
