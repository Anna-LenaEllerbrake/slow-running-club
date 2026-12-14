import { useEffect } from "preact/hooks";
import {
  contactEmail,
  contactName,
  instagramHandle,
  instagramUrl,
} from "../config.js";
import { useCancellations } from "../cancellations.js";
import { buildRunEventSchema, nextRun, upcomingCancellations } from "../eventSchema.js";
import FaqList from "../FaqList.jsx";
import { faqItems } from "../faq.js";
import InstagramIcon from "../InstagramIcon.jsx";
import PhotoSlot from "../PhotoSlot.jsx";
import { galleryPhotos, heroPhoto } from "../photos.js";
import { runs } from "../runs.js";

const steps = [
  {
    title: "Einfach kommen",
    text: "Keine Anmeldung, kein Beitrag. Sei ein paar Minuten vor dem Start am Treffpunkt.",
  },
  {
    title: "Kurz Hallo sagen",
    text: "Wir stellen uns vor, erklären die Strecke, und du suchst dir deine Gruppe aus.",
  },
  {
    title: "Zusammen laufen",
    text: "In einem Tempo, bei dem man noch reden kann. Pausen sind erlaubt, abgehängt wird niemand.",
  },
];

const values = [
  {
    title: "Reden statt keuchen",
    text: "Wir laufen so, dass Unterhaltungen möglich bleiben. Das ist eigentlich schon das ganze Geheimnis.",
  },
  {
    title: "Dranbleiben statt durchziehen",
    text: "Lockeres Laufen hält länger. Lieber jede Woche ein bisschen als einmal zu viel.",
  },
  {
    title: "Niemand bleibt zurück",
    text: "Wir laufen zusammen los und kommen zusammen an. Wer langsamer wird, ist trotzdem dabei.",
  },
];

function useJsonLd(id, data) {
  const json = JSON.stringify(data);
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.textContent = json;
    document.head.appendChild(script);
    return () => script.remove();
  }, [json]);
}

export default function Home() {
  // Absagen kommen aus der Datenbank und sind nach dem ersten Rendern da.
  const cancellations = useCancellations();
  const upcoming = nextRun(new Date(), cancellations);

  // Weitergeleitete alte Links (z. B. /faq → /#faq) landen sonst ganz oben.
  useEffect(() => {
    if (!location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  useJsonLd("events-jsonld", {
    "@context": "https://schema.org",
    "@graph": buildRunEventSchema(new Date(), cancellations),
  });
  useJsonLd("faq-jsonld", {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  });

  return (
    <main>
      <header className="hero">
        <div className="container hero-inner">
          <img
            className="logo"
            src="/logo.svg"
            alt="Slow Running Club Karlsruhe"
          />
          <h1>
            Wir laufen langsam.
            <br />
            Mit Absicht.
          </h1>
          <p className="hero-lead">
            Eine offene Laufgruppe in Karlsruhe. Ohne Tempodruck, ohne
            Anmeldung, ohne Vereinskram. Einfach vorbeikommen.
          </p>
          <a className="next-run" href="#laeufe">
            <span className="next-run-label">Nächster Lauf</span>
            <span>
              {upcoming.dayLabel}, {upcoming.run.timeLabel} ·{" "}
              {upcoming.run.meetingPoint}
            </span>
          </a>
        </div>
        <div className="container container-wide">
          <PhotoSlot {...heroPhoto} aspect="16 / 9" className="hero-photo" />
        </div>
      </header>

      <section className="section" id="so-laeufts">
        <div className="container">
          <p className="eyebrow">Zum ersten Mal dabei?</p>
          <h2>So läuft dein erster Lauf</h2>
          <ol className="steps">
            {steps.map((step) => (
              <li key={step.title} className="step">
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="aside">
            Allein kommen ist völlig normal. Viele von uns haben genau so
            angefangen.
          </p>
        </div>
      </section>

      <section className="section section-pink" id="laeufe">
        <div className="container">
          <p className="eyebrow">Wann &amp; wo</p>
          <h2>Zweimal die Woche</h2>
          <div className="runs">
            {runs.map((run) => (
              <article key={run.id} className="run">
                <p className="run-when">
                  {run.dayLabel}, {run.timeLabel}
                </p>
                <h3>{run.title}</h3>
                <p className="run-place">{run.meetingPoint}</p>
                {upcomingCancellations(cancellations, run.id).map((c) => (
                  <p key={c.date} className="run-cancelled">
                    Fällt aus am {c.label}
                    {c.reason && ` (${c.reason})`}
                  </p>
                ))}
                <ul className="run-groups">
                  {run.groups.map((group) => (
                    <li key={group.name}>
                      <strong>{group.name}</strong>
                      <span>
                        {group.distance} · {group.pace}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="run-note">{run.note}</p>
                <a
                  className="button button-outline"
                  href={run.routeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Route öffnen
                </a>
              </article>
            ))}
          </div>
          <p className="aside">
            Fällt ein Lauf aus, steht es auf{" "}
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            .
          </p>
        </div>
      </section>

      <section className="section section-dark" id="warum">
        <div className="container">
          <p className="eyebrow">Warum langsam?</p>
          <h2>Weil Laufen sich gut anfühlen darf.</h2>
          <div className="values">
            {values.map((value) => (
              <div key={value.title} className="value">
                <h3>{value.title}</h3>
                <p>{value.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="impressionen">
        <div className="container container-wide">
          <div className="gallery">
            {galleryPhotos.map((photo) => (
              <PhotoSlot key={photo.id} {...photo} aspect="1 / 1" />
            ))}
          </div>
          <p className="gallery-link">
            <a
              className="button"
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon />
              <span>Mehr auf @{instagramHandle}</span>
            </a>
          </p>
        </div>
      </section>

      <section className="section section-pink" id="faq">
        <div className="container container-narrow">
          <p className="eyebrow">FAQ</p>
          <h2>Noch Fragen?</h2>
          <FaqList items={faqItems} />
        </div>
      </section>

      <section className="section" id="kontakt">
        <div className="container container-narrow contact">
          <img
            className="contact-avatar"
            src="/anna.png"
            alt={`${contactName} vom Slow Running Club`}
            width="96"
            height="96"
          />
          <h2>Sag Hallo</h2>
          <p>
            Du hast vor deinem ersten Lauf noch eine Frage? Schreib uns, wir
            antworten gern.
          </p>
          <div className="contact-buttons">
            <a
              className="button"
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon />
              <span>Nachricht auf Instagram</span>
            </a>
            <a className="button button-outline" href={`mailto:${contactEmail}`}>
              Mail an {contactName}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
