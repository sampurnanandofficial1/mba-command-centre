"use client";

import * as React from "react";
import type { User } from "firebase/auth";
import { Check, ChevronLeft, ChevronRight, Download, FileText, LogIn, LogOut, Pencil, ShieldCheck, Timer, Trash2, Wind } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  addDays,
  alternativeOptions,
  amountLabel,
  companyOptions,
  defaultSettings,
  deleteEntry,
  downloadFile,
  entriesCsv,
  formatDay,
  localDate,
  localTime,
  moodOptions,
  newEntryId,
  openPrintableReport,
  refreshToken,
  outcomeLabel,
  placeOptions,
  saveEntry,
  saveSettings,
  signIn,
  signOutUser,
  sinceLastUse,
  triggerOptions,
  unitsFor,
  watchEntries,
  watchSettings,
  watchUser,
  weekStart,
  weeklyReportHtml,
  weekSummary,
  type Amount,
  type HabitSettings,
  type Outcome,
  type UrgeEntry,
  type WatchError,
} from "@/lib/habit-log";

function useHabitData() {
  const [user, setUser] = React.useState<User | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [entries, setEntries] = React.useState<UrgeEntry[]>([]);
  const [settings, setSettings] = React.useState<HabitSettings>(defaultSettings);
  const [dataReady, setDataReady] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    watchUser((u) => {
      setUser(u);
      setAuthReady(true);
    })
      .then((unsub) => (cancelled ? unsub() : (stop = unsub)))
      .catch((e: Error) => {
        setError(e.message);
        setAuthReady(true);
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  const [attempt, setAttempt] = React.useState(0);
  const retried = React.useRef(false);

  React.useEffect(() => {
    if (!user) {
      setEntries([]);
      setSettings(defaultSettings);
      setDataReady(false);
      retried.current = false;
      return;
    }
    const stops: (() => void)[] = [];
    let cancelled = false;
    const onError = (err: WatchError) => {
      if (cancelled) return;
      if (err.code === "permission-denied" && !retried.current) {
        // A read can race the new sign-in token; refresh it and listen again once.
        retried.current = true;
        refreshToken()
          .catch(() => undefined)
          .then(() => !cancelled && setAttempt((a) => a + 1));
        return;
      }
      setError(err.code === "permission-denied" ? "The database refused access to your log (missing or insufficient permissions). The Firestore security rules published for this project don't yet allow a signed-in user to read their own log; publish the rules from firestore.rules in this repository." : err.message);
    };
    watchEntries(
      user.uid,
      (list) => {
        setEntries(list);
        setDataReady(true);
        setError("");
      },
      onError,
    ).then((s) => (cancelled ? s() : stops.push(s)));
    watchSettings(user.uid, setSettings, onError).then((s) => (cancelled ? s() : stops.push(s)));
    return () => {
      cancelled = true;
      stops.forEach((s) => s());
    };
  }, [user, attempt]);

  return { user, authReady, entries, settings, dataReady, error, setError };
}

function useNow(intervalMs = 60000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function money(settings: HabitSettings, value: number) {
  return `${settings.currency || "₹"}${Math.round(value).toLocaleString("en-IN")}`;
}

export function HabitLogView({ openRequested, onOpenHandled }: { openRequested: boolean; onOpenHandled: () => void }) {
  const { user, authReady, entries, settings, dataReady, error, setError } = useHabitData();
  const [logOpen, setLogOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [signingIn, setSigningIn] = React.useState(false);
  const now = useNow();
  const today = localDate(new Date(now));

  // The quick "Log urge" button elsewhere in the app asks this page to open the log.
  React.useEffect(() => {
    if (openRequested && authReady) {
      if (user) setLogOpen(true);
      onOpenHandled();
    }
  }, [openRequested, authReady, user, onOpenHandled]);

  const startSignIn = async () => {
    setSigningIn(true);
    setError("");
    try {
      await signIn();
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      setError(code === "auth/operation-not-allowed" ? "Google sign-in isn't switched on for this app's Firebase project yet. Turn it on under Authentication → Sign-in method." : code === "auth/unauthorized-domain" ? "This site's address isn't on the Firebase project's list of authorised domains yet." : code === "auth/popup-closed-by-user" ? "" : (e as Error).message);
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <section className="page-stack">
        <div className="habit-empty">Loading…</div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="page-stack">
        <div className="page-intro">
          <div>
            <span className="eyebrow">PRIVATE · URGE LOG</span>
            <h2>Notice the urge, pause, then decide</h2>
            <p>Your log is private to your Google account and stays in sync on every device you sign in on.</p>
          </div>
        </div>
        <Card className="habit-signin">
          <CardContent>
            <ShieldCheck />
            <div>
              <strong>Sign in to open your private log</strong>
              <p>Entries are stored under your own account in the app’s database. Nobody else visiting this site can see them.</p>
              {error ? <p className="habit-error">{error}</p> : null}
            </div>
            <Button onClick={startSignIn} disabled={signingIn}>
              <LogIn />
              {signingIn ? "Opening Google…" : "Sign in with Google"}
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  const unit = settings.unitName || "unit";
  const thisWeek = weekSummary(weekStart(today), entries);
  const allResisted = entries.filter((e) => e.outcome === "resisted").length;
  const since = sinceLastUse(entries, now);
  const needsSetup = dataReady && !settings.reasons.trim();

  return (
    <section className="page-stack habit-page">
      <div className="page-intro">
        <div>
          <span className="eyebrow">PRIVATE · URGE LOG</span>
          <h2>{settings.habitName ? `${settings.habitName}: notice, pause, decide` : "Notice the urge, pause, then decide"}</h2>
          <p>Every logged urge is data, whatever happened. Most cravings fade within a few minutes.</p>
        </div>
        <div className="habit-intro-actions">
          <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
            <Pencil />
            Your setup
          </Button>
          <Button variant="ghost" size="sm" onClick={() => signOutUser()}>
            <LogOut />
            Sign out
          </Button>
        </div>
      </div>

      {error ? <p className="habit-error">{error}</p> : null}

      <button className="habit-urge-button" onClick={() => setLogOpen(true)}>
        <Wind />
        <span>
          <strong>I’m having an urge</strong>
          <small>Log it, then pause for a few minutes before you decide</small>
        </span>
      </button>

      {needsSetup ? (
        <Card className="habit-setup-nudge">
          <CardContent>
            <div>
              <strong>Start with your reasons</strong>
              <p>Write down why you want to stop. You’ll see them every time an urge comes.</p>
            </div>
            <Button size="sm" onClick={() => setSettingsOpen(true)}>
              Add my reasons
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="kpi-strip habit-kpis">
        <div className="kpi green">
          <span>Since last {unit}</span>
          <strong>{since ? (since.days > 0 ? `${since.days}d ${since.hours}h` : `${since.hours}h ${since.minutes}m`) : "—"}</strong>
        </div>
        <div className="kpi blue">
          <span>Urges resisted this week</span>
          <strong>
            {thisWeek.resisted}
            <small> / {thisWeek.urges}</small>
          </strong>
        </div>
        <div className="kpi amber">
          <span>{unit}s this week</span>
          <strong>{thisWeek.units}</strong>
        </div>
        <div className="kpi purple">
          <span>Money kept by resisting</span>
          <strong>{settings.pricePerUnit ? money(settings, allResisted * settings.pricePerUnit) : "—"}</strong>
        </div>
        <ReasonsCard settings={settings} onEdit={() => setSettingsOpen(true)} />
      </div>

      <WeekBars entries={entries} today={today} unit={unit} />

      <ReportCard entries={entries} settings={settings} today={today} />

      <RecentEntries entries={entries} unit={unit} uid={user.uid} />

      <UrgeDialog open={logOpen} onClose={() => setLogOpen(false)} uid={user.uid} settings={settings} entries={entries} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} uid={user.uid} settings={settings} />
    </section>
  );
}

function ReasonsCard({ settings, onEdit }: { settings: HabitSettings; onEdit: () => void }) {
  const reasons = settings.reasons
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean);
  return (
    <div className="kpi habit-reasons">
      <span>My reasons</span>
      {reasons.length ? (
        <ul>
          {reasons.slice(0, 4).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <button className="habit-link" onClick={onEdit}>
          Add the reasons you want to see during an urge
        </button>
      )}
    </div>
  );
}

function WeekBars({ entries, today, unit }: { entries: UrgeEntry[]; today: string; unit: string }) {
  const week = weekSummary(weekStart(today), entries);
  const max = Math.max(1, ...week.days.map((d) => d.urges));
  return (
    <Card className="habit-week">
      <CardHeader>
        <CardTitle>This week</CardTitle>
        <div className="habit-legend">
          <span className="resisted">Resisted</span>
          <span className="delayed">Delayed</span>
          <span className="had">Had it</span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="habit-bars">
          {week.days.map((d) => (
            <div key={d.date} className={d.date === today ? "today" : ""}>
              <div className="habit-bar-stack" title={`${d.urges} urges · ${d.units} ${unit}s`}>
                <i className="had" style={{ height: `${(d.had / max) * 100}%` }} />
                <i className="delayed" style={{ height: `${(d.delayed / max) * 100}%` }} />
                <i className="resisted" style={{ height: `${(d.resisted / max) * 100}%` }} />
              </div>
              <small>{formatDay(d.date, { weekday: "short" })}</small>
              <b>{d.urges ? d.urges : "·"}</b>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ReportCard({ entries, settings, today }: { entries: UrgeEntry[]; settings: HabitSettings; today: string }) {
  const [start, setStart] = React.useState(() => weekStart(today));
  const week = weekSummary(start, entries);
  const previous = weekSummary(addDays(start, -7), entries);
  const unit = settings.unitName || "unit";
  const fileBase = `urge-log-week-${start}`;
  const html = () => weeklyReportHtml(start, entries, settings, previous);
  return (
    <Card className="habit-report">
      <CardHeader>
        <CardTitle>Weekly report</CardTitle>
        <div className="habit-week-picker">
          <Button size="icon" variant="outline" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}>
            <ChevronLeft />
          </Button>
          <Input type="date" value={start} onChange={(e) => e.target.value && setStart(weekStart(e.target.value))} aria-label="Pick any day in the week" />
          <Button size="icon" variant="outline" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}>
            <ChevronRight />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="habit-week-range">
          {formatDay(week.start, { day: "numeric", month: "short" })} – {formatDay(week.end, { day: "numeric", month: "short", year: "numeric" })}
        </p>
        <div className="habit-report-stats">
          <span>
            <b>{week.urges}</b> urges
          </span>
          <span>
            <b>{week.resisted}</b> resisted
          </span>
          <span>
            <b>{week.delayed}</b> delayed
          </span>
          <span>
            <b>{week.units}</b> {unit}s
          </span>
          <span>
            <b>{week.avgIntensity ?? "–"}</b> avg craving
          </span>
          <span>
            Top trigger: <b>{week.triggers[0]?.[0] ?? "–"}</b>
          </span>
        </div>
        <div className="habit-report-actions">
          <Button
            onClick={() => {
              if (!openPrintableReport(html())) {
                downloadFile(`${fileBase}.html`, html(), "text/html");
                toast.message("Your browser blocked the print window, so the report was downloaded instead. Open it and choose Print → Save as PDF.");
              }
            }}
          >
            <FileText />
            Save as PDF
          </Button>
          <Button variant="outline" onClick={() => downloadFile(`${fileBase}.csv`, "\ufeff" + entriesCsv(week.entries, unit), "text/csv;charset=utf-8")}>
            <Download />
            CSV
          </Button>
          <Button variant="ghost" onClick={() => downloadFile(`${fileBase}.html`, html(), "text/html")}>
            <Download />
            Report file
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RecentEntries({ entries, unit, uid }: { entries: UrgeEntry[]; unit: string; uid: string }) {
  const [showAll, setShowAll] = React.useState(false);
  const list = showAll ? entries : entries.slice(0, 8);
  return (
    <Card className="habit-recent">
      <CardHeader>
        <CardTitle>Recent entries</CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="habit-muted">Nothing logged yet. The next time an urge comes, tap “I’m having an urge”.</p>
        ) : (
          <div className="habit-entry-list">
            {list.map((e) => (
              <div key={e.id} className={`habit-entry ${e.outcome}`}>
                <div>
                  <strong>
                    {formatDay(e.date)} · {e.time}
                  </strong>
                  <small>
                    {[...(e.triggers ?? []), e.triggerNote].filter(Boolean).join(", ") || "No trigger noted"} · craving {e.intensity}/10
                  </small>
                </div>
                <span className={`habit-outcome ${e.outcome}`}>{e.outcome === "resisted" ? outcomeLabel.resisted : amountLabel(e, unit)}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Delete entry"
                  onClick={async () => {
                    if (!window.confirm("Delete this entry?")) return;
                    try {
                      await deleteEntry(uid, e.id);
                    } catch (err) {
                      toast.error((err as Error).message);
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            {entries.length > 8 ? (
              <button className="habit-link" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Show fewer" : `Show all ${entries.length}`}
              </button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Chips({ options, value, onChange, multi = false }: { options: string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean }) {
  return (
    <div className="habit-chips">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            type="button"
            key={o}
            className={on ? "on" : ""}
            aria-pressed={on}
            onClick={() => onChange(multi ? (on ? value.filter((v) => v !== o) : [...value, o]) : on ? [] : [o])}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

type Draft = {
  date: string;
  time: string;
  intensity: number;
  triggers: string[];
  triggerNote: string;
  mood: string;
  place: string;
  company: string;
  couldPostpone: "yes" | "no" | "";
  alternatives: string[];
  alternativeNote: string;
  delayMinutes: string;
  outcome: Outcome | null;
  amount: Amount | null;
  count: string;
  notes: string;
  loggedLater: boolean;
};

function freshDraft(): Draft {
  const now = new Date();
  return { date: localDate(now), time: localTime(now), intensity: 0, triggers: [], triggerNote: "", mood: "", place: "", company: "", couldPostpone: "", alternatives: [], alternativeNote: "", delayMinutes: "", outcome: null, amount: null, count: "2", notes: "", loggedLater: false };
}

function UrgeDialog({ open, onClose, uid, settings, entries }: { open: boolean; onClose: () => void; uid: string; settings: HabitSettings; entries: UrgeEntry[] }) {
  const [step, setStep] = React.useState(1);
  const [draft, setDraft] = React.useState<Draft>(freshDraft);
  const [pauseSeconds, setPauseSeconds] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const unit = settings.unitName || "unit";
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  React.useEffect(() => {
    if (open) {
      setDraft(freshDraft());
      setStep(1);
      setPauseSeconds(0);
    }
  }, [open]);

  const resistedSoFar = entries.filter((e) => e.outcome === "resisted").length;

  const save = async (outcome: Outcome) => {
    const amount: Amount = outcome === "resisted" ? "none" : (draft.amount ?? "one");
    const entry: UrgeEntry = {
      id: newEntryId(),
      date: draft.date,
      time: draft.time,
      intensity: draft.intensity || 5,
      triggers: draft.triggers,
      triggerNote: draft.triggerNote.trim(),
      mood: draft.mood,
      place: draft.place,
      company: draft.company,
      couldPostpone: draft.couldPostpone,
      alternatives: draft.alternatives,
      alternativeNote: draft.alternativeNote.trim(),
      delayMinutes: Number(draft.delayMinutes) || 0,
      pauseSeconds,
      outcome,
      amount,
      units: unitsFor(amount, Number(draft.count) || 2),
      notes: draft.notes.trim(),
      loggedLater: draft.loggedLater,
      createdAt: new Date().toISOString(),
    };
    setSaving(true);
    try {
      await saveEntry(uid, entry);
      onClose();
      if (outcome === "resisted") {
        const kept = settings.pricePerUnit ? ` That's ${money(settings, (resistedSoFar + 1) * settings.pricePerUnit)} kept so far.` : "";
        toast.success(`Urge resisted. That's ${resistedSoFar + 1} in total.${kept}`);
      } else {
        toast.message("Logged. Writing it down honestly is how the pattern gets clearer.");
      }
    } catch (e) {
      toast.error(`Couldn't save: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const reasons = settings.reasons
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="habit-dialog">
        <DialogHeader>
          <DialogTitle>{step === 1 ? "What's going on right now?" : step === 2 ? (draft.loggedLater ? "What happened?" : "Pause with me first") : "How much?"}</DialogTitle>
          <DialogDescription>
            Step {step} of {draft.outcome === "resisted" || step < 3 ? 2 : 3}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="habit-form">
            <div className="habit-row">
              <div>
                <Label>Date</Label>
                <Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} />
              </div>
              <div>
                <Label>Time</Label>
                <Input type="time" value={draft.time} onChange={(e) => set("time", e.target.value)} />
              </div>
            </div>
            <label className="habit-check">
              <input type="checkbox" checked={draft.loggedLater} onChange={(e) => set("loggedLater", e.target.checked)} />
              This already happened (I’m logging it afterwards)
            </label>
            <div>
              <Label>How strong is the craving? (1 = barely, 10 = overwhelming)</Label>
              <div className="habit-scale">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button type="button" key={n} className={draft.intensity === n ? "on" : ""} onClick={() => set("intensity", n)}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Primary trigger: why do you want one right now?</Label>
              <Chips options={triggerOptions} value={draft.triggers} onChange={(v) => set("triggers", v)} multi />
              <Input className="habit-other" placeholder="Something else? Describe it" value={draft.triggerNote} onChange={(e) => set("triggerNote", e.target.value)} />
            </div>
            <div>
              <Label>Mood</Label>
              <Chips options={moodOptions} value={draft.mood ? [draft.mood] : []} onChange={(v) => set("mood", v[0] ?? "")} />
            </div>
            <div className="habit-row">
              <div>
                <Label>Where</Label>
                <Chips options={placeOptions} value={draft.place ? [draft.place] : []} onChange={(v) => set("place", v[0] ?? "")} />
              </div>
              <div>
                <Label>With whom</Label>
                <Chips options={companyOptions} value={draft.company ? [draft.company] : []} onChange={(v) => set("company", v[0] ?? "")} />
              </div>
            </div>
          </div>
        ) : step === 2 ? (
          <div className="habit-form">
            {!draft.loggedLater ? <PausePanel settings={settings} reasons={reasons} onSeconds={setPauseSeconds} /> : null}
            <div>
              <Label>Can you postpone it or do something else?</Label>
              <div className="habit-yesno">
                <button type="button" className={draft.couldPostpone === "yes" ? "on" : ""} onClick={() => set("couldPostpone", "yes")}>
                  Yes
                </button>
                <button type="button" className={draft.couldPostpone === "no" ? "on" : ""} onClick={() => set("couldPostpone", "no")}>
                  Not this time
                </button>
              </div>
              {draft.couldPostpone === "yes" ? (
                <>
                  <Chips options={alternativeOptions} value={draft.alternatives} onChange={(v) => set("alternatives", v)} multi />
                  <Input className="habit-other" placeholder="Something else I did instead" value={draft.alternativeNote} onChange={(e) => set("alternativeNote", e.target.value)} />
                </>
              ) : null}
            </div>
            <div className="habit-outcomes">
              <button type="button" className="habit-resist" disabled={saving} onClick={() => save("resisted")}>
                <Check />
                <span>
                  <strong>{draft.loggedLater ? "I resisted it" : "The urge passed, I resisted"}</strong>
                  <small>Save and count it as a win</small>
                </span>
              </button>
              <div className="habit-other-outcomes">
                <button
                  type="button"
                  onClick={() => {
                    set("outcome", "delayed");
                    setStep(3);
                  }}
                >
                  I held off for a while, then had some
                </button>
                <button
                  type="button"
                  onClick={() => {
                    set("outcome", "had");
                    setStep(3);
                  }}
                >
                  I’m having it / I had it
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="habit-form">
            <p className="habit-muted">Writing it down honestly still counts. It’s what makes the weekly pattern useful.</p>
            <div>
              <Label>How much?</Label>
              <div className="habit-chips">
                {(
                  [
                    ["less", `Less than one ${unit}`],
                    ["one", `One ${unit}`],
                    ["more", `More than one`],
                  ] as [Amount, string][]
                ).map(([value, label]) => (
                  <button type="button" key={value} className={draft.amount === value ? "on" : ""} onClick={() => set("amount", value)}>
                    {label}
                  </button>
                ))}
              </div>
              {draft.amount === "more" ? (
                <div className="habit-inline">
                  <Label>How many?</Label>
                  <Input type="number" min={2} step={0.5} inputMode="decimal" value={draft.count} onChange={(e) => set("count", e.target.value)} />
                </div>
              ) : null}
            </div>
            {draft.outcome === "delayed" ? (
              <div className="habit-inline">
                <Label>Held off for about (minutes)</Label>
                <Input type="number" min={0} inputMode="numeric" value={draft.delayMinutes} onChange={(e) => set("delayMinutes", e.target.value)} />
              </div>
            ) : null}
            <div>
              <Label>Anything else worth noting? (optional)</Label>
              <Textarea rows={2} value={draft.notes} onChange={(e) => set("notes", e.target.value)} placeholder="What might help next time?" />
            </div>
          </div>
        )}

        <DialogFooter className="habit-dialog-footer">
          {step > 1 ? (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              <ChevronLeft />
              Back
            </Button>
          ) : (
            <span />
          )}
          {step === 1 ? (
            <Button onClick={() => setStep(2)}>
              {draft.loggedLater ? "Next" : "Next: pause"}
              <ChevronRight />
            </Button>
          ) : step === 3 ? (
            <Button disabled={!draft.amount || saving} onClick={() => draft.outcome && save(draft.outcome)}>
              Save entry
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const breathingPhases = [
  { key: "in", label: "Breathe in", seconds: 4 },
  { key: "hold", label: "Hold", seconds: 4 },
  { key: "out", label: "Breathe out slowly", seconds: 6 },
];

function PausePanel({ settings, reasons, onSeconds }: { settings: HabitSettings; reasons: string[]; onSeconds: (s: number) => void }) {
  const total = Math.max(1, Number(settings.timerMinutes) || 5) * 60;
  const [running, setRunning] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [done4, setDone4] = React.useState<string[]>([]);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsed((e) => Math.min(total, e + 1)), 1000);
    return () => window.clearInterval(id);
  }, [running, total]);
  React.useEffect(() => {
    onSeconds(elapsed);
    if (elapsed >= total) setRunning(false);
  }, [elapsed, total, onSeconds]);

  const left = total - elapsed;
  const cycle = breathingPhases.reduce((s, p) => s + p.seconds, 0);
  const inCycle = elapsed % cycle;
  const phase = breathingPhases.find((_, i) => inCycle < breathingPhases.slice(0, i + 1).reduce((s, p) => s + p.seconds, 0)) ?? breathingPhases[0];
  const pct = (elapsed / total) * 100;
  const fourDs = ["Delay a few minutes", "Deep breaths", "Drink some water", "Do something else for a bit"];

  return (
    <div className="habit-pause">
      {reasons.length ? (
        <div className="habit-pause-reasons">
          <span>Remember why</span>
          <ul>
            {reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="habit-timer">
        <div className="habit-ring" data-phase={running ? phase.key : undefined} style={{ "--pct": `${pct}%` } as React.CSSProperties}>
          <div>
            <strong>
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </strong>
            <small>{elapsed >= total ? "Urge check: how is it now?" : running ? phase.label : "Cravings usually fade in a few minutes"}</small>
          </div>
        </div>
        {elapsed < total ? (
          <Button variant={running ? "outline" : "default"} onClick={() => setRunning(!running)}>
            <Timer />
            {running ? "Pause timer" : elapsed ? "Resume" : `Start ${Math.round(total / 60)}-minute urge timer`}
          </Button>
        ) : null}
      </div>
      <div className="habit-fourds">
        <span>While you wait</span>
        <Chips options={fourDs} value={done4} onChange={setDone4} multi />
      </div>
      {settings.supportContact ? <p className="habit-muted">Need to talk it through? {settings.supportContact}</p> : null}
    </div>
  );
}

function SettingsDialog({ open, onClose, uid, settings }: { open: boolean; onClose: () => void; uid: string; settings: HabitSettings }) {
  const [form, setForm] = React.useState<HabitSettings>(settings);
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    if (open) setForm(settings);
  }, [open, settings]);
  const set = <K extends keyof HabitSettings>(key: K, value: HabitSettings[K]) => setForm((f) => ({ ...f, [key]: value }));
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="habit-dialog">
        <DialogHeader>
          <DialogTitle>Your setup</DialogTitle>
          <DialogDescription>Saved privately to your account.</DialogDescription>
        </DialogHeader>
        <div className="habit-form">
          <div>
            <Label>My reasons for stopping (one per line)</Label>
            <Textarea rows={4} value={form.reasons} onChange={(e) => set("reasons", e.target.value)} placeholder={"Breathe easier on the stairs\nMore money for things I enjoy"} />
          </div>
          <div className="habit-row">
            <div>
              <Label>What you’re cutting down on</Label>
              <Input value={form.habitName} onChange={(e) => set("habitName", e.target.value)} placeholder="Shown as the report title" />
            </div>
            <div>
              <Label>Name for one unit</Label>
              <Input value={form.unitName} onChange={(e) => set("unitName", e.target.value)} placeholder="unit" />
            </div>
          </div>
          <div className="habit-row">
            <div>
              <Label>Price per unit</Label>
              <Input type="number" min={0} inputMode="decimal" value={form.pricePerUnit || ""} onChange={(e) => set("pricePerUnit", Number(e.target.value) || 0)} />
            </div>
            <div>
              <Label>Urge timer (minutes)</Label>
              <Input type="number" min={1} max={15} inputMode="numeric" value={form.timerMinutes} onChange={(e) => set("timerMinutes", Math.min(15, Math.max(1, Number(e.target.value) || 5)))} />
            </div>
          </div>
          <div>
            <Label>Name on the weekly report</Label>
            <Input value={form.reportName} onChange={(e) => set("reportName", e.target.value)} />
          </div>
          <div>
            <Label>Someone to reach out to during a tough urge (optional)</Label>
            <Input value={form.supportContact} onChange={(e) => set("supportContact", e.target.value)} placeholder="Name and number, or a helpline" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await saveSettings(uid, form);
                onClose();
              } catch (e) {
                toast.error(`Couldn't save: ${(e as Error).message}`);
              } finally {
                setSaving(false);
              }
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
