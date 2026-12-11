"use client";

import Image from "next/image";
import Link from "next/link";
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
    guide: "Choose a destination to start your search.",
    learnTitle: "See why each tour fits",
    learnBody:
      "Set your preferences and compare group prices, departure dates, and destinations at a glance. Each recommendation shows what matches and where there’s room to be flexible.",
    credits: "Photo credits",
    places: [
      {
        title: "Hội An",
        location: "Vietnam",
        imageAlt: "Historic buildings in Hội An’s old town",
      },
      {
        title: "Ninh Bình",
        location: "Vietnam",
        imageAlt:
          "A river winding through the limestone landscape of Ninh Bình",
      },
      {
        title: "Paris",
        location: "France",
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
    guide: "Chọn một điểm đến để bắt đầu tìm tour.",
    learnTitle: "Xem vì sao tour phù hợp",
    learnBody:
      "Chọn tiêu chí của bạn rồi so sánh giá cho cả đoàn, ngày khởi hành và các điểm đến. Mỗi gợi ý cho biết tour đáp ứng những tiêu chí nào và bạn có thể linh hoạt ở đâu.",
    credits: "Nguồn ảnh",
    places: [
      {
        title: "Hội An",
        location: "Việt Nam",
        imageAlt: "Những ngôi nhà cổ ở Hội An",
      },
      {
        title: "Ninh Bình",
        location: "Việt Nam",
        imageAlt: "Dòng sông uốn quanh các dãy núi đá vôi ở Ninh Bình",
      },
      {
        title: "Paris",
        location: "Pháp",
        imageAlt: "Tháp Eiffel và khung cảnh thành phố Paris",
      },
    ],
  },
};

const places = [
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

  return (
    <>
      <main id="main-content" tabIndex={-1} className={styles.landing}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <Image
            src="/destinations/ha-long.webp"
            alt={text.bayAlt}
            className={styles.heroPhoto}
            fill
            sizes="(min-width: 1472px) 1376px, 100vw"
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
        </section>

        <section
          id="destinations"
          className={styles.destinations}
          aria-labelledby="destinations-title"
          data-moment="photo"
        >
          <div className={styles.sectionIntro}>
            <h2 id="destinations-title">{text.explore}</h2>
            <p>{text.guide}</p>
          </div>
          <ul className={styles.photoGrid}>
            {places.map((place, index) => {
              const label = text.places[index];
              return (
                <li key={place.image}>
                  <Link
                    className={styles.placeCard}
                    href={finderUrl(place.destination, place.scope)}
                  >
                    <Image
                      src={`/destinations/${place.image}.webp`}
                      alt={label.imageAlt}
                      fill
                      sizes="(max-width: 660px) 95vw, (max-width: 1050px) 34vw, 450px"
                    />
                    <div className={styles.placeDescription}>
                      <div>
                        <span>{label.location}</span>
                        <h3>{label.title}</h3>
                      </div>
                      <span className={styles.cardArrow} aria-hidden="true">
                        ↗
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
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
      <footer className={styles.footer}>
        <Link className={styles.footerBrand} href="/">
          Tour Advisor
        </Link>
        <a href="/destinations/CREDITS.md">{text.credits}</a>
      </footer>
    </>
  );
}
