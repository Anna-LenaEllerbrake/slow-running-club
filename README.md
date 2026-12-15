# Slow Running Club Website

Schlankes Setup mit `Preact + Vite` für `slowrunningclub.de` und einfachem Deployment via AWS Amplify.

## Warum dieses Setup?

- **Lean:** Sehr kleines Frontend mit wenigen Dateien.
- **Schnell:** Vite entwickelt und baut schnell.
- **Einfach deploybar:** Jeder Push auf `main` kann automatisch live gehen.

## Voraussetzungen lokal

- Node.js 20+ (inkl. npm)

Hinweis: In deiner aktuellen Agent-Umgebung war `npm` nicht verfügbar. Lokal auf deinem Rechner bitte einmal Node installieren, dann:

```bash
npm install
npm run dev
```

## Lokale Entwicklung

- `npm run dev` startet den Dev-Server
- `npm run build` erzeugt den Build in `dist/`
- `npm run preview` zeigt den gebauten Stand lokal an

## Deployment-Flow (AWS Amplify + Route 53)

1. Repository nach GitHub pushen.
2. In AWS Console zu **Amplify Hosting** gehen.
3. **Deploy an app** → **GitHub** verbinden.
4. Repository + Branch `main` wählen.
5. Build-Einstellungen übernehmen (`amplify.yml` wird automatisch erkannt).
6. Unter **Domain management** die Domain `slowrunningclub.de` verbinden.
7. SSL-Zertifikat wird automatisch ausgestellt.

Ab dann ist der Ablauf:

- Ändern
- Committen
- Push auf `main`
- Amplify deployed automatisch

## Pacer-Plan (`/squad`)

Squad-Mitglieder melden sich unter `slowrunningclub.de/squad` an und tragen sich als Pacer für die Gruppen der nächsten 8 Wochen ein. Pro Gruppe können sich mehrere Pacer eintragen, jede Person einmal. Die Termine kommen automatisch aus `src/runs.js`.

Das Backend liegt in `amplify/` (Amplify Gen 2): Login über Amazon Cognito, Einträge in DynamoDB. Amplify baut es bei jedem Push mit (`backend`-Phase in `amplify.yml`).

### Benachrichtigungen

Alle Mails kommen von squad@slowrunningclub.de über Amazon SES. Die Vorlagen stehen in `amplify/shared/notification-emails.ts`, das gemeinsame Layout in `amplify/shared/email-layout.ts`.

- **Erinnerung:** Jeden Morgen um 9 Uhr bekommen Pacer, die für morgen eingetragen sind, eine Erinnerung. Das ist standardmäßig aus. Jede Person schaltet es im Pacer-Plan unter „Einstellungen“ ein.
- **Gruppe ohne Pacer:** Ebenfalls um 9 Uhr bekommen alle Mitglieder der Gruppe ADMINS eine Mail, wenn morgen oder übermorgen eine Gruppe keinen Pacer hat.
- **Absage:** Sagt ein Admin einen Lauf ab, bekommen alle dafür Eingetragenen sofort eine Mail. Wird die Absage zurückgenommen, bekommen sie die Nachricht, dass der Lauf doch stattfindet.

Die tägliche Funktion steht in `amplify/functions/daily-notifications`, die für Absagen in `amplify/functions/cancellation-notifications`. Ihre Protokolle findest du in der AWS-Konsole unter CloudWatch → Protokollgruppen.

### Aufbewahrung und Löschen

Die tägliche Funktion räumt jeden Morgen nach dem Versand der Mails auf:

- Einträge und Absagen werden 30 Tage nach dem Lauf gelöscht. Die Frist steht als `RETENTION_DAYS` in `amplify/functions/daily-notifications/handler.ts`.
- Wird ein Konto in Cognito gelöscht, verschwinden am nächsten Morgen auch alle Einträge der Person, auch für kommende Läufe. Deaktivierte Konten bleiben unberührt.

Wer aufhört: Konto unter Authentication → User management löschen. Mehr ist nicht nötig.

### Ausfalltermine

Admins sagen einen Lauf im Pacer-Plan über „Lauf absagen“ an der jeweiligen Terminkarte ab, optional mit Grund. Über „Absage zurücknehmen“ findet er wieder statt. Die Absagen liegen in der Datenbank (Modell `RunCancellation`) und wirken sofort ohne Deployment:

- Die Startseite überspringt den Termin beim „Nächsten Lauf“, und die Laufkarte zeigt die Absage 4 Wochen vorher.
- Im Pacer-Plan ist der Termin als „Fällt aus“ markiert, Eintragen ist dort nicht möglich. Admins sehen, wer eingetragen war.

Die Startseite liest die Absagen ohne Login über einen öffentlichen API-Schlüssel, der nur Lesezugriff auf die Absagen hat. Er gilt 365 Tage und wird bei jedem Deployment neu verlängert. Wird die Seite länger als ein Jahr nicht neu gebaut, zeigt die Startseite keine Absagen mehr an. Dann einfach einen Build in Amplify neu starten.

### Einmalig einrichten

1. In IAM eine Rolle für den AWS-Service Amplify mit dem Anwendungsfall „Amplify - Backend Deployment“ anlegen. Sie bekommt automatisch `AdministratorAccess-Amplify`. Zusätzlich `AmplifyBackendDeployFullAccess` anfügen, sonst scheitert das Deployment mit „not authorized to perform: ssm:GetParameter“. Dann die Rolle in der Amplify-Konsole unter **App-Einstellungen → IAM-Rollen** als Servicerolle auswählen.
2. Das Konto einmalig für das AWS CDK vorbereiten. Dazu in der AWS-Konsole mit der Region Frankfurt die CloudShell öffnen und `npx -y aws-cdk@latest bootstrap aws://<KONTO-ID>/eu-central-1` ausführen. Sonst scheitert das Deployment mit „BootstrapNotDetectedError“.
3. Branch pushen. Nach dem Deployment gibt es einen Cognito-Userpool und eine Datenbank.
4. In der Amplify-Konsole unter **Authentication → User management** dich selbst anlegen und in die Gruppe `ADMINS` aufnehmen. Admins dürfen auch Einträge anderer austragen.

### Neue Squad-Mitglieder einladen

Admins laden neue Leute direkt im Pacer-Plan ein: Unter „Neue Leute einladen“ E-Mail-Adresse und optional den Vornamen eintragen. Die Person bekommt eine Einladung mit vorläufigem Passwort und legt beim ersten Login ein eigenes fest. Ist sie schon eingeladen, hat sich aber noch nicht angemeldet (das vorläufige Passwort gilt 7 Tage), wird die Einladung erneut verschickt. Wer schon einen Zugang hat, bekommt nichts.

Die Funktion dahinter steht in `amplify/functions/invite-member`. Nur Mitglieder der Gruppe ADMINS dürfen sie aufrufen. Wer Admin wird, legst du weiterhin in der Amplify-Konsole unter Authentication → User management → Gruppen fest.

### Login-Mails

Text und Layout der Einladung und des Codes für „Passwort vergessen“ stehen in `amplify/auth/emails.ts`.

Die Mails kommen von squad@slowrunningclub.de über Amazon SES. So wurde der Absender eingerichtet:

1. In der AWS-Konsole mit Region Frankfurt **Amazon SES → Identitäten → Identität erstellen** öffnen. „Domain“ wählen, `slowrunningclub.de` eintragen, Easy DKIM aktiv lassen und „DNS-Einträge in Route 53 veröffentlichen“ anhaken.
2. Warten, bis die Identität als „Verifiziert“ angezeigt wird. Das dauert meist einige Minuten bis wenige Stunden.
3. Unter **SES → Kontodashboard** Produktionszugriff anfordern. Als Art „Transaktional“ wählen und kurz beschreiben, dass nur Login-Mails an eingeladene Vereinsmitglieder verschickt werden. In der Sandbox gehen Mails nur an einzeln bestätigte Adressen.
4. In `amplify/backend.ts` den Schalter `OWN_EMAIL_SENDER` auf `true` setzen und pushen.

### Zwei-Faktor-Anmeldung

Jedes Squad-Mitglied kann unter dem Pacer-Plan im Abschnitt „Sicherheit“ eine Authenticator-App einrichten. Das ist freiwillig. Für Admin-Konten wird es dringend empfohlen. Wer das Handy verliert, kann die Zwei-Faktor-Anmeldung nicht selbst zurücksetzen. In der AWS-Konsole unter Cognito → Benutzer lässt sie sich für die Person ausschalten.

### Lokal testen

```bash
npx ampx sandbox   # eigenes Test-Backend, schreibt amplify_outputs.json
npm run dev
```

Ohne `amplify_outputs.json` baut die Seite trotzdem, `/squad` zeigt dann nur einen Hinweis.

## Sicherheits-Header

`customHttp.yml` legt für alle Seiten Sicherheits-Header fest, darunter eine Content-Security-Policy. Sie erlaubt nur eigene Skripte, Styles, Bilder und Schriften sowie Verbindungen zu Cognito und AppSync in Frankfurt. Wer externe Inhalte einbindet, zum Beispiel eine eingebettete Karte oder ein Analyse-Skript, muss die Adresse dort freigeben. Sonst blockiert der Browser sie.

## Nächste sinnvolle Schritte

- Impressum und Datenschutz als eigene Seite
- Optional Routing mit `preact-router`
- Kontaktformular statt reinem `mailto` Link
