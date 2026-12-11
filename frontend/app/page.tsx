"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";

type Scope = "domestic" | "international";
type Profile = "balanced" | "economy" | "quality";
type Place = { id: string; name: string; scopes: Scope[] };
type Destination = Place & { parentId: string | null };
type Catalog = { origins: Place[]; destinations: Destination[] };
type Tour = {
  id: string;
  name: string;
  provider: string;
  description: string | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  durationDays: number | null;
  durationNights: number | null;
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
};
type Results = { results: Tour[]; strictCount: number; totalCount: number };
type Itinerary = {
  day: number;
  title: string | null;
  content: string | null;
}[];

const money = (value: number, currency = "VND") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
const dateLabel = (value: string) => {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(date);
};
const safeUrl = (value: string | null) => {
  try {
    const url = new URL(value || "");
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    let message =
      "The request could not be completed. Check your connection and try again.";
    try {
      const body = await response.json();
      if (typeof body.message === "string") message = body.message;
      if (Array.isArray(body.message)) message = body.message.join(" ");
    } catch {
      /* A proxy error may not contain JSON. */
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

function TourCard({ tour, budget }: { tour: Tour; budget: number | null }) {
  const [open, setOpen] = useState(false);
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const sourceUrl = safeUrl(tour.sourceUrl);
  const imageUrl = safeUrl(tour.imageUrl);
  const nextDate = tour.scheduleLabel?.match(
    /^Next departure (\d{4}-\d{2}-\d{2})$/,
  )?.[1];

  async function toggleDetails() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (itinerary !== null) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const detail = await api<{ itinerary: Itinerary }>(
        `/api/tours/${encodeURIComponent(tour.id)}`,
      );
      setItinerary(detail.itinerary);
    } catch {
      setDetailError(
        "Unable to load the itinerary. Close and reopen the details to try again.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <article className="tour-card">
      {imageUrl && (
        <div className="tour-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" loading="lazy" />
        </div>
      )}
      <div className="tour-content">
        <div className="tour-meta">
          <span>{tour.provider}</span>
          {tour.durationDays !== null && (
            <span>
              {tour.durationDays} {tour.durationDays === 1 ? "day" : "days"}
              {tour.durationNights !== null
                ? `, ${tour.durationNights} ${tour.durationNights === 1 ? "night" : "nights"}`
                : ""}
            </span>
          )}
        </div>
        <div className="tour-title-row">
          <h3>{tour.name}</h3>
          {tour.matchScore !== null && (
            <div className="score">
              <strong>{Math.round(tour.matchScore * 100)}%</strong>
              <span>match</span>
            </div>
          )}
        </div>
        {tour.relaxed && (
          <div className="relaxed-label">
            Adjusted search · {tour.relaxationReasons.join("; ")}
          </div>
        )}
        <div className="tour-facts">
          <div>
            <span>For your group</span>
            <strong>{money(tour.groupPrice, tour.currency)}</strong>
            <small>{money(tour.adultPrice, tour.currency)} per adult</small>
            {budget !== null && (
              <small>
                {tour.groupPrice <= budget
                  ? "Within budget by "
                  : "Over budget by "}
                {money(Math.abs(budget - tour.groupPrice), tour.currency)}
              </small>
            )}
          </div>
          <div>
            <span>Departure</span>
            <strong>
              {tour.departureDate
                ? dateLabel(tour.departureDate)
                : nextDate
                  ? `Next departure ${dateLabel(nextDate)}`
                  : tour.scheduleLabel || "Check with provider"}
            </strong>
          </div>
          <div>
            <span>Guest rating</span>
            <strong>
              {tour.rating !== null && tour.ratingCount > 0
                ? `${tour.rating.toFixed(1)} / 5`
                : "Not yet rated"}
            </strong>
            {tour.rating !== null && tour.ratingCount > 0 && (
              <small>
                {tour.ratingCount.toLocaleString("en-US")}{" "}
                {tour.ratingCount === 1 ? "review" : "reviews"}
              </small>
            )}
          </div>
        </div>
        {(tour.matchedDestinations.length > 0 ||
          tour.missingDestinations.length > 0 ||
          tour.topCriteria.length > 0) && (
          <div className="match-notes">
            {tour.matchedDestinations.length > 0 && (
              <p>
                <strong>Includes</strong> {tour.matchedDestinations.join(", ")}
              </p>
            )}
            {tour.missingDestinations.length > 0 && (
              <p>
                <strong>Not included</strong>{" "}
                {tour.missingDestinations.join(", ")}
              </p>
            )}
            {tour.topCriteria.length > 0 && (
              <p>
                <strong>Standout factors</strong> {tour.topCriteria.join(" · ")}
              </p>
            )}
          </div>
        )}
        <div className="tour-actions">
          <button
            className="text-button"
            type="button"
            aria-expanded={open}
            onClick={toggleDetails}
          >
            {open ? "Hide details" : "View details"}
            <span aria-hidden="true">{open ? "−" : "+"}</span>
          </button>
          {sourceUrl && (
            <a
              className="provider-link"
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              View with provider <span aria-hidden="true">↗</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
        {open && (
          <div className="details">
            {tour.description && (
              <details className="provider-description">
                <summary>Read the provider’s description</summary>
                <p>{tour.description}</p>
              </details>
            )}
            {tour.departureDates.length > 0 && (
              <div>
                <h4>Available departure dates</h4>
                <p>{tour.departureDates.map(dateLabel).join(" · ")}</p>
              </div>
            )}
            <h4>Itinerary</h4>
            {detailLoading && <p role="status">Loading itinerary…</p>}
            {detailError && <p role="alert">{detailError}</p>}
            {itinerary && itinerary.length === 0 && (
              <p>Itinerary details are available from the provider.</p>
            )}
            {itinerary && itinerary.length > 0 && (
              <ol className="itinerary">
                {itinerary.map((day, index) => (
                  <li key={`${day.day}-${index}`}>
                    <span>Day {day.day}</span>
                    <div>
                      {day.title && <strong>{day.title}</strong>}
                      {day.content && (
                        <details>
                          <summary>View day details</summary>
                          <p>{day.content}</p>
                        </details>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function Home() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [scope, setScope] = useState<Scope>("domestic");
  const [origin, setOrigin] = useState("");
  const [destinationIds, setDestinationIds] = useState<string[]>([]);
  const [destinationSearch, setDestinationSearch] = useState("");
  const [requireAll, setRequireAll] = useState(false);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [budget, setBudget] = useState("");
  const [durationSet, setDurationSet] = useState(false);
  const [minDays, setMinDays] = useState(1);
  const [maxDays, setMaxDays] = useState(15);
  const [dateMode, setDateMode] = useState<"any" | "date" | "month">("any");
  const [flexDays, setFlexDays] = useState(7);
  const [profile, setProfile] = useState<Profile>("balanced");
  const [results, setResults] = useState<Results | null>(null);
  const [searchedBudget, setSearchedBudget] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<Catalog>("/api/catalog", { signal: controller.signal })
      .then((value) => {
        setCatalog(value);
        setCatalogError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError")
          setCatalogError(
            "Unable to load destinations and departure cities. Check your connection and try again.",
          );
      });
    return () => controller.abort();
  }, [catalogAttempt]);

  const origins = useMemo(
    () =>
      catalog?.origins.filter((place) => place.scopes.includes(scope)) || [],
    [catalog, scope],
  );
  const destinations = useMemo(
    () =>
      catalog?.destinations.filter((place) => place.scopes.includes(scope)) ||
      [],
    [catalog, scope],
  );
  const filteredDestinations = useMemo(
    () =>
      destinations.filter((place) =>
        place.name
          .toLocaleLowerCase()
          .includes(destinationSearch.trim().toLocaleLowerCase()),
      ),
    [destinations, destinationSearch],
  );
  const selectedNames = destinations
    .filter((place) => destinationIds.includes(place.id))
    .map((place) => place.name);
  const vietnamToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  function changeScope(value: Scope) {
    setScope(value);
    setOrigin("");
    setDestinationIds([]);
    setDestinationSearch("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const travelDate =
      new FormData(event.currentTarget).get("travelDate")?.toString() ?? "";
    setSearchError("");
    if (durationSet && minDays > maxDays) {
      setSearchError(
        "The minimum trip length must be less than or equal to the maximum.",
      );
      return;
    }
    setLoading(true);
    setStatus("Finding tours…");
    try {
      const value = await api<Results>("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          origin,
          destinationIds,
          adults,
          children,
          infants,
          ...(budget ? { budget: Number(budget) } : {}),
          ...(durationSet ? { minDays, maxDays } : {}),
          ...(dateMode !== "any" && travelDate
            ? { travelDate, ...(dateMode === "date" ? { flexDays } : {}) }
            : {}),
          profile,
          requireAll,
        }),
      });
      setResults(value);
      setSearchedBudget(budget ? Number(budget) : null);
      setStatus(
        value.results.length
          ? `${value.results.length} ${value.results.length === 1 ? "tour" : "tours"} found.`
          : "No matching tours found.",
      );
      document.getElementById("results")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    } catch (error) {
      setSearchError(
        error instanceof Error
          ? error.message
          : "Unable to find tours. Check your connection and try again.",
      );
      setStatus("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to search
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="wordmark" href="/" aria-label="Tour Advisor home">
            <span className="brand-mark" aria-hidden="true">
              ✳
            </span>
            <span>
              tour<span className="brand-light">advisor</span>
            </span>
          </Link>
          <span className="header-note">
            A little clarity for your next journey.
          </span>
        </div>
      </header>
      <main id="main" className="page-shell">
        <div className="intro">
          <div>
            <p className="intro-kicker">Find a trip that fits</p>
            <h1>
              Good trips start
              <br />
              with good choices.
            </h1>
            <p className="intro-copy">
              Tell us what matters to you. We’ll help you compare tours that fit
              your plans.
            </p>
          </div>
        </div>
        <div className="workspace">
          <section className="search-panel" aria-labelledby="search-heading">
            <div className="section-heading">
              <div>
                <h2 id="search-heading">Plan your trip</h2>
                <p>Start with the essentials, then refine your search.</p>
              </div>
            </div>
            {catalogError && (
              <div className="notice error" role="alert">
                <p>{catalogError}</p>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setCatalogError("");
                    setCatalogAttempt((n) => n + 1);
                  }}
                >
                  Try again
                </button>
              </div>
            )}
            <form onSubmit={submit}>
              <fieldset className="field-group">
                <legend>Where would you like to go?</legend>
                <div className="segmented">
                  <label>
                    <input
                      type="radio"
                      name="scope"
                      checked={scope === "domestic"}
                      onChange={() => changeScope("domestic")}
                    />
                    <span>Within Vietnam</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="scope"
                      checked={scope === "international"}
                      onChange={() => changeScope("international")}
                    />
                    <span>International</span>
                  </label>
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="origin">
                  Departing from <span className="required">Required</span>
                </label>
                <select
                  id="origin"
                  value={origin}
                  onChange={(event) => setOrigin(event.target.value)}
                  required
                >
                  <option value="">Select a departure city</option>
                  {origins.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="destination-search">
                  Destinations <span className="optional">Optional</span>
                </label>
                <p className="help">
                  Select places you’d like to visit, or leave blank to explore
                  all.
                </p>
                <input
                  id="destination-search"
                  type="search"
                  value={destinationSearch}
                  onChange={(event) => setDestinationSearch(event.target.value)}
                  placeholder="Search destinations"
                />
                <div
                  className="destination-list"
                  role="group"
                  aria-label="Choose destinations"
                >
                  {!catalog && !catalogError && (
                    <p className="option-message">Loading destinations…</p>
                  )}
                  {catalog && filteredDestinations.length === 0 && (
                    <p className="option-message">No destinations found.</p>
                  )}
                  {filteredDestinations.map((place) => (
                    <label className="destination-option" key={place.id}>
                      <input
                        type="checkbox"
                        checked={destinationIds.includes(place.id)}
                        onChange={(event) =>
                          setDestinationIds((current) =>
                            event.target.checked
                              ? [...current, place.id]
                              : current.filter((id) => id !== place.id),
                          )
                        }
                      />
                      <span>{place.name}</span>
                    </label>
                  ))}
                </div>
                {selectedNames.length > 0 && (
                  <p className="selected-summary">
                    Selected: {selectedNames.join(", ")}
                  </p>
                )}
                {destinationIds.length > 1 && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={requireAll}
                      onChange={(event) => setRequireAll(event.target.checked)}
                    />
                    <span>Require all selected destinations</span>
                  </label>
                )}
              </div>
              <fieldset className="field-group">
                <legend>Who’s travelling?</legend>
                <p className="help">
                  Group pricing uses the age categories below.
                </p>
                <div className="travellers">
                  <label>
                    Adults <small>Over 12</small>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={adults}
                      onChange={(event) =>
                        setAdults(Number(event.target.value))
                      }
                    />
                  </label>
                  <label>
                    Children <small>Ages 5–12</small>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={children}
                      onChange={(event) =>
                        setChildren(Number(event.target.value))
                      }
                    />
                  </label>
                  <label>
                    Infants <small>Under 5</small>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={infants}
                      onChange={(event) =>
                        setInfants(Number(event.target.value))
                      }
                    />
                  </label>
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="budget">
                  Total group budget <span className="optional">Optional</span>
                </label>
                <div className="input-prefix">
                  <span>₫</span>
                  <input
                    id="budget"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                    placeholder="No budget limit"
                  />
                </div>
                <p className="help">
                  The total for everyone, in Vietnamese đồng.
                </p>
              </div>
              <fieldset className="field-group">
                <legend>Trip length</legend>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={durationSet}
                    onChange={(event) => setDurationSet(event.target.checked)}
                  />
                  <span>Choose a range of days</span>
                </label>
                {durationSet && (
                  <div className="two-fields">
                    <label>
                      Minimum days
                      <input
                        type="number"
                        min="1"
                        max="15"
                        required
                        value={minDays}
                        onChange={(event) =>
                          setMinDays(Number(event.target.value))
                        }
                      />
                    </label>
                    <label>
                      Maximum days
                      <input
                        type="number"
                        min="1"
                        max="15"
                        required
                        value={maxDays}
                        onChange={(event) =>
                          setMaxDays(Number(event.target.value))
                        }
                      />
                    </label>
                  </div>
                )}
              </fieldset>
              <fieldset className="field-group">
                <legend>When would you like to go?</legend>
                <div className="segmented three">
                  <label>
                    <input
                      type="radio"
                      name="date-mode"
                      checked={dateMode === "any"}
                      onChange={() => setDateMode("any")}
                    />
                    <span>Any time</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="date-mode"
                      checked={dateMode === "date"}
                      onChange={() => setDateMode("date")}
                    />
                    <span>Exact date</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="date-mode"
                      checked={dateMode === "month"}
                      onChange={() => setDateMode("month")}
                    />
                    <span>Month</span>
                  </label>
                </div>
                {dateMode !== "any" && (
                  <div className="two-fields dates">
                    <label>
                      {dateMode === "date"
                        ? "Preferred date"
                        : "Preferred month"}
                      <input
                        key={dateMode}
                        name="travelDate"
                        type={dateMode === "date" ? "date" : "month"}
                        min={
                          dateMode === "date"
                            ? vietnamToday
                            : vietnamToday.slice(0, 7)
                        }
                        required
                      />
                    </label>
                    {dateMode === "date" && (
                      <label>
                        Flexibility
                        <select
                          value={flexDays}
                          onChange={(event) =>
                            setFlexDays(Number(event.target.value))
                          }
                        >
                          <option value={0}>Exact date</option>
                          <option value={3}>± 3 days</option>
                          <option value={7}>± 7 days</option>
                          <option value={15}>± 15 days</option>
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </fieldset>
              <fieldset className="field-group priority">
                <legend>What matters most?</legend>
                <p className="help">
                  This determines how your matching tours are ranked.
                </p>
                <div className="priority-options">
                  {(
                    [
                      {
                        id: "balanced",
                        title: "A bit of everything",
                        description: "Balance destination and price",
                      },
                      {
                        id: "economy",
                        title: "Save money",
                        description: "Put more weight on price",
                      },
                      {
                        id: "quality",
                        title: "Guest experience",
                        description: "Put more weight on ratings",
                      },
                    ] as const
                  ).map((option) => (
                    <label key={option.id}>
                      <input
                        type="radio"
                        name="profile"
                        value={option.id}
                        checked={profile === option.id}
                        onChange={() => setProfile(option.id)}
                      />
                      <span>
                        <strong>{option.title}</strong>
                        <small>{option.description}</small>
                      </span>
                    </label>
                  ))}
                </div>
                {profile === "economy" && !budget && (
                  <p className="priority-reminder">
                    Add a group budget to include price in the ranking.
                  </p>
                )}
              </fieldset>
              {searchError && (
                <div className="notice error" role="alert">
                  {searchError}
                </div>
              )}
              <button
                className="primary-button"
                type="submit"
                disabled={loading || !catalog}
              >
                {loading ? "Finding tours…" : "Find my tours"}
                <span aria-hidden="true">↗</span>
              </button>
            </form>
          </section>
          <section
            id="results"
            className="results-panel"
            aria-labelledby="results-heading"
          >
            <div className="results-head">
              <div>
                <h2 id="results-heading">Your recommendations</h2>
                <p>
                  {results
                    ? `${results.totalCount} ${results.totalCount === 1 ? "tour" : "tours"} found for your search`
                    : "A shortlist made around your plans"}
                </p>
              </div>
              {results && (
                <span className="result-count">
                  {results.results.length} shown
                </span>
              )}
            </div>
            <div className="sr-only" role="status" aria-live="polite">
              {status}
            </div>
            {!results && !loading && (
              <div className="welcome-state">
                <div className="welcome-art" aria-hidden="true">
                  <span className="sun"></span>
                  <span className="land land-one"></span>
                  <span className="land land-two"></span>
                  <span className="land land-three"></span>
                </div>
                <h3>Your shortlist will appear here</h3>
                <p>
                  Choose your departure city and any preferences that matter.
                  We’ll bring the best-fitting tours together here.
                </p>
              </div>
            )}
            {loading && (
              <div className="state-message" role="status">
                <div className="loader" aria-hidden="true"></div>
                <h3>Finding your tours</h3>
                <p>Comparing the options against your preferences.</p>
              </div>
            )}
            {!loading && results && results.results.length === 0 && (
              <div className="state-message">
                <h3>No tours found</h3>
                <p>
                  Try a different departure city or broaden your preferences,
                  then search again.
                </p>
                <a href="#search-heading" className="inline-link">
                  Adjust your search
                </a>
              </div>
            )}
            {!loading && results && results.results.length > 0 && (
              <>
                <div className="results-guidance">
                  <p>
                    Exact matches appear first. If there are fewer than five, we
                    may widen your search and explain what changed.
                  </p>
                </div>
                <div className="result-list">
                  {results.results.map((tour) => (
                    <TourCard
                      key={tour.id}
                      tour={tour}
                      budget={searchedBudget}
                    />
                  ))}
                </div>
                <p className="score-note">
                  Compare match scores within the same group of results. Groups
                  are ordered by whether the search was adjusted and whether all
                  selected destinations match. Tour information comes from
                  providers and may change.
                </p>
              </>
            )}
          </section>
        </div>
      </main>
      <footer className="footer">
        <span>touradvisor</span>
      </footer>
    </>
  );
}
