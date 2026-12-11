"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { usePreferences } from "../preferences";
import styles from "./budget.module.css";
import {
  WhatIf,
  recommendationPath,
  type CompletedSearch,
  type Preview,
  type SearchRequest,
  type SearchResults,
} from "./what-if";

const VIETNAMESE: Record<string, string> = {
  "Find a trip that fits": "Tìm chuyến đi phù hợp",
  "Good trips start": "Chuyến đi đáng nhớ",
  "with good choices.": "bắt đầu từ lựa chọn phù hợp.",
  "Plan your trip": "Lên kế hoạch chuyến đi",
  "Start with the essentials, then refine your search.":
    "Chọn thông tin cần thiết rồi bổ sung các ưu tiên của bạn.",
  "Try again": "Thử lại",
  "Where would you like to go?": "Bạn muốn đi đâu?",
  "Within Vietnam": "Trong nước",
  International: "Quốc tế",
  "Departing from": "Điểm khởi hành",
  "Select a departure city": "Chọn điểm khởi hành",
  Destinations: "Điểm đến",
  "Select places you’d like to visit, or leave blank to explore all.":
    "Chọn điểm muốn đến hoặc để trống để xem tất cả.",
  "Loading destinations…": "Đang tải điểm đến…",
  "No destinations found.": "Không tìm thấy điểm đến.",
  "Require all selected destinations": "Phải có đủ các điểm đến đã chọn",
  "Who’s travelling?": "Ai sẽ tham gia?",
  "Group pricing uses the age categories below.":
    "Giá cho cả đoàn được tính theo độ tuổi bên dưới.",
  Adults: "Người lớn",
  "Over 12": "Trên 12 tuổi",
  Children: "Trẻ em",
  "Ages 5–12": "Từ 5 đến 12 tuổi",
  Infants: "Trẻ nhỏ",
  "Under 5": "Dưới 5 tuổi",
  "Total group budget": "Ngân sách cả đoàn",
  Currency: "Đơn vị tiền tệ",
  "Loading exchange rate…": "Đang tải tỷ giá…",
  "Could not load the exchange rate. Try again or choose VND.":
    "Không tải được tỷ giá. Hãy thử lại hoặc chọn VND.",
  "Estimated budget": "Ngân sách ước tính",
  "Enter a valid budget greater than zero.":
    "Hãy nhập ngân sách lớn hơn không.",
  "Trip length": "Thời gian chuyến đi",
  "Choose a range of days": "Chọn khoảng số ngày",
  "Minimum days": "Số ngày tối thiểu",
  "Maximum days": "Số ngày tối đa",
  "When would you like to go?": "Bạn muốn khởi hành khi nào?",
  "Any time": "Bất kỳ lúc nào",
  "Exact date": "Ngày cụ thể",
  Month: "Theo tháng",
  Flexibility: "Linh hoạt",
  "± 3 days": "± 3 ngày",
  "± 7 days": "± 7 ngày",
  "± 15 days": "± 15 ngày",
  "What matters most?": "Điều gì quan trọng nhất với bạn?",
  "This determines how your matching tours are ranked.":
    "Ưu tiên này ảnh hưởng đến thứ tự gợi ý.",
  "Add a group budget to include price in the ranking.":
    "Nhập ngân sách cả đoàn để tính đến giá khi xếp hạng.",
  "Your recommendations": "Tour được gợi ý",
  "Your shortlist will appear here": "Các tour phù hợp sẽ hiện ở đây",
  "Finding your tours": "Đang tìm tour",
  "Comparing the options against your preferences.":
    "Đang so sánh tour theo nhu cầu của bạn.",
  "No tours found": "Không tìm thấy tour",
  "Try a different departure city or broaden your preferences, then search again.":
    "Hãy đổi điểm khởi hành hoặc mở rộng điều kiện tìm kiếm rồi thử lại.",
  "Adjust your search": "Điều chỉnh tìm kiếm",
  match: "phù hợp",
  "For your group": "Giá cả đoàn",
  Departure: "Khởi hành",
  "Guest rating": "Đánh giá",
  Includes: "Có điểm đến",
  "Not included": "Thiếu điểm đến",
  "Standout factors": "Tiêu chí nổi bật",
  "View with provider": "Xem tại nhà cung cấp",
  " (opens in a new tab)": " (mở trong thẻ mới)",
  "Read the provider’s description": "Xem mô tả của nhà cung cấp",
  "Available departure dates": "Ngày khởi hành phù hợp",
  Itinerary: "Lịch trình",
  "Loading itinerary…": "Đang tải lịch trình…",
  "Itinerary details are available from the provider.":
    "Xem lịch trình chi tiết tại nhà cung cấp.",
  "View day details": "Xem chi tiết ngày này",
  "Tell us what matters to you. We’ll help you compare tours that fit your plans.":
    "Cho chúng tôi biết điều bạn quan tâm để so sánh các tour phù hợp.",
  "Choose your departure city and any preferences that matter. We’ll bring the best-fitting tours together here.":
    "Chọn điểm khởi hành và những điều bạn quan tâm để xem các tour phù hợp.",
  "Exact matches appear first. If there are fewer than five, we may widen your search and explain what changed.":
    "Tour phù hợp với điều kiện ban đầu được xếp trước. Nếu có ít hơn năm tour, hệ thống có thể mở rộng tìm kiếm và giải thích thay đổi.",
  "Compare match scores within the same group of results. Groups are ordered by whether the search was adjusted and whether all selected destinations match. Tour information comes from providers and may change.":
    "Chỉ so sánh điểm phù hợp trong cùng một nhóm kết quả. Các nhóm được xếp theo điều kiện tìm kiếm và mức độ khớp điểm đến. Thông tin từ nhà cung cấp có thể thay đổi.",
  "Next departure": "Chuyến gần nhất",
  "Check with provider": "Liên hệ nhà cung cấp",
  "Adjusted search": "Đã mở rộng tìm kiếm",
  "Within budget by ": "Còn lại ",
  "Over budget by ": "Vượt ngân sách ",
  "Not yet rated": "Chưa có đánh giá",
  "Hide details": "Ẩn chi tiết",
  "View details": "Xem chi tiết",
  "per adult": "mỗi người lớn",
  Selected: "Đã chọn",
  Day: "Ngày",
  "Preferred date": "Ngày mong muốn",
  "Preferred month": "Tháng mong muốn",
  "Search destinations": "Tìm điểm đến",
  "Choose destinations": "Chọn điểm đến",
  "No budget limit": "Không giới hạn ngân sách",
  "A bit of everything": "Cân bằng",
  "Balance destination and price": "Cân bằng điểm đến và giá",
  "Save money": "Tiết kiệm",
  "Put more weight on price": "Ưu tiên giá",
  "Guest experience": "Chất lượng",
  "Put more weight on ratings": "Ưu tiên đánh giá",
  "Finding tours…": "Đang tìm tour…",
  "Find my tours": "Tìm tour phù hợp",
  "A shortlist made around your plans": "Danh sách theo nhu cầu của bạn",
  "Unable to load destinations and departure cities. Check your connection and try again.":
    "Không tải được điểm đến và điểm khởi hành. Hãy kiểm tra kết nối rồi thử lại.",
  "Unable to load the itinerary. Close and reopen the details to try again.":
    "Không tải được lịch trình. Hãy đóng và mở lại chi tiết để thử lại.",
  "The minimum trip length must be less than or equal to the maximum.":
    "Số ngày tối thiểu phải nhỏ hơn hoặc bằng số ngày tối đa.",
  "No matching tours found.": "Không tìm thấy tour phù hợp.",
  "The request could not be completed. Check your connection and try again.":
    "Không thể hoàn tất yêu cầu. Hãy kiểm tra kết nối rồi thử lại.",
  Destination: "Điểm đến",
  Price: "Giá",
  Duration: "Thời lượng",
  "Departure date": "Ngày khởi hành",
  Rating: "Đánh giá",
};

function translate(text: string, language: "en" | "vi"): string {
  return language === "vi" ? (VIETNAMESE[text] ?? text) : text;
}

function translateReason(text: string, language: "en" | "vi"): string {
  if (language === "en") return text;
  const date = text.match(/^Departure is (\d+) days from your preferred date$/);
  if (date) return `Ngày khởi hành lệch ${date[1]} ngày so với ngày mong muốn`;
  const budget = text.match(/^Group price exceeds your budget by ([\d.]+)%$/);
  if (budget)
    return `Giá cả đoàn vượt ngân sách ${Number(budget[1]).toLocaleString("vi-VN")}%`;
  return (
    (
      {
        "Duration is outside your selected range":
          "Số ngày nằm ngoài khoảng đã chọn",
        "Destination was broadened to the surrounding region":
          "Điểm đến được mở rộng sang khu vực lân cận",
      } as Record<string, string>
    )[text] ?? text
  );
}
function translateSchedule(
  text: string | null,
  language: "en" | "vi",
): string | null {
  if (!text || language === "en") return text;
  const weekdays: Record<string, string> = {
    Sunday: "Chủ nhật",
    Monday: "Thứ hai",
    Tuesday: "Thứ ba",
    Wednesday: "Thứ tư",
    Thursday: "Thứ năm",
    Friday: "Thứ sáu",
    Saturday: "Thứ bảy",
  };
  const months: Record<string, string> = {
    January: "tháng 1",
    February: "tháng 2",
    March: "tháng 3",
    April: "tháng 4",
    May: "tháng 5",
    June: "tháng 6",
    July: "tháng 7",
    August: "tháng 8",
    September: "tháng 9",
    October: "tháng 10",
    November: "tháng 11",
    December: "tháng 12",
  };
  return text
    .replace(
      /Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/g,
      (value) => weekdays[value],
    )
    .replace(
      /January|February|March|April|May|June|July|August|September|October|November|December/g,
      (value) => months[value],
    )
    .replace(/ and /g, " và ")
    .replace(/ in /g, " trong ");
}
function translateError(text: string, language: "en" | "vi"): string {
  if (language === "en") return text;
  return translate(text, language) === text
    ? "Không thể tìm tour. Hãy kiểm tra điều kiện và thử lại."
    : translate(text, language);
}
function translateStatus(text: string, language: "en" | "vi"): string {
  if (language === "en") return text;
  const count = text.match(/^(\d+) tours? found\.$/);
  return count ? `Tìm thấy ${count[1]} tour.` : translate(text, language);
}

type Scope = "domestic" | "international";
type Profile = "balanced" | "economy" | "quality";
type ExchangeRate = { rate: number; fetchedAt: number };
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
type Results = SearchResults<Tour>;
type Itinerary = {
  day: number;
  title: string | null;
  content: string | null;
}[];

const money = (value: number, currency = "VND", language: "en" | "vi" = "en") =>
  new Intl.NumberFormat(language === "vi" ? "vi-VN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
const dateLabel = (value: string, language: "en" | "vi" = "en") => {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", {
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
  const { language } = usePreferences();
  const t = (text: string) => translate(text, language);
  const formatMoney = (value: number, currency = "VND") =>
    money(value, currency, language);
  const formatDate = (value: string) => dateLabel(value, language);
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
              {tour.durationDays}{" "}
              {language === "vi"
                ? "ngày"
                : tour.durationDays === 1
                  ? "day"
                  : "days"}
              {tour.durationNights !== null
                ? `, ${tour.durationNights} ${language === "vi" ? "đêm" : tour.durationNights === 1 ? "night" : "nights"}`
                : ""}
            </span>
          )}
        </div>
        <div className="tour-title-row">
          <h3>{tour.name}</h3>
          {tour.matchScore !== null && (
            <div className="score">
              <strong>{Math.round(tour.matchScore * 100)}%</strong>
              <span>{t("match")}</span>
            </div>
          )}
        </div>
        {tour.relaxed && (
          <div className="relaxed-label">
            {t("Adjusted search")} ·{" "}
            {tour.relaxationReasons
              .map((reason) => translateReason(reason, language))
              .join("; ")}
          </div>
        )}
        <div className="tour-facts">
          <div>
            <span>{t("For your group")}</span>
            <strong>{formatMoney(tour.groupPrice, tour.currency)}</strong>
            <small>
              {formatMoney(tour.adultPrice, tour.currency)} {t("per adult")}
            </small>
            {budget !== null && (
              <small>
                {tour.groupPrice <= budget
                  ? t("Within budget by ")
                  : t("Over budget by ")}
                {formatMoney(Math.abs(budget - tour.groupPrice), tour.currency)}
              </small>
            )}
          </div>
          <div>
            <span>{t("Departure")}</span>
            <strong>
              {tour.departureDate
                ? formatDate(tour.departureDate)
                : nextDate
                  ? `${t("Next departure")} ${formatDate(nextDate)}`
                  : translateSchedule(tour.scheduleLabel, language) ||
                    t("Check with provider")}
            </strong>
          </div>
          <div>
            <span>{t("Guest rating")}</span>
            <strong>
              {tour.rating !== null && tour.ratingCount > 0
                ? `${tour.rating.toLocaleString(language === "vi" ? "vi-VN" : "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 5`
                : t("Not yet rated")}
            </strong>
            {tour.rating !== null && tour.ratingCount > 0 && (
              <small>
                {tour.ratingCount.toLocaleString(
                  language === "vi" ? "vi-VN" : "en-US",
                )}{" "}
                {language === "vi"
                  ? "đánh giá"
                  : tour.ratingCount === 1
                    ? "review"
                    : "reviews"}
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
                <strong>{t("Includes")}</strong>{" "}
                {tour.matchedDestinations.join(", ")}
              </p>
            )}
            {tour.missingDestinations.length > 0 && (
              <p>
                <strong>{t("Not included")}</strong>{" "}
                {tour.missingDestinations.join(", ")}
              </p>
            )}
            {tour.topCriteria.length > 0 && (
              <p>
                <strong>{t("Standout factors")}</strong>{" "}
                {tour.topCriteria.map(t).join(" · ")}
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
            {open ? t("Hide details") : t("View details")}
            <span aria-hidden="true">{open ? "−" : "+"}</span>
          </button>
          {sourceUrl && (
            <a
              className="provider-link"
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("View with provider")}
              <span aria-hidden="true">↗</span>
              <span className="sr-only">{t(" (opens in a new tab)")}</span>
            </a>
          )}
        </div>
        {open && (
          <div className="details">
            {tour.description && (
              <details className="provider-description">
                <summary>{t("Read the provider’s description")}</summary>
                <p>{tour.description}</p>
              </details>
            )}
            {tour.departureDates.length > 0 && (
              <div>
                <h4>{t("Available departure dates")}</h4>
                <p>{tour.departureDates.map(formatDate).join(" · ")}</p>
              </div>
            )}
            <h4>{t("Itinerary")}</h4>
            {detailLoading && <p role="status">{t("Loading itinerary…")}</p>}
            {detailError && <p role="alert">{t(detailError)}</p>}
            {itinerary && itinerary.length === 0 && (
              <p>{t("Itinerary details are available from the provider.")}</p>
            )}
            {itinerary && itinerary.length > 0 && (
              <ol className="itinerary">
                {itinerary.map((day, index) => (
                  <li key={`${day.day}-${index}`}>
                    <span>
                      {t("Day")} {day.day}
                    </span>
                    <div>
                      {day.title && <strong>{day.title}</strong>}
                      {day.content && (
                        <details>
                          <summary>{t("View day details")}</summary>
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

export default function Finder() {
  const { language } = usePreferences();
  const t = (text: string) => translate(text, language);
  const appliedDestinationLink = useRef(false);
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
  const [budgetCurrency, setBudgetCurrency] = useState<"VND" | "USD">("VND");
  const [exchangeRate, setExchangeRate] = useState<ExchangeRate | null>(null);
  const [rateState, setRateState] = useState<"idle" | "loading" | "error">(
    "idle",
  );
  const [rateAttempt, setRateAttempt] = useState(0);
  const [durationSet, setDurationSet] = useState(false);
  const [minDays, setMinDays] = useState(1);
  const [maxDays, setMaxDays] = useState(15);
  const [dateMode, setDateMode] = useState<"any" | "date" | "month">("any");
  const [flexDays, setFlexDays] = useState(7);
  const [profile, setProfile] = useState<Profile>("balanced");
  const [completedSearch, setCompletedSearch] =
    useState<CompletedSearch<Tour> | null>(null);
  const [revision, setRevision] = useState(0);
  const revisionRef = useRef(0);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [status, setStatus] = useState("");
  const results = completedSearch?.results ?? null;
  const searchedBudget = completedSearch?.request.budget ?? null;

  useEffect(() => {
    if (budgetCurrency !== "USD") return;
    if (exchangeRate && Date.now() - exchangeRate.fetchedAt < 60 * 60 * 1000)
      return;

    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => controller.abort("timeout"),
      10_000,
    );
    async function loadRate() {
      setRateState("loading");
      try {
        const response = await fetch(
          "https://api.frankfurter.dev/v2/rate/USD/VND",
          {
            signal: controller.signal,
          },
        );
        if (!response.ok) throw new Error("Exchange rate unavailable");
        const data: unknown = await response.json();
        if (
          !data ||
          typeof data !== "object" ||
          !("rate" in data) ||
          typeof data.rate !== "number" ||
          !Number.isFinite(data.rate) ||
          data.rate <= 0 ||
          !("date" in data) ||
          typeof data.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(data.date)
        )
          throw new Error("Invalid exchange rate");
        setExchangeRate({
          rate: data.rate,
          fetchedAt: Date.now(),
        });
        setRateState("idle");
      } catch {
        if (
          !controller.signal.aborted ||
          controller.signal.reason === "timeout"
        )
          setRateState("error");
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void loadRate();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [budgetCurrency, exchangeRate, rateAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    api<Catalog>("/api/catalog", { signal: controller.signal })
      .then((value) => {
        setCatalog(value);
        setCatalogError("");
        if (!appliedDestinationLink.current) {
          appliedDestinationLink.current = true;
          const params = new URLSearchParams(window.location.search);
          const requestedScope = params.get("scope");
          const initialScope =
            requestedScope === "international" ? "international" : "domestic";
          const requestedDestination = params.get("destination");
          if (
            requestedScope === "domestic" ||
            requestedScope === "international"
          ) {
            setScope(requestedScope);
          }
          if (requestedDestination) {
            const destination = value.destinations.find(
              (place) =>
                place.scopes.includes(initialScope) &&
                place.name.localeCompare(requestedDestination, "vi", {
                  sensitivity: "base",
                }) === 0,
            );
            if (destination) setDestinationIds([destination.id]);
          }
        }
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
    const conversionAvailable =
      exchangeRate && Date.now() - exchangeRate.fetchedAt < 60 * 60 * 1000;
    if (budget && budgetCurrency === "USD" && !conversionAvailable) {
      setSearchError(
        "Could not load the exchange rate. Try again or choose VND.",
      );
      if (rateState !== "loading") setRateState("error");
      return;
    }
    const budgetVnd = budget
      ? budgetCurrency === "USD"
        ? Math.round(Number(budget) * exchangeRate!.rate)
        : Number(budget)
      : null;
    if (budgetVnd !== null && (!Number.isFinite(budgetVnd) || budgetVnd <= 0)) {
      setSearchError("Enter a valid budget greater than zero.");
      return;
    }
    const request: SearchRequest = {
      scope,
      origin,
      destinationIds: [...destinationIds],
      adults,
      children,
      infants,
      ...(budgetVnd !== null ? { budget: budgetVnd } : {}),
      ...(durationSet ? { minDays, maxDays } : {}),
      ...(dateMode !== "any" && travelDate
        ? { travelDate, ...(dateMode === "date" ? { flexDays } : {}) }
        : {}),
      profile,
      requireAll,
    };
    const submittedRevision = revisionRef.current;
    const budgetRate =
      budgetCurrency === "USD" ? (exchangeRate?.rate ?? null) : null;
    setLoading(true);
    setStatus("Finding tours…");
    try {
      const value = await api<Results>(recommendationPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      setCompletedSearch({
        request,
        results: value,
        revision: submittedRevision,
        budgetInput: budget,
        budgetCurrency,
        exchangeRate: budgetRate,
      });
      setStatus(
        value.totalCount
          ? `${value.totalCount} ${value.totalCount === 1 ? "tour" : "tours"} found.`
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

  function applyPreview(preview: Preview<Tour>) {
    if (!completedSearch || revisionRef.current !== completedSearch.revision)
      return;
    if (preview.request.maxDays !== completedSearch.request.maxDays)
      setMaxDays(preview.request.maxDays!);
    if (preview.request.flexDays !== completedSearch.request.flexDays)
      setFlexDays(preview.request.flexDays!);
    if (preview.request.budget !== completedSearch.request.budget)
      setBudget(preview.budgetInput);
    revisionRef.current += 1;
    setRevision(revisionRef.current);
    setCompletedSearch({
      ...completedSearch,
      request: preview.request,
      results: preview.results,
      budgetInput: preview.budgetInput,
      revision: revisionRef.current,
    });
    setStatus(
      preview.results.totalCount
        ? `${preview.results.totalCount} ${preview.results.totalCount === 1 ? "tour" : "tours"} found.`
        : "No matching tours found.",
    );
    document.getElementById("results-heading")?.focus({ preventScroll: true });
  }

  return (
    <>
      <main id="main-content" className="page-shell">
        <div className="intro">
          <div>
            <p className="intro-kicker">{t("Find a trip that fits")}</p>
            <h1>
              {t("Good trips start")}
              <br />
              {t("with good choices.")}
            </h1>
            <p className="intro-copy">
              {t(
                "Tell us what matters to you. We’ll help you compare tours that fit your plans.",
              )}
            </p>
          </div>
        </div>
        <div className="workspace">
          <section className="search-panel" aria-labelledby="search-heading">
            <div className="section-heading">
              <div>
                <h2 id="search-heading">{t("Plan your trip")}</h2>
                <p>
                  {t("Start with the essentials, then refine your search.")}
                </p>
              </div>
            </div>
            {catalogError && (
              <div className="notice error" role="alert">
                <p>{t(catalogError)}</p>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setCatalogError("");
                    setCatalogAttempt((n) => n + 1);
                  }}
                >
                  {t("Try again")}
                </button>
              </div>
            )}
            <form
              onSubmit={submit}
              onChange={(event) => {
                if ((event.target as HTMLElement).id === "destination-search")
                  return;
                revisionRef.current += 1;
                setRevision(revisionRef.current);
              }}
            >
              <fieldset className="field-group">
                <legend>{t("Where would you like to go?")}</legend>
                <div className="segmented">
                  <label>
                    <input
                      type="radio"
                      name="scope"
                      checked={scope === "domestic"}
                      onChange={() => changeScope("domestic")}
                    />
                    <span>{t("Within Vietnam")}</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="scope"
                      checked={scope === "international"}
                      onChange={() => changeScope("international")}
                    />
                    <span>{t("International")}</span>
                  </label>
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="origin">
                  {t("Departing from")}
                  <span className={styles.required} aria-hidden="true">
                    {" "}
                    *
                  </span>
                </label>
                <select
                  id="origin"
                  value={origin}
                  onChange={(event) => setOrigin(event.target.value)}
                  required
                >
                  <option value="">{t("Select a departure city")}</option>
                  {origins.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="destination-search">{t("Destinations")}</label>
                <p className="help">
                  {t(
                    "Select places you’d like to visit, or leave blank to explore all.",
                  )}
                </p>
                <input
                  id="destination-search"
                  type="search"
                  value={destinationSearch}
                  onChange={(event) => setDestinationSearch(event.target.value)}
                  placeholder={t("Search destinations")}
                />
                <div
                  className="destination-list"
                  role="group"
                  aria-label={t("Choose destinations")}
                >
                  {!catalog && !catalogError && (
                    <p className="option-message">
                      {t("Loading destinations…")}
                    </p>
                  )}
                  {catalog && filteredDestinations.length === 0 && (
                    <p className="option-message">
                      {t("No destinations found.")}
                    </p>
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
                    {t("Selected")}: {selectedNames.join(", ")}
                  </p>
                )}
                {destinationIds.length > 1 && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={requireAll}
                      onChange={(event) => setRequireAll(event.target.checked)}
                    />
                    <span>{t("Require all selected destinations")}</span>
                  </label>
                )}
              </div>
              <fieldset className="field-group">
                <legend>{t("Who’s travelling?")}</legend>
                <p className="help">
                  {t("Group pricing uses the age categories below.")}
                </p>
                <div className="travellers">
                  <label>
                    {t("Adults")}
                    <span className={styles.required} aria-hidden="true">
                      {" "}
                      *
                    </span>
                    <small>{t("Over 12")}</small>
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
                    {t("Children")}
                    <small>{t("Ages 5–12")}</small>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={children}
                      onChange={(event) =>
                        setChildren(Number(event.target.value))
                      }
                    />
                  </label>
                  <label>
                    {t("Infants")}
                    <small>{t("Under 5")}</small>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={infants}
                      onChange={(event) =>
                        setInfants(Number(event.target.value))
                      }
                    />
                  </label>
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="budget">{t("Total group budget")}</label>
                <div className={styles.budgetRow}>
                  <input
                    id="budget"
                    type="number"
                    inputMode={budgetCurrency === "USD" ? "decimal" : "numeric"}
                    min={budgetCurrency === "USD" ? "0.01" : "1"}
                    step={budgetCurrency === "USD" ? "0.01" : "1"}
                    value={budget}
                    onChange={(event) => {
                      setBudget(event.target.value);
                      setSearchError("");
                    }}
                    placeholder={t("No budget limit")}
                  />
                  <select
                    className={styles.currency}
                    aria-label={t("Currency")}
                    value={budgetCurrency}
                    onChange={(event) => {
                      setBudgetCurrency(event.target.value as "VND" | "USD");
                      setSearchError("");
                    }}
                  >
                    <option value="VND">VND ₫</option>
                    <option value="USD">USD $</option>
                  </select>
                </div>
                {budgetCurrency === "USD" &&
                  (rateState !== "idle" || (budget && exchangeRate)) && (
                    <div className={styles.rate} role="status">
                      {rateState === "loading" && t("Loading exchange rate…")}
                      {rateState === "error" && (
                        <>
                          <span>
                            {t(
                              "Could not load the exchange rate. Try again or choose VND.",
                            )}
                          </span>{" "}
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => {
                              setSearchError("");
                              setExchangeRate(null);
                              setRateAttempt((attempt) => attempt + 1);
                            }}
                          >
                            {t("Try again")}
                          </button>
                        </>
                      )}
                      {rateState === "idle" && exchangeRate && budget && (
                        <span>
                          {t("Estimated budget")}:{" "}
                          {new Intl.NumberFormat(
                            language === "vi" ? "vi-VN" : "en-US",
                            {
                              style: "currency",
                              currency: "VND",
                              maximumFractionDigits: 0,
                            },
                          ).format(
                            Math.round(Number(budget) * exchangeRate.rate),
                          )}
                        </span>
                      )}
                    </div>
                  )}
              </div>
              <fieldset className="field-group">
                <legend>{t("Trip length")}</legend>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={durationSet}
                    onChange={(event) => setDurationSet(event.target.checked)}
                  />
                  <span>{t("Choose a range of days")}</span>
                </label>
                {durationSet && (
                  <div className="two-fields">
                    <label>
                      {t("Minimum days")}
                      <span className={styles.required} aria-hidden="true">
                        {" "}
                        *
                      </span>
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
                      {t("Maximum days")}
                      <span className={styles.required} aria-hidden="true">
                        {" "}
                        *
                      </span>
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
                <legend>{t("When would you like to go?")}</legend>
                <div className="segmented three">
                  <label>
                    <input
                      type="radio"
                      name="date-mode"
                      checked={dateMode === "any"}
                      onChange={() => setDateMode("any")}
                    />
                    <span>{t("Any time")}</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="date-mode"
                      checked={dateMode === "date"}
                      onChange={() => setDateMode("date")}
                    />
                    <span>{t("Exact date")}</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="date-mode"
                      checked={dateMode === "month"}
                      onChange={() => setDateMode("month")}
                    />
                    <span>{t("Month")}</span>
                  </label>
                </div>
                {dateMode !== "any" && (
                  <div className="two-fields dates">
                    <label>
                      {dateMode === "date"
                        ? t("Preferred date")
                        : t("Preferred month")}
                      <span className={styles.required} aria-hidden="true">
                        {" "}
                        *
                      </span>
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
                        {t("Flexibility")}
                        <select
                          value={flexDays}
                          onChange={(event) =>
                            setFlexDays(Number(event.target.value))
                          }
                        >
                          <option value={0}>{t("Exact date")}</option>
                          <option value={3}>{t("± 3 days")}</option>
                          <option value={7}>{t("± 7 days")}</option>
                          <option value={15}>{t("± 15 days")}</option>
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </fieldset>
              <fieldset className="field-group priority">
                <legend>{t("What matters most?")}</legend>
                <p className="help">
                  {t("This determines how your matching tours are ranked.")}
                </p>
                <div className="priority-options">
                  {(
                    [
                      {
                        id: "balanced",
                        title: t("A bit of everything"),
                        description: t("Balance destination and price"),
                      },
                      {
                        id: "economy",
                        title: t("Save money"),
                        description: t("Put more weight on price"),
                      },
                      {
                        id: "quality",
                        title: t("Guest experience"),
                        description: t("Put more weight on ratings"),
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
                    {t("Add a group budget to include price in the ranking.")}
                  </p>
                )}
              </fieldset>
              {searchError && (
                <div className="notice error" role="alert">
                  {translateError(searchError, language)}
                </div>
              )}
              <button
                className="primary-button"
                type="submit"
                disabled={loading || !catalog}
              >
                {loading ? t("Finding tours…") : t("Find my tours")}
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
                <h2 id="results-heading" tabIndex={-1}>
                  {t("Your recommendations")}
                </h2>
                <p>
                  {results
                    ? language === "vi"
                      ? `Tìm thấy ${results.totalCount} tour`
                      : `${results.totalCount} ${results.totalCount === 1 ? "tour" : "tours"} found for your search`
                    : t("A shortlist made around your plans")}
                </p>
              </div>
              {results && (
                <span className="result-count">
                  {language === "vi"
                    ? `Hiển thị ${results.results.length}`
                    : `${results.results.length} shown`}
                </span>
              )}
            </div>
            <div className="sr-only" role="status" aria-live="polite">
              {translateStatus(status, language)}
            </div>
            {!loading && completedSearch && (
              <WhatIf
                key={completedSearch.revision}
                search={completedSearch}
                currentRevision={revision}
                language={language}
                onApply={applyPreview}
              />
            )}
            {!results && !loading && (
              <div className="welcome-state">
                <div className="welcome-art" aria-hidden="true">
                  <span className="sun"></span>
                  <span className="land land-one"></span>
                  <span className="land land-two"></span>
                  <span className="land land-three"></span>
                </div>
                <h3>{t("Your shortlist will appear here")}</h3>
                <p>
                  {t(
                    "Choose your departure city and any preferences that matter. We’ll bring the best-fitting tours together here.",
                  )}
                </p>
              </div>
            )}
            {loading && (
              <div className="state-message" role="status">
                <div className="loader" aria-hidden="true"></div>
                <h3>{t("Finding your tours")}</h3>
                <p>{t("Comparing the options against your preferences.")}</p>
              </div>
            )}
            {!loading && results && results.results.length === 0 && (
              <div className="state-message">
                <h3>{t("No tours found")}</h3>
                <p>
                  {t(
                    "Try a different departure city or broaden your preferences, then search again.",
                  )}
                </p>
                <a href="#search-heading" className="inline-link">
                  {t("Adjust your search")}
                </a>
              </div>
            )}
            {!loading && results && results.results.length > 0 && (
              <>
                <div className="results-guidance">
                  <p>
                    {t(
                      "Exact matches appear first. If there are fewer than five, we may widen your search and explain what changed.",
                    )}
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
                  {t(
                    "Compare match scores within the same group of results. Groups are ordered by whether the search was adjusted and whether all selected destinations match. Tour information comes from providers and may change.",
                  )}
                </p>
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
