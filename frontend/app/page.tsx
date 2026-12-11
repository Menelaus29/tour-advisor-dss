"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePreferences } from "./preferences";
import styles from "./landing.module.css";

const copy = {
  en: {
    headline: "Find a tour that fits.",
    intro:
      "Compare packaged tours by where you want to go, when you can travel, and what you want to spend.",
    find: "Find my tour",
    explore: "Explore destinations",
    bay: "Hạ Long Bay, Vietnam",
    bayAlt: "Limestone islands rising above the waters of Hạ Long Bay",
    guide: "Choose a place and see where it takes you.",
    choosePlace: "Choose a destination",
    findHere: "Find tours",
    learnTitle: "See why each tour fits",
    learnBody:
      "Set your preferences and compare group prices, departure dates, and destinations at a glance. Each recommendation shows what matches and where there’s room to be flexible.",
    photoInfo: "About these photos",
    photoCredits: "Photographer and license information",
    places: [
      {
        title: "Hạ Long Bay",
        location: "Vietnam",
        description:
          "Limestone islands, quiet coves, and journeys across the bay.",
        imageAlt: "Limestone islands rising above the waters of Hạ Long Bay",
      },
      {
        title: "Hội An",
        location: "Vietnam",
        description:
          "Wander past ochre houses and lantern-lit streets in the old town.",
        imageAlt: "Historic buildings in Hội An’s old town",
      },
      {
        title: "Ninh Bình",
        location: "Vietnam",
        description:
          "Follow the river through green valleys and limestone mountains.",
        imageAlt:
          "A river winding through the limestone landscape of Ninh Bình",
      },
      {
        title: "Paris",
        location: "France",
        description:
          "Discover riverside walks, grand boulevards, and the Eiffel Tower.",
        imageAlt: "The Eiffel Tower and the Paris skyline",
      },
    ],
  },
  vi: {
    headline: "Tìm tour hợp với bạn",
    intro:
      "So sánh các tour trọn gói theo điểm đến, thời gian và ngân sách của bạn.",
    find: "Tìm tour",
    explore: "Khám phá điểm đến",
    bay: "Vịnh Hạ Long, Việt Nam",
    bayAlt: "Những đảo đá vôi nhô lên giữa vịnh Hạ Long",
    guide: "Chọn một nơi bạn muốn khám phá.",
    choosePlace: "Chọn điểm đến",
    findHere: "Tìm tour",
    learnTitle: "Xem vì sao tour phù hợp",
    learnBody:
      "Chọn tiêu chí của bạn rồi so sánh giá cho cả đoàn, ngày khởi hành và các điểm đến. Mỗi gợi ý cho biết tour đáp ứng những tiêu chí nào và bạn có thể linh hoạt ở đâu.",
    photoInfo: "Thông tin ảnh",
    photoCredits: "Tác giả và giấy phép sử dụng ảnh",
    places: [
      {
        title: "Vịnh Hạ Long",
        location: "Việt Nam",
        description:
          "Những đảo đá vôi, vịnh nhỏ yên bình và hành trình trên mặt nước.",
        imageAlt: "Những đảo đá vôi nhô lên giữa vịnh Hạ Long",
      },
      {
        title: "Hội An",
        location: "Việt Nam",
        description:
          "Dạo qua những ngôi nhà vàng và con phố rực rỡ ánh đèn lồng.",
        imageAlt: "Những ngôi nhà cổ ở Hội An",
      },
      {
        title: "Ninh Bình",
        location: "Việt Nam",
        description: "Theo dòng sông qua những thung lũng xanh và núi đá vôi.",
        imageAlt: "Dòng sông uốn quanh các dãy núi đá vôi ở Ninh Bình",
      },
      {
        title: "Paris",
        location: "Pháp",
        description: "Dạo bước bên bờ sông, trên đại lộ và ngắm tháp Eiffel.",
        imageAlt: "Tháp Eiffel và khung cảnh thành phố Paris",
      },
    ],
  },
};

const places = [
  { image: "ha-long", destination: "Hạ Long", scope: "domestic" },
  { image: "hoi-an", destination: "Hội An", scope: "domestic" },
  { image: "ninh-binh", destination: "Ninh Bình", scope: "domestic" },
  { image: "paris", destination: "Pháp", scope: "international" },
] as const;

function finderUrl(destination: string, scope = "domestic") {
  return { pathname: "/find", query: { scope, destination } };
}

export default function Home() {
  const { language } = usePreferences();
  const text = copy[language];
  const [selected, setSelected] = useState(0);
  const heroJourney = useRef<HTMLElement>(null);
  const place = places[selected];
  const label = text.places[selected];

  useEffect(() => {
    const journey = heroJourney.current;
    if (!journey) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;

    function updateProgress() {
      frame = 0;
      const distance = window.innerHeight * 0.3;
      const progress = Math.max(
        0,
        Math.min(1, -journey!.getBoundingClientRect().top / distance),
      );
      journey!.style.setProperty("--frame-inset", `${(1 - progress) * 7}%`);
      journey!.style.setProperty("--frame-edge", `${(1 - progress) * 16}px`);
      journey!.style.setProperty("--frame-border", `${(1 - progress) * 22}px`);
    }

    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(updateProgress);
    }

    function configureMotion() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (motion.matches) {
        journey!.dataset.scrollMotion = "true";
        updateProgress();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
      } else {
        delete journey!.dataset.scrollMotion;
        journey!.style.removeProperty("--frame-inset");
        journey!.style.removeProperty("--frame-edge");
        journey!.style.removeProperty("--frame-border");
      }
    }

    configureMotion();
    motion.addEventListener("change", configureMotion);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      motion.removeEventListener("change", configureMotion);
    };
  }, []);

  return (
    <main id="main-content" tabIndex={-1} className={styles.landing}>
      <section
        ref={heroJourney}
        className={styles.heroJourney}
        aria-labelledby="hero-title"
      >
        <div className={styles.hero}>
          <Image
            src="/destinations/ha-long.webp"
            alt={text.bayAlt}
            className={styles.heroPhoto}
            fill
            sizes="(min-width: 1440px) 1440px, 100vw"
            preload
          />
          <div className={styles.heroBody} data-enter>
            <h1 id="hero-title">{text.headline}</h1>
            <p>{text.intro}</p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/find">
                {text.find}
                <span aria-hidden="true">↗</span>
              </Link>
              <a className={styles.secondary} href="#destinations">
                {text.explore}
                <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
          <Link className={styles.photoLocation} href={finderUrl("Hạ Long")}>
            {text.bay}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      <section
        id="destinations"
        className={styles.destinations}
        aria-labelledby="destinations-title"
      >
        <div className={styles.sectionIntro}>
          <h2 id="destinations-title">{text.explore}</h2>
          <p>{text.guide}</p>
        </div>
        <div className={styles.explorer}>
          <div
            className={styles.placePicker}
            role="group"
            aria-label={text.choosePlace}
          >
            {places.map((item, index) => (
              <button
                key={item.image}
                className={styles.placeChoice}
                type="button"
                aria-pressed={selected === index}
                onClick={() => setSelected(index)}
              >
                <span className={styles.choiceImage}>
                  <Image
                    src={`/destinations/${item.image}.webp`}
                    alt=""
                    fill
                    sizes="96px"
                  />
                </span>
                <span className={styles.choiceText}>
                  <strong>{text.places[index].title}</strong>
                  <span>{text.places[index].location}</span>
                </span>
                <span className={styles.choiceArrow} aria-hidden="true">
                  ↗
                </span>
              </button>
            ))}
          </div>
          <article
            className={styles.feature}
            aria-live="polite"
            aria-atomic="true"
          >
            <Image
              src={`/destinations/${place.image}.webp`}
              alt={label.imageAlt}
              fill
              className={styles.featureImage}
              sizes="(max-width: 760px) 95vw, 66vw"
            />
            <div className={styles.featureContent}>
              <p className={styles.featureLocation}>{label.location}</p>
              <h3>{label.title}</h3>
              <p className={styles.featureDescription}>{label.description}</p>
              <Link
                className={styles.featureLink}
                href={finderUrl(place.destination, place.scope)}
              >
                {text.findHere}
                <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </article>
        </div>
        <details className={styles.photoInfo}>
          <summary>{text.photoInfo}</summary>
          <a href="/destinations/CREDITS.md">{text.photoCredits} ↗</a>
        </details>
      </section>

      <section className={styles.closing} aria-labelledby="how-title">
        <h2 id="how-title">{text.learnTitle}</h2>
        <p>{text.learnBody}</p>
        <Link className={styles.primary} href="/find">
          {text.find}
          <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </main>
  );
}
