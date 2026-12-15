import { Link } from "preact-router/match";
import { contactEmail, legal } from "../config.js";
import { useDocumentTitle } from "../useDocumentTitle.js";

export default function Datenschutz() {
  useDocumentTitle("Datenschutz");

  return (
    <main className="container legal-page">
      <p className="legal-back">
        <Link href="/">← Zurück zur Startseite</Link>
      </p>

      <section className="card">
        <h1>Datenschutzerklärung</h1>
        <p className="legal-meta">Stand: Dezember 2026</p>

        <h2>1. Verantwortliche</h2>
        <p>
          Verantwortlich für die Datenverarbeitung auf dieser Website:
          <br />
          {legal.operatorName}
          <br />
          {legal.operatorStreet}
          <br />
          {legal.operatorZipCity}
          <br />
          E-Mail:{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </p>

        <h2>2. Überblick</h2>
        <p>
          Wir nehmen den Schutz deiner personenbezogenen Daten ernst. Diese
          Website informiert über den Slow Running Club in Karlsruhe. Wir
          betreiben keine Werbe-Tracking-Tools (z. B. Google Analytics) und
          setzen keine Marketing-Cookies ein.
        </p>

        <h2>3. Hosting</h2>
        <p>
          Diese Website wird bei <strong>AWS Amplify</strong> (Amazon Web
          Services EMEA SARL) gehostet. Beim Aufruf der Seite werden technisch
          erforderliche Daten verarbeitet, z. B. IP-Adresse, Datum und Uhrzeit
          des Zugriffs, aufgerufene Seite und Browsertyp — in Server-Logdateien,
          um die Website auszuliefern und abzusichern.
        </p>
        <p>
          Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an
          einem sicheren und stabilen Webangebot).
        </p>
        <p>
          Damit die Startseite abgesagte Läufe anzeigen kann, lädt sie beim
          Aufruf die aktuellen Ausfalltermine von einem Server von Amazon Web
          Services (AWS AppSync) in Frankfurt. Dabei wird technisch deine
          IP-Adresse verarbeitet. Es werden weder Cookies gesetzt noch
          Kennungen gespeichert.
        </p>

        <h2>4. Kontakt per E-Mail</h2>
        <p>
          Wenn du uns per E-Mail kontaktierst, speichern wir die von dir
          übermittelten Daten (z. B. E-Mail-Adresse, Inhalt der Nachricht), um
          deine Anfrage zu bearbeiten. Die Daten geben wir nicht ohne deine
          Einwilligung weiter.
        </p>
        <p>
          Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (vorvertragliche
          Kommunikation) bzw. Art. 6 Abs. 1 lit. f DSGVO (allgemeine Anfragen).
        </p>
        <p>
          Wir löschen E-Mails, sobald sie für den Zweck nicht mehr erforderlich
          sind, spätestens nach Ablauf gesetzlicher Aufbewahrungsfristen.
        </p>

        <h2>5. Login für den Slow Running Squad</h2>
        <p>
          Mitglieder unseres Slow Running Squad können sich unter /squad
          anmelden und in einen Pacer-Plan eintragen, welche Läufe sie als
          Pacer begleiten. Dafür speichern wir E-Mail-Adresse, Vorname, ein
          verschlüsseltes Passwort und die Einträge im Pacer-Plan. Den
          Vornamen sehen nur andere angemeldete Squad-Mitglieder.
        </p>
        <p>
          Die Anmeldung läuft über <strong>Amazon Cognito</strong>, die
          Einträge liegen in einer Datenbank bei{" "}
          <strong>Amazon Web Services</strong> (Amazon Web Services EMEA SARL)
          in Rechenzentren in der EU. E-Mails zur Anmeldung, etwa die Einladung
          oder einen Code bei vergessenem Passwort, verschicken wir über Amazon
          Cognito bzw. Amazon Simple Email Service. Für die Anmeldung speichert dein Browser
          Anmelde-Tokens im lokalen Speicher. Sie sind technisch notwendig und
          werden beim Abmelden gelöscht.
        </p>
        <p>
          Wir nutzen deine E-Mail-Adresse außerdem für Nachrichten rund um deine
          Läufe: Wird ein Lauf abgesagt, für den du eingetragen bist, bekommst du
          eine E-Mail. Auf Wunsch erinnern wir dich am Tag vor deinem Lauf. Das
          ist standardmäßig ausgeschaltet und lässt sich im Pacer-Plan jederzeit
          ändern. Admins bekommen eine E-Mail, wenn kurz vor einem Lauf noch
          eine Gruppe ohne Pacer ist. Wir verschicken diese E-Mails über Amazon
          Simple Email Service.
        </p>
        <p>
          Rechtsgrundlage: Art. 6 Abs. 1 lit. b und f DSGVO (Organisation der
          gemeinsamen Läufe).
        </p>
        <p>
          Einträge im Pacer-Plan und Absagen löschen wir automatisch 30 Tage
          nach dem jeweiligen Lauf. Wenn du nicht mehr im Squad mitmachst,
          löschen wir dein Konto. Eine kurze Nachricht an uns genügt. Alle
          deine Einträge, auch für kommende Läufe, werden dann spätestens am
          nächsten Tag automatisch entfernt.
        </p>

        <h2>6. Links zu Instagram, Strava und Google Maps</h2>
        <p>
          Unsere Website enthält Links zu{" "}
          <strong>Instagram</strong> (Meta), <strong>Strava</strong> und{" "}
          <strong>Google Maps</strong> (für die Route zu unseren Treffpunkten).
          Erst wenn du auf einen Link klickst und die jeweilige Plattform
          besuchst, gelten deren Datenschutzbestimmungen. Auf unserer Website
          selbst werden keine Inhalte dieser Dienste eingebettet.
        </p>
        <p>
          Instagram:{" "}
          <a
            href="https://privacycenter.instagram.com/policy"
            target="_blank"
            rel="noopener noreferrer"
          >
            Datenschutz bei Instagram
          </a>
          <br />
          Strava:{" "}
          <a
            href="https://www.strava.com/legal/privacy"
            target="_blank"
            rel="noopener noreferrer"
          >
            Datenschutz bei Strava
          </a>
          <br />
          Google:{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
          >
            Datenschutz bei Google
          </a>
        </p>

        <h2>7. Cookies</h2>
        <p>
          Diese Website verwendet <strong>keine Cookies</strong> zu Analyse- oder
          Marketingzwecken. Schriftarten liefern wir selbst aus, beim Aufruf der
          Seite wird keine Verbindung zu Google Fonts aufgebaut.
        </p>

        <h2>8. Deine Rechte</h2>
        <p>Du hast gegenüber uns u. a. folgende Rechte:</p>
        <ul className="legal-list">
          <li>Auskunft über deine gespeicherten Daten (Art. 15 DSGVO)</li>
          <li>Berichtigung unrichtiger Daten (Art. 16 DSGVO)</li>
          <li>Löschung (Art. 17 DSGVO)</li>
          <li>Einschränkung der Verarbeitung (Art. 18 DSGVO)</li>
          <li>Widerspruch (Art. 21 DSGVO)</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO)</li>
          <li>
            Beschwerde bei einer Aufsichtsbehörde, z. B. dem Landesbeauftragten
            für den Datenschutz und die Informationsfreiheit Baden-Württemberg
          </li>
        </ul>
        <p>
          Zur Ausübung deiner Rechte genügt eine Nachricht an{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>

        <h2>9. Änderungen</h2>
        <p>
          Wir passen diese Datenschutzerklärung an, wenn sich unsere Website oder
          die Rechtslage ändert. Die jeweils aktuelle Version findest du auf
          dieser Seite.
        </p>
      </section>
    </main>
  );
}
