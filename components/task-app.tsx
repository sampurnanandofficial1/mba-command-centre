"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Wind, Activity, Archive, BarChart3, BookOpen, BriefcaseBusiness, CalendarDays, CheckCircle2, ChevronRight, CircleAlert, ClipboardList, Clock3, Cpu, ExternalLink, FlaskConical, GraduationCap, LayoutDashboard, Mic, Pencil, Plus, Radio, RefreshCw, Search, Settings2, Sparkles, Trash2, Trophy, Waves, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { quotes } from "@/lib/gita-quotes";
import { apiFetch } from "@/lib/static-api";
import { classifyIntent, findTaskByReference, resolveNavigationTarget } from "@/lib/voice-command";
import { PlannerMonthOverview, PlannerWeekOverview, TimePlanner } from "@/components/time-planner";
import { HabitLogView } from "@/components/habit-log";

// Route relative application API calls to browser storage on GitHub Pages;
// external Google requests and the hosted server build continue normally.
const fetch = apiFetch;

type Task = {
  id: number;
  task_id: string;
  task: string;
  category: string;
  subcategory: string;
  parent_activity: string;
  context: string;
  priority: string;
  status: string;
  date_created: string;
  start_date: string;
  deadline: string;
  deadline_time: string;
  deadline_tbd: number | boolean;
  fixed_event: number | boolean;
  event_date: string;
  event_time: string;
  estimated_hours: string;
  actual_hours: string;
  next_action: string;
  waiting_for: string;
  follow_up_date: string;
  assigned_by: string;
  team_members: string;
  deliverable: string;
  stage: string;
  venue: string;
  link: string;
  notes: string;
  complete: number | boolean;
  completion_date: string;
  deadline_reliability: string;
};
type RoutineDefinition = {
  id: number;
  name: string;
  time: string;
  sort_order: number;
};
type RoutineHistory = {
  routine: string;
  completion_date: string;
  complete: number | boolean;
};
type View = "today" | "urges" | "master" | "weekly" | "calendar" | "analytics" | "Case Competition" | "Classes" | "Exams" | "Research" | "Placements" | "Other" | "archive" | "settings" | "quotes" | "setup";
type CalendarEvent = {
  id: string;
  calendarId: string;
  calendarName: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  htmlLink: string;
  color: string;
};
type CalendarState = {
  configured: boolean;
  connected: boolean;
  account: string;
  events: CalendarEvent[];
  calendars: number;
  loading: boolean;
  error: string;
  needsReconnect: boolean;
  lastSync: number | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  refresh: () => Promise<void>;
};

const categories = ["Case Competition", "Classes", "Exams", "Research", "Placements", "Other"];
const priorities = ["P0", "P1", "P2", "P3"];
const statuses = ["Not Started", "In Progress", "Waiting", "Blocked", "Submitted", "Completed", "Cancelled"];
const expectedCalendarAccount = "pgp41221@iiml.ac.in";
const calendarApiBase = String((import.meta.env as unknown as Record<string, string | undefined>).VITE_CALENDAR_API_URL ?? "https://mba-calendar-api-aczjpccpla-el.a.run.app").replace(/\/$/, "");
// The full 365-day, Dharma-centred rotation lives in lib/gita-quotes.ts.
const nav: {
  group: string;
  items: {
    id: View;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}[] = [
  {
    group: "FOCUS",
    items: [
      { id: "today", label: "Today", icon: LayoutDashboard },
      { id: "weekly", label: "Weekly View", icon: CalendarDays },
      { id: "calendar", label: "Calendar", icon: Clock3 },
      { id: "analytics", label: "Analytics", icon: BarChart3 },
      { id: "urges", label: "Urge Log", icon: Wind },
    ],
  },
  {
    group: "TASKS",
    items: [
      { id: "master", label: "Master Tasks", icon: ClipboardList },
      { id: "Case Competition", label: "Case Comps", icon: Trophy },
      { id: "Classes", label: "Classes", icon: GraduationCap },
      { id: "Exams", label: "Exams", icon: BookOpen },
      { id: "Research", label: "Research", icon: FlaskConical },
      { id: "Placements", label: "Placements", icon: BriefcaseBusiness },
      { id: "Other", label: "Other", icon: ChevronRight },
    ],
  },
  {
    group: "REFERENCE",
    items: [
      { id: "archive", label: "Archive", icon: Archive },
      { id: "settings", label: "Settings", icon: Settings2 },
      { id: "quotes", label: "Quotes", icon: Sparkles },
      { id: "setup", label: "How it works", icon: CheckCircle2 },
    ],
  },
];
const formFields: {
  key: keyof Task;
  label: string;
  type?: string;
  options?: string[];
  wide?: boolean;
}[] = [
  { key: "task", label: "Task", wide: true },
  { key: "category", label: "Category", options: categories },
  { key: "priority", label: "Priority", options: priorities },
  { key: "status", label: "Status", options: statuses },
  { key: "context", label: "Subject / Project" },
  { key: "deadline", label: "Deadline", type: "date" },
  { key: "deadline_time", label: "Deadline Time", type: "time" },
  { key: "estimated_hours", label: "Estimated Hours", type: "number" },
  { key: "next_action", label: "Next Action", wide: true },
  { key: "link", label: "Reference Link", type: "url", wide: true },
];

function indiaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function daysBetween(a: string, b: string) {
  if (!a || !b) return 9999;
  return Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400000);
}
function fmtDate(v: string) {
  if (!v) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(v + "T12:00:00Z"));
}
function done(t: Task) {
  return Boolean(t.complete) || t.status === "Completed" || t.status === "Cancelled";
}
function urgency(t: Task, today: string) {
  const d = daysBetween(t.deadline, today);
  if (done(t)) return "DONE";
  if (d < 0) return "DO NOW";
  if (d === 0) return "TODAY";
  if (d <= 3) return "SOON";
  return "LATER";
}
function timeLeft(t: Task, today: string) {
  const d = daysBetween(t.deadline, today);
  if (!t.deadline) return "No deadline";
  if (d < 0) return `Overdue by ${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"}`;
  if (d === 0) return "Due today";
  return `${d} day${d === 1 ? "" : "s"} left`;
}
function priorityRank(p: string) {
  return priorities.indexOf(p) === -1 ? 9 : priorities.indexOf(p);
}
function taskSort(a: Task, b: Task, today: string) {
  return priorityRank(a.priority) - priorityRank(b.priority) || daysBetween(a.deadline, today) - daysBetween(b.deadline, today);
}
const emptyTask = (today: string): Partial<Task> => ({
  task: "",
  category: "Other",
  subcategory: "",
  parent_activity: "",
  context: "",
  priority: "P2",
  status: "Not Started",
  date_created: today,
  start_date: today,
  deadline: "",
  deadline_time: "",
  deadline_tbd: false,
  fixed_event: false,
  event_date: "",
  event_time: "",
  estimated_hours: "",
  actual_hours: "",
  next_action: "",
  waiting_for: "",
  follow_up_date: "",
  assigned_by: "",
  team_members: "",
  deliverable: "",
  stage: "",
  venue: "",
  link: "",
  notes: "",
});

function addDays(date: string, count: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}
function calendarDate(value: string) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function calendarTime(value: string, allDay: boolean) {
  if (allDay) return "All day";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}
function calendarEventDate(value: string) {
  const day = calendarDate(value);
  if (!day) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(day + "T12:00:00+05:30"));
}
function calendarEventTimeRange(event: CalendarEvent) {
  if (event.allDay) return "All day";
  return `${calendarTime(event.start, false)} – ${calendarTime(event.end, false)}`;
}
function startOfWeek(date: string) {
  const d = new Date(date + "T12:00:00Z");
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - (day === 0 ? 6 : day - 1));
  return d.toISOString().slice(0, 10);
}
function useGoogleCalendar(today: string): CalendarState {
  const [connected, setConnected] = React.useState(false);
  const [account, setAccount] = React.useState("");
  const [events, setEvents] = React.useState<CalendarEvent[]>([]);
  const [calendars, setCalendars] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [needsReconnect, setNeedsReconnect] = React.useState(false);
  const [lastSync, setLastSync] = React.useState<number | null>(null);
  const sync = React.useCallback(async () => {
    if (!calendarApiBase) {
      setConnected(false);
      setEvents([]);
      setCalendars(0);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const timeMin = new Date(addDays(today, -35) + "T00:00:00+05:30").toISOString();
      const timeMax = new Date(addDays(today, 70) + "T23:59:59+05:30").toISOString();
      const params = new URLSearchParams({
        timeMin,
        timeMax,
        timeZone: "Asia/Kolkata",
      });
      let response: Response;
      try {
        response = await globalThis.fetch(`${calendarApiBase}/api/events?${params}`);
      } catch {
        setNeedsReconnect(false);
        throw new Error("The calendar service isn't responding right now. It will try again automatically every minute.");
      }
      const data = (await response.json().catch(() => ({}))) as {
        events?: CalendarEvent[];
        calendars?: number;
        account?: string;
        error?: string;
      };
      if (!response.ok) {
        // Only a missing or rejected Google authorization needs the administrator reconnect flow;
        // outages (5xx) just need a retry.
        setNeedsReconnect(response.status < 500 && /connect|authori[sz]|token|consent|refresh/i.test(data.error ?? ""));
        throw new Error(response.status >= 500 && !data.error ? "The calendar service isn't responding right now. It will try again automatically every minute." : data.error || "Google Calendar could not be synchronized.");
      }
      setNeedsReconnect(false);
      setEvents((data.events ?? []).sort((a, b) => a.start.localeCompare(b.start)));
      setCalendars(data.calendars ?? 0);
      setAccount(data.account ?? expectedCalendarAccount);
      setConnected(true);
      setLastSync(Date.now());
    } catch (e) {
      setConnected(false);
      setEvents([]);
      setCalendars(0);
      setError(e instanceof Error ? e.message : "Google Calendar could not be synchronized.");
    } finally {
      setLoading(false);
    }
  }, [today]);
  const refresh = React.useCallback(async () => {
    await sync();
  }, [sync]);
  const connect = React.useCallback(async () => {
    const accessCode = window.prompt("Enter the Google Calendar administrator access code:");
    if (accessCode === null) return;
    if (!accessCode.trim()) {
      setError("Administrator access code is required to connect Google Calendar.");
      return;
    }
    window.location.assign(`${calendarApiBase}/auth/google?access_code=${encodeURIComponent(accessCode.trim())}`);
  }, []);
  const disconnect = React.useCallback(() => {
    setConnected(false);
    setAccount("");
    setEvents([]);
    setCalendars(0);
    setLastSync(null);
    setError("");
  }, []);
  React.useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const oauthError = hash.get("calendar_error");
    if (hash.has("calendar_connected") || oauthError) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (oauthError) setError(decodeURIComponent(oauthError));
    void sync();
  }, [sync]);
  React.useEffect(() => {
    // Keep retrying while disconnected too, so a short outage recovers without a reload.
    const timer = window.setInterval(() => {
      void refresh();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  return {
    configured: Boolean(calendarApiBase),
    connected,
    account,
    events,
    calendars,
    loading,
    error,
    needsReconnect,
    lastSync,
    connect,
    disconnect,
    refresh,
  };
}
function parseVoiceTask(command: string, today: string): Partial<Task> {
  const lower = command.toLowerCase();
  let category = "Other";
  if (/case comp|competition|deck|pitch/.test(lower)) category = "Case Competition";
  else if (/class|course|assignment|lecture|professor/.test(lower)) category = "Classes";
  else if (/exam|quiz|test|revision|revise/.test(lower)) category = "Exams";
  else if (/research|paper|literature|dataset|analysis/.test(lower)) category = "Research";
  else if (/placement|interview|resume|company|job|application/.test(lower)) category = "Placements";
  let priority = "P2";
  if (/\bp0\b|critical|urgent|highest priority/.test(lower)) priority = "P0";
  else if (/\bp1\b|high priority|important/.test(lower)) priority = "P1";
  else if (/\bp3\b|low priority|whenever/.test(lower)) priority = "P3";
  let deadline = "";
  if (/\btoday\b/.test(lower)) deadline = today;
  else if (/\btomorrow\b/.test(lower)) deadline = addDays(today, 1);
  else if (/next week/.test(lower)) deadline = addDays(today, 7);
  const iso = lower.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) deadline = iso[0];
  const time = lower.match(/\b(?:at|by)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  let deadlineTime = "";
  if (time) {
    let h = Number(time[1]);
    if (time[3] === "pm" && h < 12) h += 12;
    if (time[3] === "am" && h === 12) h = 0;
    deadlineTime = `${String(h).padStart(2, "0")}:${time[2] ?? "00"}`;
  }
  const hours = lower.match(/(?:for|estimated?)\s+(\d+(?:\.\d+)?)\s*hours?/);
  let task = command.replace(/^(hey\s+jarvis[, ]*|jarvis[, ]*)?(add|create|make|schedule)\s+(a\s+)?(new\s+)?task\s*(to|for)?\s*/i, "").replace(/^remind me to\s+/i, "");
  task = task
    .replace(/\s+(today|tomorrow|next week)\b.*$/i, "")
    .replace(/\s+(with|at)\s+(p[0-3]|critical|urgent|high|medium|low)\s+priority.*$/i, "")
    .trim();
  if (!task) task = command.trim();
  return {
    ...emptyTask(today),
    task,
    category,
    priority,
    deadline,
    deadline_time: deadlineTime,
    estimated_hours: hours?.[1] ?? "",
    notes: `Voice command: ${command}`,
  };
}

function PriorityBadge({ value }: { value: string }) {
  const v = value || "P2";
  return <Badge className={`priority ${v.toLowerCase()}`}>{v}</Badge>;
}
function StatusBadge({ value }: { value: string }) {
  const v = value || "Not Started";
  return (
    <Badge variant="outline" className={`status status-${v.toLowerCase().replaceAll(" ", "-")}`}>
      {v}
    </Badge>
  );
}

export function TaskApp() {
  return <TaskAppCore />;
}

function TaskAppCore() {
  const today = indiaToday();
  const calendar = useGoogleCalendar(today);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [view, setView] = React.useState<View>("today");
  const [urgeLogRequested, setUrgeLogRequested] = React.useState(false);
  const clearUrgeLogRequest = React.useCallback(() => setUrgeLogRequested(false), []);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [editor, setEditor] = React.useState<Partial<Task> | null>(null);
  const [voiceOpen, setVoiceOpen] = React.useState(false);
  const [habitsOpen, setHabitsOpen] = React.useState(false);
  const [routineState, setRoutineState] = React.useState<Record<string, boolean>>({});
  const [routineDefinitions, setRoutineDefinitions] = React.useState<RoutineDefinition[]>([]);
  const [routineHistory, setRoutineHistory] = React.useState<RoutineHistory[]>([]);
  const load = React.useCallback(async () => {
    try {
      setLoading(true);
      const r = await apiFetch("/api/tasks");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setTasks((d.tasks as Partial<Task>[]).map((t) => ({ ...emptyTask(t.date_created || today), ...t }) as Task));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load tasks");
    } finally {
      setLoading(false);
    }
  }, [today]);
  const loadRoutines = React.useCallback(async () => {
    try {
      const r = await apiFetch(`/api/routines?date=${today}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setRoutineDefinitions(d.definitions ?? []);
      setRoutineHistory(d.history ?? []);
      setRoutineState(Object.fromEntries((d.routines ?? []).map((x: { routine: string; complete: number }) => [x.routine, Boolean(x.complete)])));
    } catch {
      toast.error("Habit data could not be loaded");
    }
  }, [today]);
  React.useEffect(() => {
    void load();
    void loadRoutines();
  }, [load, loadRoutines]);
  const saveTask = React.useCallback(
    async (value: Partial<Task>) => {
      const isEdit = Boolean(value.task_id);
      const payload = { ...value };
      if (payload.complete) {
        payload.status = "Completed";
        payload.completion_date = payload.completion_date || today;
      }
      const r = await apiFetch("/api/tasks", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setTasks((old) => (isEdit ? old.map((t) => (t.task_id === d.task.task_id ? d.task : t)) : [...old, d.task]));
      setEditor(null);
      toast.success(isEdit ? "Task updated" : "Task added to MASTER TASKS");
    },
    [today],
  );
  const toggleComplete = async (t: Task, value: boolean) => {
    const r = await apiFetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_id: t.task_id,
        complete: value,
        status: value ? "Completed" : "Not Started",
        completion_date: value ? today : "",
      }),
    });
    const d = await r.json();
    if (r.ok) {
      setTasks((old) => old.map((x) => (x.task_id === t.task_id ? d.task : x)));
      toast.success(value ? "Moved to Archive" : "Task reopened");
    } else toast.error(d.error);
  };
  const toggleRoutine = async (name: string, value: boolean) => {
    setRoutineState((s) => ({ ...s, [name]: value }));
    setRoutineHistory((old) => {
      const rest = old.filter((x) => !(x.routine === name && x.completion_date === today));
      return [...rest, { routine: name, completion_date: today, complete: value }];
    });
    const r = await apiFetch("/api/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ routine: name, date: today, complete: value }),
    });
    if (!r.ok) {
      toast.error("Routine update could not be saved");
      void loadRoutines();
    }
  };
  React.useEffect(() => {
    const ctx = (
      document as Document & {
        modelContext?: { registerTool: (t: unknown, o?: unknown) => unknown };
      }
    ).modelContext;
    if (!ctx?.registerTool) return;
    const ac = new AbortController();
    void Promise.resolve(
      ctx.registerTool(
        {
          name: "add_master_task",
          title: "Add master task",
          description: "Create a task in the single MASTER TASKS database.",
          inputSchema: {
            type: "object",
            properties: {
              task: { type: "string" },
              category: { type: "string" },
              priority: { type: "string" },
              deadline: { type: "string" },
            },
            required: ["task"],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, untrustedContentHint: false },
          execute: async (input: unknown) => {
            const v = input as {
              task: string;
              category?: string;
              priority?: string;
              deadline?: string;
            };
            await saveTask({ ...emptyTask(today), ...v });
            return { created: true, task: v.task };
          },
        },
        { signal: ac.signal },
      ),
    ).catch(() => {});
    return () => ac.abort();
  }, [today, saveTask]);
  const active = tasks.filter((t) => !done(t));
  const overdue = active.filter((t) => t.deadline && daysBetween(t.deadline, today) < 0);
  const dueToday = active.filter((t) => t.deadline === today);
  const upcoming = active
    .filter((t) => {
      const d = daysBetween(t.deadline, today);
      return d > 0 && d <= 7;
    })
    .sort((a, b) => taskSort(a, b, today));
  const top3 = [...active].sort((a, b) => taskSort(a, b, today)).slice(0, 3);
  const quote = quotes[Math.max(0, Math.floor(Date.parse(today + "T00:00:00Z") / 86400000)) % quotes.length];
  const pageTitle = view === "Case Competition" ? "Case Comps" : view === "master" ? "Master Tasks" : view === "urges" ? "Urge Log" : view.replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="offcanvas" className="app-sidebar">
        <SidebarHeader className="brand">
          <div className="brand-mark">
            <span className="reactor-core" />
          </div>
          <div>
            <strong>J.A.R.V.I.S. TASK CORE</strong>
            <span>Strategic command interface</span>
          </div>
        </SidebarHeader>
        <SidebarContent>
          {nav.map((group) => (
            <SidebarGroup key={group.group}>
              <SidebarGroupLabel>{group.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton isActive={view === item.id} onClick={() => setView(item.id)}>
                        <item.icon />
                        <span>{item.label}</span>
                        {item.id === "today" && overdue.length > 0 ? <Badge className="ml-auto overdue-count">{overdue.length}</Badge> : null}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <div className="source-note">
            <span className="live-dot" />
            <div>
              <strong>MASTER CORE ONLINE</strong>
              <small>All subsystems synchronized</small>
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="app-shell">
        <div className="hud-grid" />
        <header className="topbar">
          <div className="topbar-left">
            <SidebarTrigger aria-label="Open navigation" />
            <div>
              <span className="eyebrow">STARK-INSPIRED PRODUCTIVITY INTELLIGENCE</span>
              <h1>{pageTitle}</h1>
            </div>
          </div>
          <div className="jarvis-status">
            <span />
            <Cpu />
            SYSTEM ONLINE
          </div>
          <div className="topbar-actions">
            <div className="search-box">
              <Search />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Scan task database…" />
            </div>
            <Button
              className="urge-trigger"
              variant="outline"
              onClick={() => {
                setView("urges");
                setUrgeLogRequested(true);
              }}
            >
              <Wind />
              <span>Log urge</span>
            </Button>
            <Button className="voice-trigger" variant="outline" onClick={() => setVoiceOpen(true)}>
              <Mic />
              <span>Voice</span>
            </Button>
            <Button
              onClick={() => {
                setView("master");
                setEditor(emptyTask(today));
              }}
            >
              <Plus />
              Add Task
            </Button>
          </div>
        </header>
        <main className="workspace">
          {view === "urges" ? (
            <HabitLogView openRequested={urgeLogRequested} onOpenHandled={clearUrgeLogRequest} />
          ) : error ? (
            <div className="error-state">
              <CircleAlert />
              <div>
                <strong>Couldn’t load your task database</strong>
                <p>{error}</p>
              </div>
              <Button variant="outline" onClick={load}>
                Try again
              </Button>
            </div>
          ) : loading ? (
            <Loading />
          ) : view === "today" ? (
            <TodayView quote={quote} today={today} dueToday={dueToday} overdue={overdue} upcoming={upcoming} top3={top3} routineState={routineState} routineDefinitions={routineDefinitions} onRoutine={toggleRoutine} onManageHabits={() => setHabitsOpen(true)} onComplete={toggleComplete} calendar={calendar} onOpenSettings={() => setView("settings")} />
          ) : view === "master" ? (
            <MasterView tasks={tasks} today={today} search={search} onEdit={setEditor} onComplete={toggleComplete} />
          ) : view === "weekly" ? (
            <WeeklyView tasks={[...dueToday, ...upcoming]} today={today} calendar={calendar} onOpenSettings={() => setView("settings")} />
          ) : view === "calendar" ? (
            <CalendarView tasks={active} today={today} calendar={calendar} onOpenSettings={() => setView("settings")} />
          ) : view === "analytics" ? (
            <AnalyticsView tasks={tasks} today={today} routines={routineDefinitions} history={routineHistory} />
          ) : categories.includes(view) ? (
            <TaskList title={pageTitle} subtitle="Automatic read-only category view. Edit records in MASTER TASKS." tasks={active.filter((t) => t.category === view)} today={today} />
          ) : view === "archive" ? (
            <TaskList title="Archive" subtitle="Completed and cancelled tasks move here automatically." tasks={tasks.filter(done)} today={today} archive />
          ) : view === "settings" ? (
            <SettingsView tasks={tasks} routines={routineDefinitions} onManageHabits={() => setHabitsOpen(true)} />
          ) : view === "quotes" ? (
            <QuotesView />
          ) : (
            <SetupView />
          )}
        </main>
        <button className="assistant-orb" aria-label="Open voice assistant" onClick={() => setVoiceOpen(true)}>
          <span className="orb-ring" />
          <Mic />
          <small>JARVIS</small>
        </button>
        <VoiceAssistant
          open={voiceOpen}
          today={today}
          tasks={tasks}
          onClose={() => setVoiceOpen(false)}
          onPrefill={(task) => {
            setVoiceOpen(false);
            setView("master");
            setEditor(task);
          }}
          onAdd={async (task) => {
            await saveTask(task);
            setVoiceOpen(false);
            setView("master");
          }}
          onNavigate={setView}
          onCompleteTask={async (t) => toggleComplete(t, true)}
        />
        <TaskEditor value={editor} onClose={() => setEditor(null)} onSave={saveTask} />
        <HabitsManager open={habitsOpen} routines={routineDefinitions} onClose={() => setHabitsOpen(false)} onChanged={loadRoutines} />
      </SidebarInset>
      <Toaster position="top-right" />
    </SidebarProvider>
  );
}

function Loading() {
  return (
    <div className="loading-grid">
      {[1, 2, 3, 4, 5, 6].map((x) => (
        <Skeleton key={x} className={x < 5 ? "h-28 rounded-2xl" : "h-80 rounded-2xl"} />
      ))}
    </div>
  );
}
function TodayView({ quote, today, dueToday, overdue, upcoming, top3, routineState, routineDefinitions, onRoutine, onManageHabits, onComplete, calendar, onOpenSettings }: { quote: string[]; today: string; dueToday: Task[]; overdue: Task[]; upcoming: Task[]; top3: Task[]; routineState: Record<string, boolean>; routineDefinitions: RoutineDefinition[]; onRoutine: (n: string, v: boolean) => void; onManageHabits: () => void; onComplete: (t: Task, v: boolean) => void; calendar: CalendarState; onOpenSettings: () => void }) {
  const completedToday = 0,
    allToday = dueToday.length + completedToday,
    progress = allToday ? Math.round((completedToday / allToday) * 100) : 100;
  return (
    <div className="today-grid">
      <section className="quote-card">
        <div className="quote-symbol">ॐ</div>
        <div>
          <span className="eyebrow">TODAY’S BHAGAVAD GITA REFLECTION</span>
          <p className="sanskrit">{quote[0]}</p>
          <p className="translation">{quote[1]}</p>
          <p className="meaning">{quote[2]}</p>
        </div>
      </section>
      <GoogleCalendarPanel mode="AGENDA" date={today} title="Today on Google Calendar" calendar={calendar} onOpenSettings={onOpenSettings} />
      <section className="kpi-strip">
        <Kpi label="Due today" value={String(dueToday.length)} tone="blue" />
        <Kpi label="Remaining" value={String(dueToday.length)} tone="amber" />
        <Kpi label="Overdue" value={String(overdue.length)} tone="red" />
        <Kpi label="Critical ≤7d" value={String(upcoming.filter((t) => t.priority === "P0").length)} tone="purple" />
        <div className="progress-kpi">
          <div>
            <span>Daily progress</span>
            <strong>{progress}%</strong>
          </div>
          <Progress value={progress} />
          <small>
            {new Intl.DateTimeFormat("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            }).format(new Date(today + "T12:00:00Z"))}
          </small>
        </div>
      </section>
      <Card className="top3-card">
        <CardHeader>
          <CardTitle>Today’s Top 3</CardTitle>
          <Badge variant="outline">Highest urgency</Badge>
        </CardHeader>
        <CardContent>
          {top3.length ? (
            top3.map((t, i) => (
              <div className="focus-task" key={t.task_id}>
                <span className="rank">0{i + 1}</span>
                <div className="focus-copy">
                  <div>
                    <PriorityBadge value={t.priority} />
                    <span>{t.category}</span>
                  </div>
                  <strong>{t.task}</strong>
                  <small>{t.next_action || timeLeft(t, today)}</small>
                </div>
                <span className={`urgency ${urgency(t, today).replace(" ", "-").toLowerCase()}`}>{urgency(t, today)}</span>
              </div>
            ))
          ) : (
            <Empty label="No active tasks. Enjoy the clear runway." />
          )}
        </CardContent>
      </Card>
      <div className="today-column">
        <Card>
          <CardHeader>
            <CardTitle>Due today</CardTitle>
            <Badge>{dueToday.length}</Badge>
          </CardHeader>
          <CardContent className="compact-list">{dueToday.length ? dueToday.map((t) => <CheckTask key={t.task_id} task={t} today={today} onComplete={onComplete} />) : <Empty label="Nothing due today" />}</CardContent>
        </Card>
      </div>
      <TimePlanner today={today} embedded routines={routineDefinitions} routineState={routineState} onRoutine={onRoutine} onManageHabits={onManageHabits} />
      <Card>
        <CardHeader>
          <CardTitle>Overdue</CardTitle>
          <Badge className="danger-badge">{overdue.length}</Badge>
        </CardHeader>
        <CardContent className="compact-list">{overdue.length ? overdue.map((t) => <CheckTask key={t.task_id} task={t} today={today} onComplete={onComplete} />) : <Empty label="Nothing overdue — excellent." />}</CardContent>
      </Card>
      <Card className="upcoming-card">
        <CardHeader>
          <CardTitle>Upcoming — next 7 days</CardTitle>
          <span className="micro">Limited to actionable deadlines</span>
        </CardHeader>
        <CardContent>
          <TaskRows tasks={upcoming.slice(0, 8)} today={today} />
        </CardContent>
      </Card>
    </div>
  );
}

function CalendarEventItem({ event }: { event: CalendarEvent }) {
  const content = (
    <>
      <span className="event-color" style={{ background: event.color }} />
      <span className="event-time">{calendarEventDate(event.start)} · {calendarEventTimeRange(event)}</span>
      <strong>{event.title}</strong>
      <small>
        {event.calendarName}
        {event.location ? ` · ${event.location}` : ""}
      </small>
    </>
  );
  return event.htmlLink ? (
    <a className="native-calendar-event" href={event.htmlLink} target="_blank" rel="noreferrer">
      {content}
      <ExternalLink />
    </a>
  ) : (
    <div className="native-calendar-event">{content}</div>
  );
}
function GoogleCalendarPanel({ mode, date, title, calendar, onOpenSettings }: { mode: "AGENDA" | "WEEK" | "MONTH"; date?: string; title: string; calendar: CalendarState; onOpenSettings: () => void }) {
  const focus = date ?? indiaToday();
  const start = mode === "AGENDA" ? focus : mode === "WEEK" ? startOfWeek(focus) : `${focus.slice(0, 7)}-01`;
  const end = mode === "AGENDA" ? addDays(start, 1) : mode === "WEEK" ? addDays(start, 7) : addDays(start, 42);
  const visible = calendar.events.filter((event) => {
    const day = calendarDate(event.start);
    return day >= start && day < end;
  });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const content =
    mode === "WEEK" ? (
      <div className="native-week">
        {weekDays.map((day) => (
          <section className={day === focus ? "week-day current" : "week-day"} key={day}>
            <header>
              <span>{new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(new Date(day + "T12:00:00Z"))}</span>
              <strong>{Number(day.slice(8))}</strong>
            </header>
            <div>
              {visible
                .filter((event) => calendarDate(event.start) === day)
                .map((event) => (
                  <CalendarEventItem event={event} key={event.id} />
                ))}
              {visible.every((event) => calendarDate(event.start) !== day) ? <Empty label="No events" /> : null}
            </div>
          </section>
        ))}
      </div>
    ) : (
      <div className="calendar-agenda">{visible.length ? visible.map((event) => <CalendarEventItem event={event} key={event.id} />) : <Empty label="No Google Calendar events in this period" />}</div>
    );
  return (
    <Card className="google-calendar-card">
      <CardHeader>
        <div>
          <span className="calendar-live">
            <i />
            LIVE GOOGLE CALENDAR
          </span>
          <CardTitle>{title}</CardTitle>
          <small className="calendar-access-note">
            {calendar.account || expectedCalendarAccount}
            {calendar.connected ? ` · ${calendar.calendars} calendars synchronized` : " · Google Cloud Run sync"}
          </small>
        </div>
        <div className="calendar-actions">
          <span>{calendar.lastSync ? `Updated ${new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(calendar.lastSync)}` : "Automatic 60-second synchronization"}</span>
          <Button size="sm" variant="outline" onClick={() => void calendar.refresh()} disabled={calendar.loading}>
            <RefreshCw className={calendar.loading ? "spin" : ""} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {calendar.loading && !calendar.events.length ? (
          <div className="calendar-loading">
            <RefreshCw className="spin" />
            Synchronizing Google Calendar…
          </div>
        ) : calendar.error ? (
          <div className="calendar-setup">
            <CircleAlert />
            <div>
              <strong>Calendar temporarily unavailable</strong>
              <p>{calendar.error}</p>
            </div>
            <Button variant="outline" onClick={() => void calendar.refresh()} disabled={calendar.loading}>
              <RefreshCw className={calendar.loading ? "spin" : ""} />
              Try again
            </Button>
            {calendar.needsReconnect ? (
              <Button onClick={() => void calendar.connect()}>
                <ExternalLink />
                Reconnect Google Calendar
              </Button>
            ) : null}
          </div>
        ) : (
          content
        )}
      </CardContent>
    </Card>
  );
}

function WeeklyView({ tasks, today, calendar, onOpenSettings }: { tasks: Task[]; today: string; calendar: CalendarState; onOpenSettings: () => void }) {
  return (
    <section className="page-stack">
      <PlannerWeekOverview today={today} />
      <TaskList title="Next 7 days" subtitle="MASTER TASKS and live Google Calendar activity in one weekly command view." tasks={tasks} today={today} />
      <GoogleCalendarPanel mode="WEEK" date={today} title="Live weekly schedule" calendar={calendar} onOpenSettings={onOpenSettings} />
    </section>
  );
}
function routinesList(definitions: RoutineDefinition[], state: Record<string, boolean>, toggle: (n: string, v: boolean) => void) {
  return definitions.length ? (
    definitions.map(({ name, time }) => (
      <label className={state[name] ? "routine done" : "routine"} key={name}>
        <Checkbox checked={Boolean(state[name])} onCheckedChange={(v) => toggle(name, Boolean(v))} />
        <span>
          <strong>{name}</strong>
          <small>{time || "Any time"}</small>
        </span>
      </label>
    ))
  ) : (
    <Empty label="Add your first habit" />
  );
}
function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`kpi ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function CheckTask({ task, today, onComplete }: { task: Task; today: string; onComplete: (t: Task, v: boolean) => void }) {
  return (
    <div className="check-task">
      <Checkbox checked={Boolean(task.complete)} onCheckedChange={(v) => onComplete(task, Boolean(v))} />
      <div>
        <strong>{task.task}</strong>
        <small>
          {task.task_id} · {timeLeft(task, today)}
        </small>
      </div>
      <PriorityBadge value={task.priority} />
    </div>
  );
}

function MasterView({ tasks, today, search, onEdit, onComplete }: { tasks: Task[]; today: string; search: string; onEdit: (t: Partial<Task>) => void; onComplete: (t: Task, v: boolean) => void }) {
  const filtered = tasks.filter((t) => !search || Object.values(t).join(" ").toLowerCase().includes(search.toLowerCase()));
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">SINGLE SOURCE OF TRUTH</span>
          <h2>Every non-personal task lives here</h2>
          <p>Create, edit, reschedule, prioritise and update tasks only in this view. Everything else is generated automatically.</p>
        </div>
        <div className="master-count">
          <strong>{tasks.length}</strong>
          <span>Total records</span>
        </div>
      </div>
      <Card className="table-card">
        <div className="table-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Done</TableHead>
                <TableHead>Task ID</TableHead>
                <TableHead className="wide">Task</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Start</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Days</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Next action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.task_id} onDoubleClick={() => onEdit(t)} className={done(t) ? "completed-row" : ""}>
                  <TableCell>
                    <Checkbox checked={Boolean(t.complete)} onCheckedChange={(v) => onComplete(t, Boolean(v))} />
                  </TableCell>
                  <TableCell>
                    <button className="id-button" onClick={() => onEdit(t)}>
                      {t.task_id}
                    </button>
                  </TableCell>
                  <TableCell>
                    <button className="task-button" onClick={() => onEdit(t)}>
                      {t.task}
                    </button>
                    <small>{t.context}</small>
                  </TableCell>
                  <TableCell>{t.category}</TableCell>
                  <TableCell>
                    <PriorityBadge value={t.priority} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={t.status} />
                  </TableCell>
                  <TableCell>{fmtDate(t.start_date)}</TableCell>
                  <TableCell>
                    {fmtDate(t.deadline)}
                    <small>{t.deadline_time}</small>
                  </TableCell>
                  <TableCell>{t.deadline ? daysBetween(t.deadline, today) : "—"}</TableCell>
                  <TableCell>
                    <span className={`urgency ${urgency(t, today).replace(" ", "-").toLowerCase()}`}>{urgency(t, today)}</span>
                  </TableCell>
                  <TableCell className="next-action">{t.next_action || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </section>
  );
}

function TaskList({ title, subtitle, tasks, today, archive = false }: { title: string; subtitle: string; tasks: Task[]; today: string; archive?: boolean }) {
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">{archive ? "AUTOMATIC RECORD" : "READ-ONLY VIEW"}</span>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <Badge variant="outline">
          {tasks.length} task{tasks.length === 1 ? "" : "s"}
        </Badge>
      </div>
      <Card>
        <CardContent className="view-list">
          {tasks.length ? (
            tasks.map((t) => (
              <div className="view-task" key={t.task_id}>
                <div className="view-date">
                  <strong>{t.deadline ? new Date(t.deadline + "T12:00:00Z").getUTCDate() : "—"}</strong>
                  <span>
                    {t.deadline
                      ? new Intl.DateTimeFormat("en", {
                          month: "short",
                        }).format(new Date(t.deadline + "T12:00:00Z"))
                      : "No date"}
                  </span>
                </div>
                <div className="view-copy">
                  <div>
                    <span className="task-id">{t.task_id}</span>
                    <PriorityBadge value={t.priority} />
                    <StatusBadge value={t.status} />
                  </div>
                  <h3>{t.task}</h3>
                  <p>{t.next_action || t.context || "No next action recorded"}</p>
                  <div className="meta-row">
                    <span>{t.category}</span>
                    <span>{t.context}</span>
                    <span>{archive ? (t.completion_date ? `Completed ${fmtDate(t.completion_date)}` : "Archived") : timeLeft(t, today)}</span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <Empty label="No tasks in this view" />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
function TaskRows({ tasks, today }: { tasks: Task[]; today: string }) {
  return tasks.length ? (
    <div className="task-rows">
      {tasks.map((t) => (
        <div key={t.task_id}>
          <span className="task-id">{t.task_id}</span>
          <PriorityBadge value={t.priority} />
          <div>
            <strong>{t.task}</strong>
            <small>
              {t.category} · {t.context}
            </small>
          </div>
          <span>{fmtDate(t.deadline)}</span>
          <StatusBadge value={t.status} />
          <span className="days-left">{timeLeft(t, today)}</span>
        </div>
      ))}
    </div>
  ) : (
    <Empty label="No deadlines in this window" />
  );
}
function CalendarView({ tasks, today, calendar, onOpenSettings }: { tasks: Task[]; today: string; calendar: CalendarState; onOpenSettings: () => void }) {
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">MONTHLY COMMAND CALENDAR</span>
          <h2>Tasks, timetable and live events</h2>
          <p>Your adaptive timetable is integrated with MASTER TASK deadlines and the Google Calendar month view.</p>
        </div>
      </div>
      <PlannerMonthOverview today={today} />
      <GoogleCalendarPanel mode="MONTH" date={today} title="Live monthly schedule" calendar={calendar} onOpenSettings={onOpenSettings} />
      <div className="calendar-grid">
        {days.map((day) => {
          const items = tasks.filter((t) => t.deadline === day || t.event_date === day);
          return (
            <Card key={day} className={day === today ? "calendar-day today" : "calendar-day"}>
              <CardHeader>
                <span>{new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(day + "T12:00:00Z"))}</span>
                <strong>{new Date(day + "T12:00:00Z").getUTCDate()}</strong>
              </CardHeader>
              <CardContent>
                {items.map((t) => (
                  <div className={`calendar-item ${t.priority.toLowerCase()}`} key={t.task_id}>
                    {t.deadline_time || t.event_time}
                    <b>{t.task}</b>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
function AnalyticsView({ tasks, today, routines, history }: { tasks: Task[]; today: string; routines: RoutineDefinition[]; history: RoutineHistory[] }) {
  const active = tasks.filter((t) => !done(t)),
    completed = tasks.filter((t) => t.status === "Completed"),
    overdue = active.filter((t) => t.deadline && daysBetween(t.deadline, today) < 0),
    reliability = completed.length ? Math.round((completed.filter((t) => t.deadline_reliability === "On time").length / completed.length) * 100) : 100,
    catData = categories.map((c) => ({
      name: c.replace("Case Competition", "Case Comps"),
      value: active.filter((t) => t.category === c).length,
    })),
    pData = priorities.map((p, i) => ({
      name: p,
      value: active.filter((t) => t.priority === p).length,
      fill: ["#d34a5b", "#d99b22", "#5b7fe5", "#8b97a8"][i],
    })),
    habitStats = routines.map((r) => {
      const completedDates = new Set(history.filter((x) => x.routine === r.name && Boolean(x.complete)).map((x) => x.completion_date));
      let streak = 0;
      for (let i = 0; i < 30; i++) {
        if (completedDates.has(addDays(today, -i))) streak++;
        else break;
      }
      const rate = Math.round((completedDates.size / 30) * 100);
      return {
        ...r,
        rate,
        streak,
        status: rate >= 80 ? "Built" : rate >= 60 ? "Building" : "Needs focus",
      };
    });
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">EXECUTION & HABIT ANALYTICS</span>
          <h2>Signals that improve action</h2>
          <p>Task performance and 30-day habit consistency in one place.</p>
        </div>
      </div>
      <div className="analytics-kpis">
        <Kpi label="Active tasks" value={String(active.length)} tone="blue" />
        <Kpi label="Completed" value={String(completed.length)} tone="green" />
        <Kpi label="Overdue" value={String(overdue.length)} tone="red" />
        <Kpi label="Deadline reliability" value={`${reliability}%`} tone="purple" />
      </div>
      <Card className="habit-analytics">
        <CardHeader>
          <div>
            <CardTitle>Habit development — last 30 days</CardTitle>
            <span className="micro">Built ≥80% · Building 60–79% · Needs focus &lt;60%</span>
          </div>
          <Badge variant="outline">{routines.length} HABITS</Badge>
        </CardHeader>
        <CardContent>
          {habitStats.length ? (
            <div className="habit-stat-grid">
              {habitStats.map((h) => (
                <div className="habit-stat" key={h.id}>
                  <div className="habit-stat-head">
                    <div>
                      <strong>{h.name}</strong>
                      <small>
                        {h.time || "Any time"} · {h.streak} day streak
                      </small>
                    </div>
                    <span className={`habit-state ${h.status.toLowerCase().replace(" ", "-")}`}>{h.status}</span>
                  </div>
                  <div className="habit-progress">
                    <i style={{ width: `${h.rate}%` }} />
                  </div>
                  <footer>
                    <span>30-day completion</span>
                    <b>{h.rate}%</b>
                  </footer>
                </div>
              ))}
            </div>
          ) : (
            <Empty label="Add habits on TODAY to begin tracking progress" />
          )}
        </CardContent>
      </Card>
      <div className="chart-grid">
        <Card>
          <CardHeader>
            <CardTitle>Active workload by category</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ value: { label: "Tasks", color: "#4f6fe8" } }} className="h-[320px] w-full">
              <BarChart data={catData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" fill="var(--color-value)" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Open tasks by priority</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ value: { label: "Tasks" } }} className="h-[320px] w-full">
              <PieChart>
                <Pie data={pData} dataKey="value" nameKey="name" innerRadius={68} outerRadius={105} paddingAngle={4}>
                  {pData.map((x) => (
                    <Cell key={x.name} fill={x.fill} />
                  ))}
                </Pie>
                <ChartTooltip content={<ChartTooltipContent />} />
              </PieChart>
            </ChartContainer>
            <div className="legend">
              {pData.map((x) => (
                <span key={x.name}>
                  <i style={{ background: x.fill }} />
                  {x.name}: {x.value}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
function SettingsView({ tasks, routines, onManageHabits }: { tasks: Task[]; routines: RoutineDefinition[]; onManageHabits: () => void }) {
  const subjects = Array.from(new Set(tasks.map((t) => t.context).filter(Boolean)));
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">SETTINGS & MASTER LISTS</span>
          <h2>The vocabulary behind your tracker</h2>
          <p>New values entered in MASTER TASKS appear here automatically.</p>
        </div>
      </div>
      <div className="settings-grid">
        <ListCard title="Categories" items={Array.from(new Set([...categories, ...tasks.map((t) => t.category)]))} />
        <ListCard title="Priorities" items={priorities} />
        <ListCard title="Statuses" items={statuses} />
        <ListCard title="Subjects, companies & projects" items={subjects} />
        <Card>
          <CardHeader>
            <CardTitle>Personal daily routines</CardTitle>
            <Button size="sm" variant="outline" onClick={onManageHabits}>
              <Pencil />
              Edit
            </Button>
          </CardHeader>
          <CardContent className="chip-list">
            {routines.map((x) => (
              <span key={x.id}>
                {x.name} · {x.time || "Any time"}
              </span>
            ))}
          </CardContent>
        </Card>
        <ListCard title="Competition & placement stages" items={Array.from(new Set(tasks.map((t) => t.stage).filter(Boolean)))} />
      </div>
    </section>
  );
}
function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <Badge variant="outline">{items.length}</Badge>
      </CardHeader>
      <CardContent className="chip-list">{items.length ? items.map((x) => <span key={x}>{x}</span>) : <Empty label="Values will appear as tasks are added" />}</CardContent>
    </Card>
  );
}
function QuotesView() {
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">365-DAY BHAGAVAD GITA LIBRARY</span>
          <h2>Duty, discipline and purposeful action</h2>
          <p>One Dharma-centred reflection for every day of the year, rotating automatically on TODAY.</p>
        </div>
        <Badge variant="outline">{quotes.length} DAYS</Badge>
      </div>
      <div className="quote-library">
        {quotes.map((q, i) => (
          <Card key={i}>
            <span className="quote-number">{String(i + 1).padStart(3, "0")}</span>
            <p className="sanskrit">{q[0]}</p>
            <p className="translation">{q[1]}</p>
            <p className="meaning">{q[2]}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}
function SetupView() {
  return (
    <section className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">SYSTEM ARCHITECTURE</span>
          <h2>One place to maintain every task</h2>
          <p>The website preserves the sheet’s single-source-of-truth behaviour.</p>
        </div>
      </div>
      <div className="flow">
        <Card>
          <strong>1</strong>
          <h3>Capture in MASTER TASKS</h3>
          <p>Add, edit, reschedule, prioritise or update any non-personal task in one place.</p>
        </Card>
        <ChevronRight />
        <Card>
          <strong>2</strong>
          <h3>Automatic views</h3>
          <p>TODAY, weekly, calendar, category, analytics and archive views react immediately.</p>
        </Card>
        <ChevronRight />
        <Card>
          <strong>3</strong>
          <h3>Execute with confidence</h3>
          <p>Completion checkboxes update the same master record; no duplicate status exists.</p>
        </Card>
      </div>
      <Card className="rule-card">
        <CircleAlert />
        <div>
          <h3>Personal routines are the only exception</h3>
          <p>Your editable daily habits live on TODAY, reset each India-time day, and build a 30-day progress history in Analytics.</p>
        </div>
      </Card>
    </section>
  );
}
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
function VoiceAssistant({ open, today, tasks, onClose, onPrefill, onAdd, onNavigate, onCompleteTask }: { open: boolean; today: string; tasks: Task[]; onClose: () => void; onPrefill: (t: Partial<Task>) => void; onAdd: (t: Partial<Task>) => Promise<void>; onNavigate: (view: View) => void; onCompleteTask: (t: Task) => Promise<void> }) {
  const [command, setCommand] = React.useState("");
  const [listening, setListening] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const recognition = React.useRef<SpeechRecognitionLike | null>(null);
  const intent = command.trim() ? classifyIntent(command) : null;
  const parsed = parseVoiceTask(command, today);
  const navigationTarget = intent === "navigate" ? resolveNavigationTarget(command) : null;
  const matchedTask =
    intent === "complete_task"
      ? findTaskByReference(
          command,
          tasks.filter((t) => !done(t)),
        )
      : null;
  React.useEffect(() => () => recognition.current?.stop(), []);
  const start = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      toast.error("Voice recognition is not supported here. Type your command instead.");
      return;
    }
    const r = new Ctor();
    recognition.current = r;
    r.lang = "en-IN";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      setCommand(text);
    };
    r.onerror = (e) => {
      setListening(false);
      toast.error(e.error === "not-allowed" ? "Microphone permission was not granted." : "I could not hear that clearly. Please try again.");
    };
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };
  const execute = async () => {
    if (intent === "cancel") {
      onClose();
      return;
    }
    if (intent === "navigate") {
      if (!navigationTarget) {
        toast.error("I didn’t catch which view to open.");
        return;
      }
      onNavigate(navigationTarget as View);
      toast.success(`Switched to ${navigationTarget}.`);
      onClose();
      return;
    }
    if (intent === "complete_task") {
      if (!matchedTask) {
        toast.error("I couldn’t find a matching task to complete.");
        return;
      }
      try {
        setSaving(true);
        await onCompleteTask(matchedTask);
        toast.success(`Marked "${matchedTask.task}" complete.`);
        onClose();
      } finally {
        setSaving(false);
      }
      return;
    }
    if (!parsed.task?.trim()) {
      toast.error("Please dictate or type a task first.");
      return;
    }
    try {
      setSaving(true);
      await onAdd(parsed);
      toast.success("Command executed. All views synchronized.");
    } finally {
      setSaving(false);
    }
  };
  const executeLabel = intent === "navigate" ? "Go" : intent === "complete_task" ? "Mark complete" : "Add to MASTER TASKS";
  const executeDisabled = !command.trim() || saving || (intent === "navigate" && !navigationTarget) || (intent === "complete_task" && !matchedTask);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          recognition.current?.stop();
          onClose();
        }
      }}
    >
      <DialogContent className="voice-dialog">
        <div className="voice-hud">
          <div className={listening ? "voice-core listening" : "voice-core"}>
            <span />
            <Mic />
          </div>
          <div className="sound-bars">
            {Array.from({ length: 18 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        </div>
        <DialogHeader>
          <div className="dialog-kicker">
            <Radio />
            VOICE COMMAND INTERFACE // ONLINE
          </div>
          <DialogTitle>Good day, Sampurn. What shall I do?</DialogTitle>
          <DialogDescription>Speak naturally. I can add a task, jump to a view, or mark a task complete.</DialogDescription>
        </DialogHeader>
        <div className="command-box">
          <Waves />
          <Textarea aria-label="Voice command" value={command} onChange={(e) => setCommand(e.target.value)} placeholder={"Try: “Add task revise quantitative finance tomorrow at 7 PM” · “Open analytics” · “Mark revise quant finance as done”"} rows={3} />
          <Button className={listening ? "listen-button active" : "listen-button"} onClick={start} disabled={listening}>
            <Mic />
            {listening ? "Listening…" : "Start listening"}
          </Button>
        </div>
        {command ? (
          <div className="interpretation">
            <span className="scan-label">
              <Activity />
              INTENT: {intent?.replace("_", " ").toUpperCase()}
            </span>
            {intent === "navigate" ? (
              <div className="intel-grid">
                <div>
                  <small>DESTINATION</small>
                  <strong>{navigationTarget ?? "Not detected"}</strong>
                </div>
              </div>
            ) : intent === "complete_task" ? (
              <div className="intel-grid">
                <div>
                  <small>TASK</small>
                  <strong>{matchedTask?.task ?? "No match found"}</strong>
                </div>
              </div>
            ) : intent === "cancel" ? (
              <div className="intel-grid">
                <div>
                  <small>ACTION</small>
                  <strong>Close voice assistant</strong>
                </div>
              </div>
            ) : (
              <div className="intel-grid">
                <div>
                  <small>TASK</small>
                  <strong>{parsed.task}</strong>
                </div>
                <div>
                  <small>CATEGORY</small>
                  <strong>{parsed.category}</strong>
                </div>
                <div>
                  <small>PRIORITY</small>
                  <strong>{parsed.priority}</strong>
                </div>
                <div>
                  <small>DEADLINE</small>
                  <strong>{parsed.deadline ? fmtDate(String(parsed.deadline)) : "Not detected"}</strong>
                </div>
                <div>
                  <small>TIME</small>
                  <strong>{parsed.deadline_time || "Not detected"}</strong>
                </div>
                <div>
                  <small>EFFORT</small>
                  <strong>{parsed.estimated_hours ? parsed.estimated_hours + " hours" : "Not detected"}</strong>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="voice-idle">
            <Cpu />
            <span>Awaiting your command</span>
            <small>You can also type if microphone access is unavailable.</small>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="outline" disabled={!command.trim() || intent !== "add_task"} onClick={() => onPrefill(parsed)}>
            Review form
          </Button>
          <Button disabled={executeDisabled} onClick={execute}>
            {saving ? "Executing…" : executeLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HabitsManager({ open, routines, onClose, onChanged }: { open: boolean; routines: RoutineDefinition[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const [drafts, setDrafts] = React.useState<Record<number, { name: string; time: string }>>({});
  const [newName, setNewName] = React.useState("");
  const [newTime, setNewTime] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => setDrafts(Object.fromEntries(routines.map((r) => [r.id, { name: r.name, time: r.time }]))), [routines]);
  const request = async (method: string, body?: unknown, url = "/api/routines") => {
    const r = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Habit could not be saved");
    return d;
  };
  const create = async () => {
    if (!newName.trim()) return;
    try {
      setSaving(true);
      await request("POST", { action: "create", name: newName, time: newTime });
      setNewName("");
      setNewTime("");
      await onChanged();
      toast.success("Habit added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Habit could not be added");
    } finally {
      setSaving(false);
    }
  };
  const save = async (id: number) => {
    const value = drafts[id];
    if (!value?.name.trim()) return;
    try {
      setSaving(true);
      await request("PATCH", { id, ...value });
      await onChanged();
      toast.success("Habit updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Habit could not be updated");
    } finally {
      setSaving(false);
    }
  };
  const remove = async (id: number) => {
    if (!window.confirm("Remove this habit from your daily list? Its past analytics will remain available in the database.")) return;
    try {
      setSaving(true);
      await request("DELETE", undefined, `/api/routines?id=${id}`);
      await onChanged();
      toast.success("Habit removed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Habit could not be removed");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="task-dialog habit-dialog">
        <DialogHeader>
          <div className="dialog-kicker">HABIT CONFIGURATION</div>
          <DialogTitle>Edit personal routines</DialogTitle>
          <DialogDescription>Change names and times, or add habits you want to build. Daily history is preserved.</DialogDescription>
        </DialogHeader>
        <div className="habit-editor-list">
          {routines.map((r) => (
            <div className="habit-editor-row" key={r.id}>
              <Input
                aria-label={`Habit name for ${r.name}`}
                value={drafts[r.id]?.name ?? r.name}
                onChange={(e) =>
                  setDrafts((d) => ({
                    ...d,
                    [r.id]: {
                      name: e.target.value,
                      time: d[r.id]?.time ?? r.time,
                    },
                  }))
                }
              />
              <Input
                aria-label={`Habit time for ${r.name}`}
                type="time"
                value={drafts[r.id]?.time ?? r.time}
                onChange={(e) =>
                  setDrafts((d) => ({
                    ...d,
                    [r.id]: {
                      name: d[r.id]?.name ?? r.name,
                      time: e.target.value,
                    },
                  }))
                }
              />
              <Button size="icon" variant="outline" aria-label={`Save ${r.name}`} onClick={() => void save(r.id)} disabled={saving}>
                <CheckCircle2 />
              </Button>
              <Button size="icon" variant="outline" aria-label={`Remove ${r.name}`} onClick={() => void remove(r.id)} disabled={saving}>
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
        <div className="habit-add-row">
          <Input aria-label="New habit name" placeholder="New habit" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Input aria-label="New habit time" type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
          <Button onClick={() => void create()} disabled={saving || !newName.trim()}>
            <Plus />
            Add
          </Button>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TaskEditor({ value, onClose, onSave }: { value: Partial<Task> | null; onClose: () => void; onSave: (v: Partial<Task>) => Promise<void> }) {
  const [draft, setDraft] = React.useState<Partial<Task>>({}),
    [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    setDraft(value ?? {});
  }, [value]);
  const set = (key: keyof Task, v: unknown) => setDraft((d) => ({ ...d, [key]: v }));
  const submit = async () => {
    if (!draft.task?.trim()) {
      toast.error("Task is required");
      return;
    }
    try {
      setSaving(true);
      await onSave(draft);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save task");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog
      open={Boolean(value)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="task-dialog compact-task-dialog">
        <DialogHeader>
          <div className="dialog-kicker">{draft.task_id || "QUICK TASK ENTRY"}</div>
          <DialogTitle>{draft.task_id ? "Edit task" : "Add task to MASTER TASKS"}</DialogTitle>
          <DialogDescription>Only the essentials. Every view updates automatically.</DialogDescription>
        </DialogHeader>
        <div className="form-grid compact-form-grid">
          {formFields.map((f) => (
            <div className={f.wide ? "field span-2" : "field"} key={f.key}>
              <Label htmlFor={String(f.key)}>{f.label}</Label>
              {f.options ? (
                <Select value={String(draft[f.key] ?? "")} onValueChange={(v) => set(f.key, v)}>
                  <SelectTrigger id={String(f.key)}>
                    <SelectValue placeholder={f.label} />
                  </SelectTrigger>
                  <SelectContent>
                    {f.options.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input id={String(f.key)} type={f.type || "text"} step={f.type === "number" ? "0.1" : undefined} value={String(draft[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} />
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            <X />
            Cancel
          </Button>
          <Button disabled={saving} onClick={submit}>
            {saving ? "Saving…" : draft.task_id ? "Save changes" : "Add task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function Empty({ label }: { label: string }) {
  return (
    <div className="empty">
      <CheckCircle2 />
      <span>{label}</span>
    </div>
  );
}
