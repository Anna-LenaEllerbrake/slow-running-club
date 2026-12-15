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
import { cancellationFor } from "../eventSchema.js";
import { contactEmail } from "../config.js";
import {
  entryId,
  ROSTER_WEEKS,
  slotId,
  todayInBerlin,
  upcomingRunDates,
} from "../roster.js";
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
  useDocumentTitle("Pacer-Plan");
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
        reminders: attributes["custom:reminders"] === "on",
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
        Der Pacer-Plan ist noch nicht eingerichtet. Das Backend fehlt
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
      <h1>Pacer-Plan</h1>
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
          Der Pacer-Plan ist nur für den Squad. Du möchtest auch Läufe begleiten?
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
      <p>Dein Name steht im Pacer-Plan bei den Läufen, die du begleitest.</p>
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
  const [shifts, setShifts] = useState(null); // Liste aller kommenden Einträge
  const [cancellations, setCancellations] = useState([]); // abgesagte Läufe
  const [error, setError] = useState("");
  const [busySlot, setBusySlot] = useState(null);
  const [filter, setFilter] = useState("all"); // all | open | mine
  const [cancelForm, setCancelForm] = useState(null); // { key, reason } beim Absagen

  /** Alle Datensätze eines Modells ab heute, über alle Seiten hinweg. */
  async function listUpcoming(model) {
    const all = [];
    let nextToken = null;
    do {
      const result = await model.list({
        filter: { date: { ge: todayInBerlin() } },
        limit: 1000,
        nextToken,
      });
      if (result.errors?.length) throw new Error(result.errors[0].message);
      all.push(...result.data);
      nextToken = result.nextToken;
    } while (nextToken);
    return all;
  }

  async function loadShifts() {
    const [entries, cancelled] = await Promise.all([
      listUpcoming(client.models.PacerShift),
      listUpcoming(client.models.RunCancellation),
    ]);
    entries.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
    setShifts(entries);
    setCancellations(cancelled);
  }

  useEffect(() => {
    loadShifts().catch(() =>
      setError("Der Pacer-Plan konnte nicht geladen werden. Lade die Seite bitte neu.")
    );
  }, []);

  const isMine = (shift) => shift?.owner?.startsWith(user.userId);

  // Einträge je Gruppe und Termin, in der Reihenfolge des Eintragens
  const shiftsBySlot = useMemo(() => {
    const map = new Map();
    for (const shift of shifts ?? []) {
      const key = slotId(shift.date, shift.runId, shift.group);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(shift);
    }
    return map;
  }, [shifts]);

  // Gruppen aus runs.js plus Gruppen, die es nicht mehr gibt, für die aber noch
  // Einträge existieren (z. B. der frühere Samstags-„Long Run“).
  function slotsFor(runDate) {
    const known = new Set(runDate.slots.map((slot) => slot.id));
    const legacy = [];
    for (const [key, list] of shiftsBySlot) {
      const { date, runId, group } = list[0];
      if (date === runDate.date && runId === runDate.run.id && !known.has(key)) {
        legacy.push({ id: key, group: { name: group }, legacy: true });
      }
    }
    // „Ohne Pacer“ zeigt nur Gruppen, für die noch niemand eingetragen ist,
    // „Meine Läufe“ nur die Gruppen, für die man selbst eingetragen ist.
    if (filter === "open") return runDate.slots.filter((slot) => !shiftsBySlot.has(slot.id));
    const all = [...runDate.slots, ...legacy];
    if (filter === "mine") return all.filter((slot) => (shiftsBySlot.get(slot.id) ?? []).some(isMine));
    return all;
  }

  async function claim(runDate, slot) {
    setBusySlot(slot.id);
    setError("");
    try {
      const result = await client.models.PacerShift.create({
        slotId: entryId(runDate.date, runDate.run.id, slot.group.name, user.userId),
        date: runDate.date,
        runId: runDate.run.id,
        group: slot.group.name,
        pacerName: user.name,
      });
      if (result.errors?.length) {
        const duplicate = result.errors.some((e) =>
          String(e.errorType).includes("ConditionalCheckFailed")
        );
        setError(
          duplicate
            ? "Du bist für diese Gruppe schon eingetragen."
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

  async function release(slot, shift) {
    const other = !isMine(shift);
    if (other && !confirm(`${shift.pacerName} wirklich aus diesem Termin austragen?`)) return;
    setBusySlot(slot.id);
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

  const cancellationOf = (runDate) =>
    cancellationFor(cancellations, runDate.run.id, runDate.date);

  async function cancelRun(event, runDate) {
    event.preventDefault();
    setBusySlot(runDate.key);
    setError("");
    try {
      const reason = cancelForm?.reason.trim();
      const result = await client.models.RunCancellation.create({
        cancellationId: runDate.key,
        date: runDate.date,
        runId: runDate.run.id,
        reason: reason || null,
      });
      if (result.errors?.length) throw new Error(result.errors[0].message);
      setCancelForm(null);
      await loadShifts();
    } catch {
      setError("Das Absagen hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      setBusySlot(null);
    }
  }

  async function undoCancel(runDate, cancellation) {
    if (
      !confirm(
        `Die Absage für ${runDate.label} zurücknehmen? Der Lauf findet dann wieder statt, und alle Eingetragenen bekommen eine E-Mail.`
      )
    )
      return;
    setBusySlot(runDate.key);
    setError("");
    try {
      const result = await client.models.RunCancellation.delete({
        cancellationId: cancellation.cancellationId,
      });
      if (result.errors?.length) throw new Error(result.errors[0].message);
      await loadShifts();
    } catch {
      setError("Das Zurücknehmen hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      setBusySlot(null);
    }
  }

  const isOpen = (slot) => !shiftsBySlot.has(slot.id);
  const activeDates = runDates.filter((d) => !cancellationOf(d));
  const openCount = activeDates.flatMap((d) => d.slots).filter(isOpen).length;
  const myCount = (shifts ?? []).filter(
    (shift) => isMine(shift) && !cancellationFor(cancellations, shift.runId, shift.date)
  ).length;
  const isMineOn = (d) =>
    (shifts ?? []).some((s) => s.date === d.date && s.runId === d.run.id && isMine(s));
  const visibleDates =
    filter === "open"
      ? activeDates.filter((d) => d.slots.some(isOpen))
      : filter === "mine"
        ? runDates.filter(isMineOn)
        : runDates;
  const filters = [
    ["all", "Alle Läufe"],
    ["open", "Ohne Pacer"],
    ["mine", "Meine Läufe"],
  ];

  return (
    <>
      <div className="squad-bar">
        <p>
          Hallo {user.name}!{" "}
          {shifts && (
            <>
              {myCount === 0
                ? "Du bist noch für keinen Lauf eingetragen."
                : `Du begleitest ${myCount === 1 ? "einen Lauf" : `${myCount} Läufe`}.`}{" "}
              {openCount === 0
                ? `In den nächsten ${ROSTER_WEEKS} Wochen hat jede Gruppe einen Pacer.`
                : `In den nächsten ${ROSTER_WEEKS} Wochen ${openCount === 1 ? "hat noch 1 Gruppe" : `haben noch ${openCount} Gruppen`} keinen Pacer.`}
            </>
          )}
        </p>
        <div className="squad-bar-actions">
          <div className="squad-filter" role="group" aria-label="Läufe filtern">
            {filters.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="link-button" onClick={onSignOut}>
            Abmelden
          </button>
        </div>
      </div>

      {error && <p className="squad-error" role="alert">{error}</p>}
      {!shifts && !error && <p>Pacer-Plan lädt …</p>}

      {shifts && (
        <div className="roster">
          {visibleDates.map((runDate) => {
            const cancellation = cancellationOf(runDate);
            const busyRun = busySlot === runDate.key;
            const formOpen = cancelForm?.key === runDate.key;
            const signedUp = (shifts ?? []).filter(
              (shift) => shift.date === runDate.date && shift.runId === runDate.run.id
            );
            return (
              <section
                className={`card roster-day${cancellation ? " roster-day-cancelled" : ""}`}
                key={runDate.key}
              >
                <div className="roster-day-head">
                  <div>
                    <h2>
                      {runDate.label} <span>· {runDate.run.title}</span>
                    </h2>
                    <p className="roster-meta">
                      {runDate.run.timeLabel} · {runDate.run.meetingPoint}
                    </p>
                  </div>
                  {user.isAdmin && !cancellation && !formOpen && (
                    <button
                      type="button"
                      className="link-button"
                      disabled={busyRun}
                      onClick={() => setCancelForm({ key: runDate.key, reason: "" })}
                    >
                      Lauf absagen
                    </button>
                  )}
                  {user.isAdmin && cancellation && (
                    <button
                      type="button"
                      className="link-button"
                      disabled={busyRun}
                      onClick={() => undoCancel(runDate, cancellation)}
                    >
                      Absage zurücknehmen
                    </button>
                  )}
                </div>
                {formOpen && (
                  <form className="squad-form roster-cancel-form" onSubmit={(e) => cancelRun(e, runDate)}>
                    <label>
                      Grund (optional, steht auf der Startseite und in der E-Mail)
                      <input
                        maxLength={60}
                        placeholder="z. B. Glatteis"
                        autoFocus
                        value={cancelForm.reason}
                        onInput={(e) =>
                          setCancelForm({ key: runDate.key, reason: e.currentTarget.value })
                        }
                      />
                    </label>
                    <div className="squad-form-actions">
                      <button type="submit" className="button button-small" disabled={busyRun}>
                        {busyRun ? "Einen Moment …" : "Lauf absagen"}
                      </button>
                      <button type="button" className="link-button" onClick={() => setCancelForm(null)}>
                        Abbrechen
                      </button>
                    </div>
                  </form>
                )}
                {cancellation && (
                  <p className="roster-cancelled">
                    Fällt aus
                    {cancellation.reason && `: ${cancellation.reason}`}
                  </p>
                )}
                {cancellation && user.isAdmin && signedUp.length > 0 && (
                  <p className="roster-signed-up">
                    Eingetragen waren: {signedUp.map((shift) => shift.pacerName).join(", ")}
                  </p>
                )}
                {!cancellation && (
                  <ul className="roster-slots">
                    {slotsFor(runDate).map((slot) => {
                      const pacers = shiftsBySlot.get(slot.id) ?? [];
                      const joined = pacers.some(isMine);
                      const busy = busySlot === slot.id;
                      return (
                        <li
                          key={slot.id}
                          className={`roster-slot${pacers.length ? "" : " roster-slot-open"}`}
                        >
                          <div>
                            <strong>{slot.group.name}</strong>
                            <span>
                              {slot.legacy
                                ? "Diese Gruppe gibt es nicht mehr"
                                : `${slot.group.distance} · ${slot.group.pace}`}
                            </span>
                          </div>
                          <div className="roster-slot-action">
                            {pacers.map((shift) => {
                              const mine = isMine(shift);
                              return (
                                <span
                                  key={shift.slotId}
                                  className={`roster-pacer${mine ? " roster-pacer-mine" : ""}`}
                                >
                                  {mine ? "Du" : shift.pacerName}
                                  {(mine || user.isAdmin) && (
                                    <button
                                      type="button"
                                      className="roster-pacer-remove"
                                      disabled={busy}
                                      aria-label={mine ? "Mich austragen" : `${shift.pacerName} austragen`}
                                      title="Austragen"
                                      onClick={() => release(slot, shift)}
                                    >
                                      ×
                                    </button>
                                  )}
                                </span>
                              );
                            })}
                            {!joined && !slot.legacy && (
                              <button
                                type="button"
                                className={`button button-small${pacers.length ? " button-outline" : ""}`}
                                disabled={busy}
                                onClick={() => claim(runDate, slot)}
                              >
                                {pacers.length ? "Ich pace auch" : "Ich pace"}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
          {visibleDates.length === 0 && (
            <p>
              {filter === "mine"
                ? `Du bist in den nächsten ${ROSTER_WEEKS} Wochen für keinen Lauf eingetragen.`
                : "Jede Gruppe hat einen Pacer. Danke euch!"}
            </p>
          )}
        </div>
      )}

      {user.isAdmin && <InviteForm client={client} />}
      <Settings user={user} />
    </>
  );
}

/** Nur für Admins: neue Leute in den Squad einladen, ohne in die AWS-Konsole zu müssen. */
function InviteForm({ client }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(event) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data, errors } = await client.mutations.inviteMember({
        email: address,
        givenName: name.trim() || null,
      });
      if (errors?.length) {
        const unauthorized = errors.some((e) => String(e.errorType).includes("Unauthorized"));
        setError(unauthorized ? "Nur Admins können neue Leute einladen." : errors[0].message);
        return;
      }
      const texts = {
        invited: `Einladung an ${address} ist verschickt.`,
        resent: `${address} war schon eingeladen, hat sich aber noch nicht angemeldet. Die Einladung ist erneut verschickt.`,
        exists: `${address} hat bereits einen Zugang. Es wurde nichts verschickt.`,
      };
      setInfo(texts[data?.status] ?? "Erledigt.");
      if (data?.status !== "exists") {
        setEmail("");
        setName("");
      }
    } catch {
      setError("Das Einladen hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card squad-form squad-invite" onSubmit={submit}>
      <h2>Neue Leute einladen</h2>
      <p className="squad-hint">
        Die Person bekommt eine E-Mail mit einem vorläufigen Passwort und legt beim ersten
        Login ein eigenes fest. Ist sie schon eingeladen, hat sich aber noch nicht
        angemeldet, wird die Einladung erneut verschickt.
      </p>
      <label>
        E-Mail-Adresse
        <input
          type="email"
          required
          autoComplete="off"
          value={email}
          onInput={(e) => setEmail(e.currentTarget.value)}
        />
      </label>
      <label>
        Vorname (optional)
        <input
          maxLength={40}
          autoComplete="off"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        <small>Ohne Vornamen fragt der Pacer-Plan beim ersten Login danach.</small>
      </label>
      {error && <p className="squad-error" role="alert">{error}</p>}
      {info && <p className="squad-info" role="status">{info}</p>}
      <div className="squad-form-actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? "Einen Moment …" : "Einladung schicken"}
        </button>
      </div>
    </form>
  );
}

/** Einstellungen: Erinnerungs-Mails und Zwei-Faktor-Anmeldung. */
function Settings({ user }) {
  return (
    <section className="card squad-security">
      <h2>Einstellungen</h2>
      <ReminderSettings user={user} />
      <SecuritySettings user={user} />
    </section>
  );
}

/** Erinnerung per Mail am Tag vor dem eigenen Lauf. Standardmäßig aus. */
function ReminderSettings({ user }) {
  const [on, setOn] = useState(user.reminders);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle(event) {
    const next = event.currentTarget.checked;
    setBusy(true);
    setError("");
    try {
      await updateUserAttributes({ userAttributes: { "custom:reminders": next ? "on" : "off" } });
      setOn(next);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h3>Erinnerungen</h3>
      <label className="squad-toggle">
        <input type="checkbox" checked={on} disabled={busy} onChange={toggle} />
        Am Tag vor meinem Lauf per E-Mail erinnern
      </label>
      <p className="squad-hint">
        Die Erinnerung kommt um 9 Uhr mit Uhrzeit, Treffpunkt und deiner Gruppe.
        Wird ein Lauf abgesagt, bekommst du immer eine E-Mail, auch ohne Erinnerungen.
        {user.isAdmin &&
          " Als Admin bekommst du außerdem eine E-Mail, wenn 2 Tage oder 1 Tag vor einem Lauf eine Gruppe noch keinen Pacer hat."}
      </p>
      {error && <p className="squad-error" role="alert">{error}</p>}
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
    <>
      <h3>Zwei-Faktor-Anmeldung</h3>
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
    </>
  );
}
