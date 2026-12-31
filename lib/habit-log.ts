// Private urge log for the habit tracker.
//
// Entries live in the app's existing Firestore project, but only under
// users/{uid}/..., behind Firebase Authentication. The matching security rules
// are in firestore.rules: only the signed-in owner can read or write their own
// documents. Nothing personal is stored in this repository or in the shared
// task collections.
import type { User } from "firebase/auth";
import type { Unsubscribe } from "firebase/firestore";
import { getServices } from "./cloud-sync";

export type Outcome = "resisted" | "delayed" | "had";
export type Amount = "none" | "less" | "one" | "more";

export type UrgeEntry = {
  id: string;
  date: string; // YYYY-MM-DD, device local time
  time: string; // HH:mm
  intensity: number; // 1-10
  triggers: string[];
  triggerNote: string;
  mood: string;
  place: string;
  company: string;
  couldPostpone: "yes" | "no" | "";
  alternatives: string[];
  alternativeNote: string;
  delayMinutes: number;
  pauseSeconds: number;
  outcome: Outcome;
  amount: Amount;
  units: number;
  notes: string;
  loggedLater: boolean;
  createdAt: string;
};

export type HabitSettings = {
  reportName: string;
  habitName: string;
  unitName: string;
  pricePerUnit: number;
  currency: string;
  reasons: string;
  supportContact: string;
  timerMinutes: number;
};

export const defaultSettings: HabitSettings = {
  reportName: "",
  habitName: "",
  unitName: "unit",
  pricePerUnit: 0,
  currency: "₹",
  reasons: "",
  supportContact: "",
  timerMinutes: 5,
};

export const triggerOptions = ["Stress", "Work / study pressure", "After meals", "Coffee / tea", "Boredom", "Friends / social", "Alcohol", "Waking up", "Before sleep", "Breaks between classes", "Anxiety", "Low mood", "Seeing others do it", "Habit / autopilot"];
export const moodOptions = ["Calm", "Stressed", "Anxious", "Bored", "Tired", "Low", "Angry", "Happy", "Restless"];
export const placeOptions = ["Room / home", "Campus", "Canteen / café", "Outside / roadside", "Office", "Travelling", "Party / outing"];
export const companyOptions = ["Alone", "Friends", "Classmates", "Colleagues", "Others doing it nearby"];
export const alternativeOptions = ["Waited it out", "Deep breathing", "Drank water", "Walked", "Chewed gum / ate something", "Called or texted someone", "Changed place", "Got back to work", "Exercise"];

export function unitsFor(amount: Amount, count: number) {
  if (amount === "none") return 0;
  if (amount === "less") return 0.5;
  if (amount === "one") return 1;
  return Math.max(2, Math.round(count * 2) / 2 || 2);
}
export function amountLabel(entry: Pick<UrgeEntry, "amount" | "units">, unit: string) {
  if (entry.amount === "none") return "None";
  if (entry.amount === "less") return `Less than one ${unit}`;
  if (entry.amount === "one") return `One ${unit}`;
  return `${entry.units} ${unit}s`;
}
export const outcomeLabel: Record<Outcome, string> = {
  resisted: "Resisted",
  delayed: "Delayed, then had some",
  had: "Had it",
};

// ---------- Firebase ----------

async function authServices() {
  const { app, db } = await getServices();
  const auth = await import("firebase/auth");
  return { app, db, auth, instance: auth.getAuth(app) };
}

export async function watchUser(onChange: (user: User | null) => void): Promise<Unsubscribe> {
  const { auth, instance } = await authServices();
  // Completes a redirect sign-in started on a phone where popups were blocked.
  auth.getRedirectResult(instance).catch(() => undefined);
  return auth.onAuthStateChanged(instance, onChange);
}

export async function signIn() {
  const { auth, instance } = await authServices();
  const provider = new auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await auth.signInWithPopup(instance, provider);
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await auth.signInWithRedirect(instance, provider);
      return;
    }
    throw error;
  }
}

export async function signOutUser() {
  const { auth, instance } = await authServices();
  await auth.signOut(instance);
}

export type WatchError = { code: string; message: string };

// Forces a fresh sign-in token, used once if the database rejects a read right after sign-in.
export async function refreshToken() {
  const { instance } = await authServices();
  await instance.currentUser?.getIdToken(true);
}

export async function watchEntries(uid: string, onData: (entries: UrgeEntry[]) => void, onError: (error: WatchError) => void): Promise<Unsubscribe> {
  const { db } = await getServices();
  const { collection, onSnapshot } = await import("firebase/firestore");
  return onSnapshot(
    collection(db, "users", uid, "urges"),
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as UrgeEntry), id: d.id })).sort(compareEntries)),
    (error) => onError({ code: error.code, message: error.message }),
  );
}

export async function watchSettings(uid: string, onData: (settings: HabitSettings) => void, onError: (error: WatchError) => void): Promise<Unsubscribe> {
  const { db } = await getServices();
  const { doc, onSnapshot } = await import("firebase/firestore");
  return onSnapshot(
    doc(db, "users", uid, "habit", "settings"),
    (snap) => onData({ ...defaultSettings, ...((snap.data() as Partial<HabitSettings> | undefined) ?? {}) }),
    (error) => onError({ code: error.code, message: error.message }),
  );
}

export async function saveSettings(uid: string, settings: HabitSettings) {
  const { db } = await getServices();
  const { doc, setDoc } = await import("firebase/firestore");
  await setDoc(doc(db, "users", uid, "habit", "settings"), { ...settings, updatedAt: new Date().toISOString() });
}

export async function saveEntry(uid: string, entry: UrgeEntry) {
  const { db } = await getServices();
  const { doc, setDoc } = await import("firebase/firestore");
  await setDoc(doc(db, "users", uid, "urges", entry.id), entry);
}

export async function deleteEntry(uid: string, id: string) {
  const { db } = await getServices();
  const { doc, deleteDoc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "users", uid, "urges", id));
}

export function newEntryId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- Dates ----------

export function localDate(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function localTime(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}
export function weekStart(date: string) {
  const d = new Date(`${date}T12:00:00`);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return localDate(d);
}
export function weekDays(start: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
export function formatDay(date: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", opts);
}
function entryTime(e: Pick<UrgeEntry, "date" | "time">) {
  return new Date(`${e.date}T${e.time || "00:00"}:00`).getTime();
}
export function compareEntries(a: UrgeEntry, b: UrgeEntry) {
  return entryTime(b) - entryTime(a);
}

// ---------- Stats ----------

export type DaySummary = {
  date: string;
  urges: number;
  resisted: number;
  delayed: number;
  had: number;
  units: number;
  avgIntensity: number | null;
};

export function summariseDay(date: string, entries: UrgeEntry[]): DaySummary {
  const list = entries.filter((e) => e.date === date);
  const avg = list.length ? Math.round((list.reduce((s, e) => s + (Number(e.intensity) || 0), 0) / list.length) * 10) / 10 : null;
  return {
    date,
    urges: list.length,
    resisted: list.filter((e) => e.outcome === "resisted").length,
    delayed: list.filter((e) => e.outcome === "delayed").length,
    had: list.filter((e) => e.outcome === "had").length,
    units: list.reduce((s, e) => s + (Number(e.units) || 0), 0),
    avgIntensity: avg,
  };
}

export function countBy(values: string[]) {
  const map = new Map<string, number>();
  values.filter(Boolean).forEach((v) => map.set(v, (map.get(v) ?? 0) + 1));
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
}

export const timeBands: { label: string; from: number; to: number }[] = [
  { label: "Early morning (5–9)", from: 5, to: 9 },
  { label: "Morning (9–12)", from: 9, to: 12 },
  { label: "Afternoon (12–17)", from: 12, to: 17 },
  { label: "Evening (17–21)", from: 17, to: 21 },
  { label: "Night (21–1)", from: 21, to: 25 },
  { label: "Late night (1–5)", from: 1, to: 5 },
];
export function bandFor(time: string) {
  const h = Number(time.slice(0, 2)) || 0;
  const hour = h < 1 ? h + 24 : h;
  return timeBands.find((b) => hour >= b.from && hour < b.to)?.label ?? timeBands[0].label;
}

export function weekSummary(start: string, entries: UrgeEntry[]) {
  const days = weekDays(start).map((d) => summariseDay(d, entries));
  const list = entries.filter((e) => e.date >= start && e.date <= addDays(start, 6)).sort((a, b) => -compareEntries(a, b));
  const total = (key: keyof Omit<DaySummary, "date" | "avgIntensity">) => days.reduce((s, d) => s + d[key], 0);
  const intensities = list.map((e) => Number(e.intensity) || 0).filter(Boolean);
  return {
    start,
    end: addDays(start, 6),
    days,
    entries: list,
    urges: list.length,
    resisted: total("resisted"),
    delayed: total("delayed"),
    had: total("had"),
    units: total("units"),
    freeDays: days.filter((d) => d.units === 0).length,
    avgIntensity: intensities.length ? Math.round((intensities.reduce((a, b) => a + b, 0) / intensities.length) * 10) / 10 : null,
    triggers: countBy(list.flatMap((e) => [...(e.triggers ?? []), ...(e.triggerNote ? [e.triggerNote.trim()] : [])])),
    moods: countBy(list.map((e) => e.mood)),
    places: countBy(list.map((e) => e.place)),
    alternatives: countBy(list.flatMap((e) => e.alternatives ?? [])),
    bands: timeBands.map((b) => [b.label, list.filter((e) => bandFor(e.time) === b.label).length] as [string, number]),
    postponeYes: list.filter((e) => e.couldPostpone === "yes").length,
  };
}

export function sinceLastUse(entries: UrgeEntry[], now = Date.now()) {
  const last = entries.filter((e) => e.units > 0).sort(compareEntries)[0];
  if (!last) return null;
  const ms = Math.max(0, now - entryTime(last));
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  return { days, hours, minutes, last };
}

// ---------- Exports ----------

function csvCell(value: unknown) {
  const s = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function entriesCsv(entries: UrgeEntry[], unit: string) {
  const header = ["Date", "Time", "Craving intensity (1-10)", "Primary trigger(s)", "Trigger note", "Mood", "Where", "With whom", "Could postpone / do something else?", "What I did instead", "Instead (note)", "Held off (minutes)", "Pause timer used (seconds)", "Outcome", `Amount (${unit})`, "Amount (units)", "Logged afterwards", "Notes"];
  const rows = [...entries].sort((a, b) => -compareEntries(a, b)).map((e) => [e.date, e.time, e.intensity, e.triggers, e.triggerNote, e.mood, e.place, e.company, e.couldPostpone, e.alternatives, e.alternativeNote, e.delayMinutes || "", e.pauseSeconds || "", outcomeLabel[e.outcome], amountLabel(e, unit), e.units, e.loggedLater ? "yes" : "no", e.notes]);
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

export function weeklyReportHtml(start: string, entries: UrgeEntry[], settings: HabitSettings, previousWeek?: ReturnType<typeof weekSummary>) {
  const w = weekSummary(start, entries);
  const unit = settings.unitName || "unit";
  const habit = settings.habitName || "Habit";
  const fmtRange = `${formatDay(w.start, { day: "numeric", month: "short" })} – ${formatDay(w.end, { day: "numeric", month: "short", year: "numeric" })}`;
  const resistRate = w.urges ? Math.round((w.resisted / w.urges) * 100) : 0;
  const delta = previousWeek ? w.units - previousWeek.units : null;
  const maxIntensity = 10;
  const kv = (label: string, value: string | number) => `<div class="kv"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
  const list = (rows: [string, number][], empty: string) => (rows.length ? `<ol>${rows.slice(0, 6).map(([k, v]) => `<li>${esc(k)} <b>${v}</b></li>`).join("")}</ol>` : `<p class="muted">${esc(empty)}</p>`);
  const dayRows = w.days
    .map((d) => `<tr><td>${esc(formatDay(d.date))}</td><td>${d.urges}</td><td>${d.resisted}</td><td>${d.delayed}</td><td>${d.had}</td><td>${d.units}</td><td>${d.avgIntensity ?? "–"}<div class="bar"><i style="width:${((d.avgIntensity ?? 0) / maxIntensity) * 100}%"></i></div></td></tr>`)
    .join("");
  const entryRows = w.entries
    .map((e) => `<tr><td>${esc(formatDay(e.date, { day: "numeric", month: "short" }))} ${esc(e.time)}</td><td>${e.intensity}</td><td>${esc([...(e.triggers ?? []), e.triggerNote].filter(Boolean).join(", "))}</td><td>${esc(e.mood)}</td><td>${esc([e.place, e.company].filter(Boolean).join(" · "))}</td><td>${esc(e.couldPostpone === "yes" ? "Yes" : e.couldPostpone === "no" ? "No" : "–")}${e.alternatives?.length || e.alternativeNote ? `<br><small>${esc([...(e.alternatives ?? []), e.alternativeNote].filter(Boolean).join(", "))}</small>` : ""}</td><td>${esc(outcomeLabel[e.outcome])}${e.delayMinutes ? `<br><small>held off ${e.delayMinutes} min</small>` : ""}</td><td>${esc(amountLabel(e, unit))}</td><td>${esc(e.notes)}</td></tr>`)
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(habit)} weekly report ${esc(w.start)}</title>
<style>
*{box-sizing:border-box}body{font:13px/1.45 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1b2333;margin:0;padding:28px;background:#fff}
h1{font-size:20px;margin:0 0 2px}h2{font-size:14px;margin:22px 0 8px;text-transform:uppercase;letter-spacing:.06em;color:#3a4a6b;border-bottom:1px solid #dfe4ee;padding-bottom:4px}
.muted{color:#6b778c}.head{display:flex;justify-content:space-between;gap:16px;align-items:flex-end;border-bottom:2px solid #1b2333;padding-bottom:10px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.kv{border:1px solid #dfe4ee;border-radius:8px;padding:8px 10px}.kv span{display:block;font-size:11px;color:#6b778c}.kv strong{font-size:18px}
table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #e6e9f0;padding:5px 6px;text-align:left;vertical-align:top}th{background:#f3f5f9;font-weight:600}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}ol{margin:0;padding-left:18px}li b{float:right}small{color:#6b778c}
.bar{height:4px;background:#eef1f6;border-radius:2px;margin-top:3px}.bar i{display:block;height:4px;background:#4f6fe8;border-radius:2px}
.foot{margin-top:24px;font-size:11px;color:#6b778c}.noprint{margin-bottom:16px}
@media print{body{padding:0}.noprint{display:none}h2{break-after:avoid}tr{break-inside:avoid}}
@page{size:A4;margin:14mm}
</style></head><body>
<div class="noprint"><button onclick="window.print()">Print / Save as PDF</button></div>
<div class="head"><div><h1>${esc(habit)} — weekly urge log</h1><div class="muted">${esc(fmtRange)}${settings.reportName ? ` · ${esc(settings.reportName)}` : ""}</div></div><div class="muted">Generated ${esc(new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }))}</div></div>
<h2>Summary</h2>
<div class="grid">${kv("Urges logged", w.urges)}${kv("Resisted", `${w.resisted} (${resistRate}%)`)}${kv("Delayed, then had some", w.delayed)}${kv("Had it", w.had)}${kv(`Total ${unit}s`, w.units)}${kv(`Days with zero ${unit}s`, `${w.freeDays} of 7`)}${kv("Average craving (1–10)", w.avgIntensity ?? "–")}${kv("Change vs previous week", delta === null ? "–" : `${delta > 0 ? "+" : ""}${delta} ${unit}s`)}</div>
<h2>Day by day</h2>
<table><thead><tr><th>Day</th><th>Urges</th><th>Resisted</th><th>Delayed</th><th>Had it</th><th>${esc(unit)}s</th><th>Avg craving</th></tr></thead><tbody>${dayRows}</tbody></table>
<h2>Patterns</h2>
<div class="cols"><div><strong>Top triggers</strong>${list(w.triggers, "No triggers logged")}</div><div><strong>Time of day</strong>${list(w.bands.filter(([, n]) => n > 0), "No urges logged")}</div><div><strong>Mood</strong>${list(w.moods, "No moods logged")}</div></div>
<div class="cols" style="margin-top:12px"><div><strong>Where</strong>${list(w.places, "Not recorded")}</div><div><strong>What helped instead</strong>${list(w.alternatives, "Nothing recorded")}</div><div><strong>Could postpone / do something else</strong><p>${w.postponeYes} of ${w.urges} urges</p></div></div>
<h2>All entries</h2>
${w.entries.length ? `<table><thead><tr><th>When</th><th>Craving</th><th>Trigger</th><th>Mood</th><th>Where / with</th><th>Could postpone?</th><th>Outcome</th><th>Amount</th><th>Notes</th></tr></thead><tbody>${entryRows}</tbody></table>` : `<p class="muted">No entries this week.</p>`}
<p class="foot">Self-reported log. Amount: “less than one” is counted as 0.5.</p>
</body></html>`;
}

export function downloadFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function openPrintableReport(html: string) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
  return true;
}
