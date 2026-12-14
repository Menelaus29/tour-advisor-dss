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
| `POST` | `/api/recommendations` | Rank tours and explain individual matches, with ten results by default or all results with `?limit=all` |
| `GET` | `/api/tours/:id` | Day-by-day itinerary for an active tour |

## Ranking algorithm

### Build the candidate set

PostgreSQL selects active tours with an adult price and filters by domestic or international scope and departure point. When the search includes destinations or a budget, the query allows enough room for the later relaxation steps. The [recommendation engine](backend/src/recommendations/engine/index.ts) then applies the traveler's original filters.

- **Destinations.** Each listed stop also covers its ancestors in the destination hierarchy. If the traveler selects a destination and one of its ancestors, the engine counts the more specific selection once. A tour must cover at least one selected destination, or all of them when **Require all selected destinations** is enabled.
- **Budget.** The estimated group price is `adult price × (adults + 0.5 × children)`. Infants contribute zero to the estimate. For example, two adults, one child, and one infant count as 2.5 adult fares. The engine compares the total with the group budget in VND.
- **Trip length.** The engine checks the number of days against the selected range. The catalog loader corrects two provider-verified one-day tours and flags other explicit duration conflicts for confirmation. Tours with an unresolved or missing duration are excluded when a trip-length filter applies. [Catalog duration rules](backend/src/recommendations/catalog-duration.ts)
- **Departure.** The engine evaluates fixed dates and expands recurring weekdays within their active date ranges. It considers departures from today onward in Vietnam time and checks any departure-specific origins against the traveler’s origin. For a preferred date, it picks the closest eligible departure and breaks ties in favor of the earlier one. For a month, it picks the first eligible departure in that month.

### Broaden a search with fewer than five matches

The engine keeps every tour that meets the original filters. It tries the following steps in order to add more tours.

1. For a preferred date, expand the window to ±3, ±7, ±15, then ±30 days, skipping windows the traveler has already allowed. Month searches stay within the selected month.
2. Raise the group budget to 110%, then 120% of the original amount.
3. Extend the duration range by one day on each side, with a minimum of one day.
4. Broaden selected destinations to their nearest province or region when the catalog has one.

The steps build on each other. The engine stops broadening as soon as it has at least five matches or has used every applicable step. It marks newly admitted tours as adjusted and explains which original filters they exceeded.

### Calculate the fit score

The Analytic Hierarchy Process (AHP) derives weights from the selected profile’s pairwise comparison matrix. It takes the geometric mean of each row and normalizes the weights to sum to 1. The table shows the base weights rounded to one decimal place.

| Profile | Destination | Price | Duration | Departure date | Rating |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balanced | 33.3% | 33.3% | 11.1% | 11.1% | 11.1% |
| Economy | 16.8% | 51.8% | 11.5% | 10.0% | 10.0% |
| Quality | 22.0% | 17.2% | 8.2% | 8.2% | 44.3% |

The engine scores applicable criteria against the original preferences, even for tours admitted after broadening.

| Criterion | Score between 0 and 1 |
| --- | --- |
| Destination | The fraction of selected destinations the tour covers. |
| Price | The fraction of the group budget left over. A tour at or above budget scores 0 on price. |
| Duration | A Gaussian score centered on the midpoint of the selected range. Its width is half the range, with a minimum of one day. |
| Departure date | A departure in the selected month scores 1. For a preferred date with flexibility, the score is `max(0.1, 1 − 0.3 × days from preferred date / flexibility in days)`. With zero flexibility, the preferred date scores 1 and an alternate date scores 0.1. |
| Rating | The latest catalog rating on a five-point scale, adjusted toward the mean across active rated tours, then divided by 5. The catalog mean carries the weight of the median review count, so tours with more reviews stay closer to their own rating. Unrated tours use the catalog mean when it is available. |

The engine redistributes the weights of unavailable criteria proportionally among the criteria it can score. Fixed-anchor TOPSIS multiplies each criterion score by that adjusted weight and finds the Euclidean distances from the ideal and worst vectors. The ideal vector uses the adjusted weights and the worst vector uses zeros. The fit score is `distance from worst / (distance from best + distance from worst)`. The frontend displays `round(100 × score)` out of 100. It omits the score when there are no applicable criteria.

### Order and explain the results

Tours that meet the original filters appear before tours admitted by broadening. Within each of those groups, tours covering all selected destinations come first. Within each resulting group, the engine sorts by fit score descending, review count descending, adult price ascending, then tour ID ascending in numeric order. Compare displayed fit scores within the same group.

The API returns ranked tours with matched and missing destinations, relaxation reasons, and the two criteria with the largest weighted contributions. It also returns the number of tours that met the original filters and the total after relaxation. The finder displays all results in pages of 5, 10, or 15. Its **What if?** preview reruns the same algorithm with one changed preference and compares the counts that qualify before any relaxation.

## Database and checks

The local migrations define the tour catalog tables and constraints. Keep migration and reset commands pointed at the local development database. The populated shared project has its own schema history and requires a separately reviewed baseline before adopting Prisma migrations there.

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
