"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./what-if.module.css";

export const recommendationPath =
  "/api/recommendations?include=strict-matches&limit=all";

export type SearchRequest = {
  scope: "domestic" | "international";
  origin: string;
  destinationIds: string[];
  adults: number;
  children: number;
  infants: number;
  budget?: number;
  minDays?: number;
  maxDays?: number;
  travelDate?: string;
  flexDays?: number;
  profile: "balanced" | "economy" | "quality";
  requireAll: boolean;
};

export type SearchResults<T> = {
  strictCount: number;
  totalCount: number;
  results: T[];
  strictMatches?: { id: string; name: string }[];
};

export type CompletedSearch<T> = {
  request: SearchRequest;
  results: SearchResults<T>;
  revision: number;
  budgetInput: string;
  budgetCurrency: "VND" | "USD";
  exchangeRate: number | null;
};

type Scenario = "duration" | "flexibility" | "budget";
export type Preview<T> = {
  request: SearchRequest;
  results: SearchResults<T>;
  budgetInput: string;
};
const labels = {
  en: {
    title: "What if?",
    intro:
      "Try a small change to your last search and see how many more tours match.",
    duration: "Add a day to the maximum trip length",
    flexibility: "Widen your departure window",
    budget: "Increase the group budget by 10%",
    none: "Add a budget, trip length, or exact date to your search to explore alternatives.",
    changed:
      "Your search form has changed. Search again to preview your new preferences.",
    loading: "Comparing tours…",
    error: "Couldn’t compare tours. Please try again.",
    retry: "Try again",
    apply: "Apply this change",
    summary: "Tours matching all conditions",
    newlyEligible: "Newly eligible",
    days: "days",
  },
  vi: {
    title: "Nếu thay đổi một chút?",
    intro:
      "Thử điều chỉnh lần tìm kiếm vừa rồi để xem có thêm tour phù hợp không.",
    duration: "Thêm một ngày vào thời lượng tối đa",
    flexibility: "Mở rộng khoảng ngày khởi hành",
    budget: "Tăng ngân sách cả đoàn thêm 10%",
    none: "Thêm ngân sách, số ngày hoặc ngày khởi hành cụ thể để thử các phương án khác.",
    changed:
      "Bạn đã thay đổi điều kiện tìm kiếm. Hãy tìm lại trước khi thử phương án khác.",
    loading: "Đang so sánh tour…",
    error: "Không thể so sánh tour. Vui lòng thử lại.",
    retry: "Thử lại",
    apply: "Áp dụng thay đổi",
    summary: "Tour đáp ứng đầy đủ điều kiện",
    newlyEligible: "Tour vừa đáp ứng điều kiện",
    days: "ngày",
  },
} as const;

function higherBudget<T>(search: CompletedSearch<T>) {
  if (search.request.budget === undefined) return null;
  const rate = search.budgetCurrency === "USD" ? search.exchangeRate : 1;
  const amount = Number(search.budgetInput) * 1.1;
  if (rate === null || !Number.isFinite(amount)) return null;

  const input = amount.toFixed(search.budgetCurrency === "USD" ? 2 : 0);
  const vnd = Math.round(Number(input) * rate);
  return Number.isSafeInteger(vnd) && vnd > search.request.budget
    ? { input, vnd }
    : null;
}

export function WhatIf<T>({
  search,
  currentRevision,
  language,
  onApply,
}: {
  search: CompletedSearch<T>;
  currentRevision: number;
  language: "en" | "vi";
  onApply: (preview: Preview<T>) => void;
}) {
  const text = labels[language];
  const [selected, setSelected] = useState<Scenario | null>(null);
  const [preview, setPreview] = useState<Preview<T> | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const controller = useRef<AbortController | null>(null);
  const serial = useRef(0);
  const changed = currentRevision !== search.revision;
  const { request } = search;
  const nextFlex = [0, 3, 7, 15].find(
    (value) => value > (request.flexDays ?? 7),
  );
  const nextBudget = higherBudget(search);
  const scenarios: Scenario[] = [];
  if (
    request.minDays !== undefined &&
    request.maxDays !== undefined &&
    request.maxDays < 15 &&
    (request.minDays > 1 || request.maxDays < 14)
  )
    scenarios.push("duration");
  if (request.travelDate?.length === 10 && nextFlex !== undefined)
    scenarios.push("flexibility");
  if (nextBudget) scenarios.push("budget");

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  async function run(scenario: Scenario) {
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    const turn = ++serial.current;
    setSelected(scenario);
    setPreview(null);
    setState("loading");

    const candidate = { ...request };
    let budgetInput = search.budgetInput;
    if (scenario === "duration") candidate.maxDays = request.maxDays! + 1;
    if (scenario === "flexibility") candidate.flexDays = nextFlex!;
    if (scenario === "budget" && nextBudget) {
      budgetInput = nextBudget.input;
      candidate.budget = nextBudget.vnd;
    }

    try {
      const response = await fetch(recommendationPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(candidate),
        signal: AbortSignal.any([active.signal, AbortSignal.timeout(20_000)]),
      });
      if (!response.ok) throw new Error("Preview failed");
      const result: SearchResults<T> = await response.json();
      if (turn !== serial.current || active.signal.aborted) return;
      setPreview({ request: candidate, results: result, budgetInput });
      setState("idle");
    } catch {
      if (turn !== serial.current || active.signal.aborted) return;
      setState("error");
    }
  }

  const delta = preview
    ? preview.results.strictCount - search.results.strictCount
    : 0;
  const previousMatches = search.results.strictMatches;
  const previewMatches = preview?.results.strictMatches;
  const previousIds = new Set(previousMatches?.map((tour) => tour.id));
  const newlyEligible =
    previousMatches && previewMatches
      ? previewMatches.filter((tour) => !previousIds.has(tour.id)).slice(0, 3)
      : [];
  return (
    <details className={styles.panel} open={search.results.totalCount === 0}>
      <summary className={styles.heading}>{text.title}</summary>
      <div className={styles.body}>
        <p className={styles.intro}>{text.intro}</p>
        {scenarios.length === 0 ? (
          <p className={styles.message}>{text.none}</p>
        ) : (
          <div className={styles.choices} role="group" aria-label={text.title}>
            {scenarios.map((scenario) => (
              <button
                type="button"
                key={scenario}
                className={styles.choice}
                aria-pressed={selected === scenario}
                disabled={changed}
                onClick={() => void run(scenario)}
              >
                {text[scenario]}
                {scenario === "duration"
                  ? ` (${request.maxDays} → ${request.maxDays! + 1})`
                  : scenario === "flexibility"
                    ? ` (±${nextFlex} ${text.days})`
                    : ""}{" "}
                <span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        )}
        {changed && (
          <p className={styles.message} role="status">
            {text.changed}
          </p>
        )}
        {!changed && state === "loading" && (
          <p className={styles.message} role="status">
            {text.loading}
          </p>
        )}
        {!changed && state === "error" && (
          <p className={styles.message} role="alert">
            {text.error}{" "}
            {selected && (
              <button
                type="button"
                className={styles.retry}
                onClick={() => void run(selected)}
              >
                {text.retry}
              </button>
            )}
          </p>
        )}
        {!changed && preview && state === "idle" && (
          <div className={styles.result} aria-live="polite">
            <div>
              <span>{text.summary}</span>
              <p>
                <strong>{search.results.strictCount}</strong>
                <span aria-hidden="true"> → </span>
                <span className={styles.srOnly}>
                  {language === "vi" ? " thay đổi thành " : " changes to "}
                </span>
                <strong>{preview.results.strictCount}</strong>
                <span className={styles.delta}>
                  {delta > 0 ? "+" : ""}
                  {delta}
                </span>
              </p>
            </div>
            <button
              type="button"
              className={styles.apply}
              onClick={() => onApply(preview)}
            >
              {text.apply}
              <span aria-hidden="true">↗</span>
            </button>
            {newlyEligible.length > 0 && (
              <p className={styles.newTours}>
                <strong>{text.newlyEligible}</strong>{" "}
                {newlyEligible.map((tour) => tour.name).join(" · ")}
              </p>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
