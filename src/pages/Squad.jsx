import { Link } from "preact-router/match";
import { useEffect, useMemo, useState } from "preact/hooks";
import {
  confirmResetPassword,
  confirmSignIn,
  fetchAuthSession,
  fetchMFAPreference,
  fetchUserAttributes,
  getCurrentUser,
  resetPassword,
  setUpTOTP,
  signIn,
  signOut,
  updateMFAPreference,
  updateUserAttributes,
  verifyTOTPSetup,
} from "aws-amplify/auth";
import { generateClient } from "aws-amplify/data";
import { renderSVG } from "uqr";
import { backendReady } from "../amplify.js";
import { contactEmail } from "../config.js";
import { ROSTER_WEEKS, todayInBerlin, upcomingRunDates } from "../roster.js";
import { useDocumentTitle } from "../useDocumentTitle.js";

const PASSWORD_HINT =
  "Mindestens 8 Zeichen mit Groß- und Kleinbuchstaben, einer Zahl und einem Sonderzeichen.";

function errorText(error) {
  switch (error?.name) {
    case "NotAuthorizedException":
    case "UserNotFoundException":
      return "E-Mail oder Passwort stimmt nicht.";
    case "InvalidPasswordException":
      return `Das Passwort ist zu einfach. ${PASSWORD_HINT}`;
    case "CodeMismatchException":
      return "Der Code stimmt nicht.";
    case "ExpiredCodeException":
      return "Der Code ist abgelaufen. Fordere bitte einen neuen an.";
    case "LimitExceededException":
    case "TooManyRequestsException":
      return "Zu viele Versuche. Bitte warte kurz und probier es dann noch mal.";
    default:
      return error?.message || "Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.";
  }
}

/** Verhindert, dass Suchmaschinen den Squad-Bereich indexieren. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

export default function Squad() {
  useDocumentTitle("Squad-Dienstplan");
  useNoIndex();

  // null = wird geprüft, false = abgemeldet, sonst Objekt mit Infos zur Person
  const [user, setUser] = useState(null);

  async function loadUser() {
    try {
      const { userId } = await getCurrentUser();
      const [attributes, session] = await Promise.all([
        fetchUserAttributes(),
        fetchAuthSession(),
      ]);
      const groups = session.tokens?.accessToken?.payload["cognito:groups"] ?? [];
      setUser({
        userId,
        email: attributes.email,
        name: attributes.given_name ?? "",
        isAdmin: groups.includes("ADMINS"),
      });
    } catch {
      setUser(false);
    }
  }

  useEffect(() => {
    if (backendReady) loadUser();
  }, []);

  async function handleSignOut() {
    await signOut();
    setUser(false);
  }

  let content;
  if (!backendReady) {
    content = (
      <p>
        Der Dienstplan ist noch nicht eingerichtet. Das Backend fehlt
        (amplify_outputs.json).
      </p>
    );
  } else if (user === null) {
    content = <p>Lädt …</p>;
  } else if (user === false) {
    content = <LoginForm onSignedIn={loadUser} />;
  } else if (!user.name) {
    content = <NameForm onSaved={loadUser} />;
  } else {
    content = <Roster user={user} onSignOut={handleSignOut} />;
  }

  return (
    <main className="container squad-page">
      <p className="legal-back">
        <Link href="/">← Zurück zur Startseite</Link>
      </p>
      <p className="eyebrow">Slow Running Squad</p>
      <h1>Pacer-Dienstplan</h1>
      {content}
    </main>
  );
}

function LoginForm({ onSignedIn }) {
  // signIn | newPassword | totp | forgot | reset
  const [step, setStep] = useState("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await action();
    } catch (e) {
      if (e?.name === "UserAlreadyAuthenticatedException") onSignedIn();
      else setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function handleNextStep(result) {
    if (result.isSignedIn) {
      onSignedIn();
    } else if (
      result.nextStep?.signInStep === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED"
    ) {
      setPassword("");
      setStep("newPassword");
    } else if (result.nextStep?.signInStep === "CONFIRM_SIGN_IN_WITH_TOTP_CODE") {
      setCode("");
      setStep("totp");
    } else if (result.nextStep?.signInStep === "RESET_PASSWORD") {
      setStep("forgot");
    } else {
      setError("Dieser Login-Schritt wird hier nicht unterstützt. Melde dich bitte bei Anna.");
    }
  }

  function submit(event) {
    event.preventDefault();
    if (step === "signIn") {
      run(async () => handleNextStep(await signIn({ username: email.trim(), password })));
    } else if (step === "newPassword") {
      run(async () => handleNextStep(await confirmSignIn({ challengeResponse: password })));
    } else if (step === "totp") {
      run(async () => {
        try {
          handleNextStep(await confirmSignIn({ challengeResponse: code.replace(/\s/g, "") }));
        } catch (e) {
          // Die Anmeldesitzung gilt nur wenige Minuten.
          if (e?.name !== "NotAuthorizedException") throw e;
          setStep("signIn");
          setPassword("");
          setError("Die Anmeldung ist abgelaufen. Bitte melde dich noch einmal an.");
        }
      });
    } else if (step === "forgot") {
      run(async () => {
        await resetPassword({ username: email.trim() });
        setStep("reset");
        setPassword("");
        setInfo("Wir haben dir einen Code per E-Mail geschickt.");
      });
    } else if (step === "reset") {
      run(async () => {
        await confirmResetPassword({
          username: email.trim(),
          confirmationCode: code.trim(),
          newPassword: password,
        });
        handleNextStep(await signIn({ username: email.trim(), password }));
      });
    }
  }

  const titles = {
    signIn: "Anmelden",
    newPassword: "Eigenes Passwort festlegen",
    totp: "Code aus der App",
    forgot: "Passwort vergessen",
    reset: "Neues Passwort festlegen",
  };

  return (
    <form className="card squad-form" onSubmit={submit}>
      <h2>{titles[step]}</h2>
      {step === "signIn" && (
        <p>
          Der Dienstplan ist nur für den Squad. Du möchtest auch Läufe begleiten?
          Schreib uns an <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      )}
      {step === "newPassword" && (
        <p>Schön, dass du dabei bist! Leg jetzt bitte ein eigenes Passwort fest.</p>
      )}

      {(step === "signIn" || step === "forgot") && (
        <label>
          E-Mail
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onInput={(e) => setEmail(e.currentTarget.value)}
          />
        </label>
      )}
      {step === "totp" && (
        <label>
          6-stelliger Code aus deiner Authenticator-App
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            required
            autoFocus
            value={code}
            onInput={(e) => setCode(e.currentTarget.value)}
          />
        </label>
      )}
      {step === "reset" && (
        <label>
          Code aus der E-Mail
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onInput={(e) => setCode(e.currentTarget.value)}
          />
        </label>
      )}
      {step !== "forgot" && step !== "totp" && (
        <label>
          {step === "signIn" ? "Passwort" : "Neues Passwort"}
          <input
            type="password"
            autoComplete={step === "signIn" ? "current-password" : "new-password"}
            required
            value={password}
            onInput={(e) => setPassword(e.currentTarget.value)}
          />
          {step !== "signIn" && <small>{PASSWORD_HINT}</small>}
        </label>
      )}

      {error && <p className="squad-error" role="alert">{error}</p>}
      {info && <p className="squad-info">{info}</p>}

      <div className="squad-form-actions">
        <button className="button" type="submit" disabled={busy}>
          {busy
            ? "Einen Moment …"
            : { signIn: "Anmelden", totp: "Bestätigen", forgot: "Code schicken" }[step] ??
              "Speichern"}
        </button>
        {step === "signIn" ? (
          <button type="button" className="link-button" onClick={() => setStep("forgot")}>
            Passwort vergessen?
          </button>
        ) : (
          <button type="button" className="link-button" onClick={() => setStep("signIn")}>
            Zurück zum Login
          </button>
        )}
      </div>
    </form>
  );
}

function NameForm({ onSaved }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await updateUserAttributes({ userAttributes: { given_name: name.trim() } });
      await onSaved();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <form className="card squad-form" onSubmit={submit}>
      <h2>Wie heißt du?</h2>
      <p>Dein Name steht im Dienstplan bei den Läufen, die du begleitest.</p>
      <label>
        Vorname
        <input
          autoComplete="given-name"
          required
          maxLength={40}
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
      </label>
      {error && <p className="squad-error" role="alert">{error}</p>}
      <div className="squad-form-actions">
        <button className="button" type="submit" disabled={busy || !name.trim()}>
          Speichern
        </button>
      </div>
    </form>
  );
}

function Roster({ user, onSignOut }) {
  const client = useMemo(() => generateClient(), []);
  const runDates = useMemo(() => upcomingRunDates(), []);
  const [shifts, setShifts] = useState(null); // Map slotId -> Eintrag
  const [error, setError] = useState("");
  const [busySlot, setBusySlot] = useState(null);
  const [onlyOpen, setOnlyOpen] = useState(false);

  async function loadShifts() {
    const today = todayInBerlin();
    const all = [];
    let nextToken = null;
    do {
      const result = await client.models.PacerShift.list({
        filter: { date: { ge: today } },
        limit: 1000,
        nextToken,
      });
      if (result.errors?.length) throw new Error(result.errors[0].message);
      all.push(...result.data);
      nextToken = result.nextToken;
    } while (nextToken);
    setShifts(new Map(all.map((shift) => [shift.slotId, shift])));
  }

  useEffect(() => {
    loadShifts().catch(() =>
      setError("Der Dienstplan konnte nicht geladen werden. Lade die Seite bitte neu.")
    );
  }, []);

  const isMine = (shift) => shift?.owner?.startsWith(user.userId);

  async function claim(runDate, slot) {
    setBusySlot(slot.id);
    setError("");
    try {
      const result = await client.models.PacerShift.create({
        slotId: slot.id,
        date: runDate.date,
        runId: runDate.run.id,
        group: slot.group.name,
        pacerName: user.name,
      });
      if (result.errors?.length) {
        const taken = result.errors.some((e) =>
          String(e.errorType).includes("ConditionalCheckFailed")
        );
        setError(
          taken
            ? "Da war jemand schneller. Der Platz ist schon vergeben."
            : "Das Eintragen hat nicht geklappt. Bitte versuch es noch einmal."
        );
      }
      await loadShifts();
    } catch {
      setError("Das Eintragen hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      setBusySlot(null);
    }
  }

  async function release(shift) {
    const other = !isMine(shift);
    if (other && !confirm(`${shift.pacerName} wirklich aus diesem Termin austragen?`)) return;
    setBusySlot(shift.slotId);
    setError("");
    try {
      const result = await client.models.PacerShift.delete({ slotId: shift.slotId });
      if (result.errors?.length) throw new Error(result.errors[0].message);
      await loadShifts();
    } catch {
      setError("Das Austragen hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      setBusySlot(null);
    }
  }

  const allSlots = runDates.flatMap((d) => d.slots);
  const openCount = shifts ? allSlots.filter((s) => !shifts.has(s.id)).length : 0;
  const myCount = shifts ? [...shifts.values()].filter(isMine).length : 0;
  const visibleDates = onlyOpen && shifts
    ? runDates.filter((d) => d.slots.some((s) => !shifts.has(s.id)))
    : runDates;

  return (
    <>
      <div className="squad-bar">
        <p>
          Hallo {user.name}!{" "}
          {shifts && (
            <>
              Du begleitest {myCount === 1 ? "einen Lauf" : `${myCount} Läufe`}.{" "}
              {openCount === 0
                ? `In den nächsten ${ROSTER_WEEKS} Wochen sind alle Plätze besetzt.`
                : `In den nächsten ${ROSTER_WEEKS} Wochen ${openCount === 1 ? "ist noch 1 Platz" : `sind noch ${openCount} Plätze`} frei.`}
            </>
          )}
        </p>
        <div className="squad-bar-actions">
          <label className="squad-toggle">
            <input
              type="checkbox"
              checked={onlyOpen}
              onChange={(e) => setOnlyOpen(e.currentTarget.checked)}
            />
            Nur offene Plätze
          </label>
          <button type="button" className="link-button" onClick={onSignOut}>
            Abmelden
          </button>
        </div>
      </div>

      {error && <p className="squad-error" role="alert">{error}</p>}
      {!shifts && !error && <p>Dienstplan lädt …</p>}

      {shifts && (
        <div className="roster">
          {visibleDates.map((runDate) => (
            <section className="card roster-day" key={runDate.key}>
              <h2>
                {runDate.label} <span>· {runDate.run.title}</span>
              </h2>
              <p className="roster-meta">
                {runDate.run.timeLabel} · {runDate.run.meetingPoint}
              </p>
              <ul className="roster-slots">
                {runDate.slots.map((slot) => {
                  const shift = shifts.get(slot.id);
                  const mine = isMine(shift);
                  const busy = busySlot === slot.id;
                  return (
                    <li
                      key={slot.id}
                      className={`roster-slot${shift ? "" : " roster-slot-open"}${mine ? " roster-slot-mine" : ""}`}
                    >
                      <div>
                        <strong>{slot.group.name}</strong>
                        <span>
                          {slot.group.distance} · {slot.group.pace}
                        </span>
                      </div>
                      <div className="roster-slot-action">
                        {!shift && (
                          <button
                            type="button"
                            className="button button-small"
                            disabled={busy}
                            onClick={() => claim(runDate, slot)}
                          >
                            Ich pace
                          </button>
                        )}
                        {shift && (
                          <span className="roster-pacer">
                            {mine ? "Du" : shift.pacerName}
                          </span>
                        )}
                        {shift && (mine || user.isAdmin) && (
                          <button
                            type="button"
                            className="link-button"
                            disabled={busy}
                            onClick={() => release(shift)}
                          >
                            Austragen
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {visibleDates.length === 0 && <p>Alle Plätze sind besetzt. Danke euch!</p>}
        </div>
      )}

      <SecuritySettings user={user} />
    </>
  );
}

/** Freiwillige Zwei-Faktor-Anmeldung mit einer Authenticator-App (TOTP). */
function SecuritySettings({ user }) {
  // null = wird geprüft, sonst true/false
  const [enabled, setEnabled] = useState(null);
  const [setup, setSetup] = useState(null); // { qr, secret }
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchMFAPreference()
      .then((pref) => setEnabled(Boolean(pref.enabled?.includes("TOTP"))))
      .catch(() => setEnabled(false));
  }, []);

  async function run(action) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () =>
    run(async () => {
      const details = await setUpTOTP();
      const uri = details.getSetupUri("Slow Running Club", user.email).toString();
      const svg = renderSVG(uri, { whiteColor: "#ffffff", blackColor: "#000000" });
      setSetup({
        qr: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        secret: details.sharedSecret,
      });
      setCode("");
    });

  const finishSetup = (event) => {
    event.preventDefault();
    run(async () => {
      await verifyTOTPSetup({ code: code.replace(/\s/g, "") });
      await updateMFAPreference({ totp: "PREFERRED" });
      setSetup(null);
      setEnabled(true);
      setInfo("Fertig! Ab jetzt fragen wir beim Login nach dem Code aus deiner App.");
    });
  };

  const disable = () => {
    if (!confirm("Zwei-Faktor-Anmeldung wirklich ausschalten?")) return;
    run(async () => {
      await updateMFAPreference({ totp: "DISABLED" });
      setEnabled(false);
      setInfo("Die Zwei-Faktor-Anmeldung ist ausgeschaltet.");
    });
  };

  return (
    <section className="card squad-security">
      <h2>Sicherheit</h2>
      {enabled === null && <p>Lädt …</p>}

      {enabled === true && (
        <>
          <p>
            <strong>Zwei-Faktor-Anmeldung ist an.</strong> Beim Login brauchst
            du zusätzlich den Code aus deiner Authenticator-App.
          </p>
          <button type="button" className="link-button" disabled={busy} onClick={disable}>
            Ausschalten
          </button>
        </>
      )}

      {enabled === false && !setup && (
        <>
          <p>
            Schütz dein Konto mit einem zweiten Faktor. Beim Login gibst du dann
            zusätzlich einen Code aus einer Authenticator-App ein, zum Beispiel
            Google Authenticator, Microsoft Authenticator oder dem
            Passwort-Manager deines Handys.
            {user.isAdmin && " Für Admin-Konten empfehlen wir das dringend."}
          </p>
          <button type="button" className="button button-small" disabled={busy} onClick={startSetup}>
            Zwei-Faktor-Anmeldung einrichten
          </button>
        </>
      )}

      {setup && (
        <form className="squad-form" onSubmit={finishSetup}>
          <ol className="squad-steps">
            <li>Öffne deine Authenticator-App und scanne diesen QR-Code.</li>
          </ol>
          <img className="squad-qr" src={setup.qr} alt="QR-Code für die Authenticator-App" />
          <p className="squad-secret">
            Kein Scan möglich? Gib diesen Schlüssel von Hand ein:
            <code>{setup.secret}</code>
          </p>
          <ol className="squad-steps" start={2}>
            <li>Gib den 6-stelligen Code ein, den die App jetzt anzeigt.</li>
          </ol>
          <label>
            Code aus der App
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]*"
              required
              value={code}
              onInput={(e) => setCode(e.currentTarget.value)}
            />
          </label>
          <div className="squad-form-actions">
            <button className="button" type="submit" disabled={busy}>
              {busy ? "Einen Moment …" : "Bestätigen"}
            </button>
            <button type="button" className="link-button" onClick={() => setSetup(null)}>
              Abbrechen
            </button>
          </div>
        </form>
      )}

      {error && <p className="squad-error" role="alert">{error}</p>}
      {info && <p className="squad-info">{info}</p>}
    </section>
  );
}
