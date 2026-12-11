"use client";

import Image, { type ImageProps } from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePreferences } from "./preferences";
import styles from "./landing.module.css";

const copy = {
  en: {
    headline: "Find your kind of tour.",
    intro:
      "Compare group prices, departure dates, and itineraries for tours in Vietnam and abroad.",
    find: "Find my tour",
    explore: "Explore destinations",
    bay: "Hạ Long Bay, Vietnam",
    guide: "Choose a place to start a search with that destination selected.",
    choosePlace: "Choose a destination",
    findHere: (place: string) => `Find tours to ${place}`,
    learnTitle: "See why each tour fits",
    learnBody:
      "See which tours meet your plans and where a different date or budget opens up more choices. When you find one you like, confirm the details with the provider.",
    photoInfo: "About these photos",
    photoCredits: "Photographer and license information",
    places: [
      {
        title: "Hạ Long Bay",
        location: "Vietnam",
        description:
          "Limestone islands, quiet coves, and journeys across the bay.",
        imageAlt: "Limestone islands rising above the waters of Hạ Long Bay",
        nightAlt: "Limestone islands in the evening mist over Hạ Long Bay",
      },
      {
        title: "Hội An",
        location: "Vietnam",
        description:
          "Wander past ochre houses and lantern-lit streets in the old town.",
        imageAlt: "Historic buildings in Hội An’s old town",
        nightAlt: "Lantern-lit boats on Hội An’s Thu Bồn River at night",
      },
      {
        title: "Ninh Bình",
        location: "Vietnam",
        description:
          "Follow the river through green valleys and limestone mountains.",
        imageAlt:
          "A river winding through the limestone landscape of Ninh Bình",
        nightAlt: "An illuminated tower reflected in the water in Hoa Lư",
      },
      {
        title: "Paris",
        location: "France",
        description:
          "Discover riverside walks, grand boulevards, and the Eiffel Tower.",
        imageAlt: "The Eiffel Tower seen from the Champ de Mars",
        nightAlt: "Notre-Dame cathedral lit up at night in Paris",
      },
    ],
  },
  vi: {
    headline: "Tìm tour hợp với bạn",
    intro:
      "So sánh giá cho cả đoàn, ngày khởi hành và lịch trình tour trong nước và quốc tế.",
    find: "Tìm tour",
    explore: "Khám phá điểm đến",
    bay: "Vịnh Hạ Long, Việt Nam",
    guide: "Chọn điểm đến để bắt đầu tìm tour.",
    choosePlace: "Chọn điểm đến",
    findHere: (place: string) => `Tìm tour đi ${place}`,
    learnTitle: "Xem vì sao tour phù hợp",
    learnBody:
      "Xem tour nào hợp với kế hoạch của bạn và liệu đổi ngày hay ngân sách có thêm lựa chọn không. Khi tìm được tour ưng ý, hãy xác nhận thông tin với nhà cung cấp.",
    photoInfo: "Thông tin ảnh",
    photoCredits: "Tác giả và giấy phép sử dụng ảnh",
    places: [
      {
        title: "Vịnh Hạ Long",
        location: "Việt Nam",
        description:
          "Những đảo đá vôi, vịnh nhỏ yên bình và hành trình trên mặt nước.",
        imageAlt: "Những đảo đá vôi nhô lên giữa vịnh Hạ Long",
        nightAlt: "Những đảo đá vôi giữa màn sương tối trên vịnh Hạ Long",
      },
      {
        title: "Hội An",
        location: "Việt Nam",
        description:
          "Dạo qua những ngôi nhà vàng và con phố rực rỡ ánh đèn lồng.",
        imageAlt: "Những ngôi nhà cổ ở Hội An",
        nightAlt: "Thuyền thắp đèn lồng trên sông Thu Bồn ở Hội An về đêm",
      },
      {
        title: "Ninh Bình",
        location: "Việt Nam",
        description: "Theo dòng sông qua những thung lũng xanh và núi đá vôi.",
        imageAlt: "Dòng sông uốn quanh các dãy núi đá vôi ở Ninh Bình",
        nightAlt: "Ngọn tháp sáng đèn soi bóng xuống mặt nước ở Hoa Lư",
      },
      {
        title: "Paris",
        location: "Pháp",
        description: "Dạo bước bên bờ sông, trên đại lộ và ngắm tháp Eiffel.",
        imageAlt: "Tháp Eiffel nhìn từ công viên Champ de Mars",
        nightAlt: "Nhà thờ Đức Bà Paris sáng đèn về đêm",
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

type DestinationPhotoProps = Omit<ImageProps, "src" | "loading" | "preload"> & {
  destination: (typeof places)[number]["image"];
  nightAlt: string;
};

function DestinationPhoto({
  destination,
  alt,
  nightAlt,
  ...props
}: DestinationPhotoProps) {
  // The saved theme is set on <html> before hydration. Lazy loading lets
  // the browser fetch only the photo selected by that theme.
  return (
    <>
      <Image
        {...props}
        data-photo="day"
        src={`/destinations/${destination}-day.webp`}
        alt={alt}
      />
      <Image
        {...props}
        data-photo="night"
        src={`/destinations/${destination}-night.webp`}
        alt={nightAlt}
      />
    </>
  );
}

function finderUrl(destination: string, scope = "domestic") {
  return { pathname: "/find", query: { scope, destination } };
}

export default function Home() {
  const { language } = usePreferences();
  const text = copy[language];
  const [selected, setSelected] = useState(0);
  const place = places[selected];
  const label = text.places[selected];

  return (
    <main id="main-content" tabIndex={-1} className={styles.landing}>
      <section className={styles.hero} aria-labelledby="hero-title">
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
        <div className={styles.heroFrame}>
          <DestinationPhoto
            destination={places[0].image}
            alt={text.places[0].imageAlt}
            nightAlt={text.places[0].nightAlt}
            className={styles.heroPhoto}
            fill
            sizes="(min-width: 1440px) 803px, (min-width: 761px) 56vw, 100vw"
            fetchPriority="high"
          />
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
                  <DestinationPhoto
                    destination={item.image}
                    alt=""
                    nightAlt=""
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
            <DestinationPhoto
              destination={place.image}
              alt={label.imageAlt}
              nightAlt={label.nightAlt}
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
                {text.findHere(
                  place.destination === "Pháp" ? label.location : label.title,
                )}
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
