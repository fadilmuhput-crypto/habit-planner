import { useState, useEffect } from "react";
import { Plus, Flame, Check, X, Trash2, TrendingUp, Sparkles, Minus, ListTodo, CalendarCheck, Circle, Pencil, Settings2, ChevronUp, ChevronDown } from "lucide-react";

// ---------- date helpers ----------
const toKey = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayKey = () => toKey(new Date());
const lastNDays = (n) => { const out = []; for (let i = n - 1; i >= 0; i--) out.push(addDays(new Date(), -i)); return out; };

const computeStreak = (completions) => {
  let start = new Date();
  if (!completions[toKey(start)]) start = addDays(start, -1);
  let streak = 0, cursor = start;
  while (completions[toKey(cursor)]) { streak++; cursor = addDays(cursor, -1); }
  return streak;
};
const completionRate = (completions, createdAt) => {
  const created = new Date(createdAt);
  const days = Math.max(1, Math.round((new Date() - created) / 86400000) + 1);
  const window = Math.min(days, 30);
  let done = 0;
  for (let i = 0; i < window; i++) if (completions[toKey(addDays(new Date(), -i))]) done++;
  return Math.round((done / window) * 100);
};

// consecutive days where EVERY habit in the group (that existed that day) was done
const computeGroupStreak = (items) => {
  if (!items.length) return 0;
  const fullyDone = (k) => {
    const active = items.filter((h) => (h.createdAt || k) <= k);
    if (!active.length) return null; // group didn't exist yet that day
    return active.every((h) => h.completions[k]);
  };
  let start = new Date();
  if (fullyDone(toKey(start)) !== true) start = addDays(start, -1); // today still pending shouldn't break it
  let streak = 0, cursor = start;
  while (fullyDone(toKey(cursor)) === true) { streak++; cursor = addDays(cursor, -1); }
  return streak;
};

// ---------- habit accent palette ----------
const PALETTE = [
  { name: "sage", dot: "bg-emerald-400", soft: "bg-emerald-50", ring: "ring-emerald-200", solid: "bg-emerald-500" },
  { name: "sky", dot: "bg-sky-400", soft: "bg-sky-50", ring: "ring-sky-200", solid: "bg-sky-500" },
  { name: "lavender", dot: "bg-violet-400", soft: "bg-violet-50", ring: "ring-violet-200", solid: "bg-violet-500" },
  { name: "rose", dot: "bg-rose-400", soft: "bg-rose-50", ring: "ring-rose-200", solid: "bg-rose-500" },
  { name: "amber", dot: "bg-amber-400", soft: "bg-amber-50", ring: "ring-amber-200", solid: "bg-amber-500" },
  { name: "teal", dot: "bg-teal-400", soft: "bg-teal-50", ring: "ring-teal-200", solid: "bg-teal-500" },
];
const EMOJIS = ["🌱", "📖", "🧘", "✍️", "🏃", "💧", "🌅", "🎯", "🧠", "🎨", "😴", "🙏"];

// ---------- category colors ----------
const CAT_COLORS = [
  { dot: "bg-sky-500", soft: "bg-sky-50", text: "text-sky-700", bar: "bg-sky-500" },
  { dot: "bg-amber-500", soft: "bg-amber-50", text: "text-amber-700", bar: "bg-amber-500" },
  { dot: "bg-emerald-500", soft: "bg-emerald-50", text: "text-emerald-700", bar: "bg-emerald-500" },
  { dot: "bg-violet-500", soft: "bg-violet-50", text: "text-violet-700", bar: "bg-violet-500" },
  { dot: "bg-rose-500", soft: "bg-rose-50", text: "text-rose-700", bar: "bg-rose-500" },
  { dot: "bg-teal-500", soft: "bg-teal-50", text: "text-teal-700", bar: "bg-teal-500" },
  { dot: "bg-orange-500", soft: "bg-orange-50", text: "text-orange-700", bar: "bg-orange-500" },
  { dot: "bg-indigo-500", soft: "bg-indigo-50", text: "text-indigo-700", bar: "bg-indigo-500" },
];
const GENERAL = { id: "general", label: "General", dot: "bg-stone-400", soft: "bg-stone-100", text: "text-stone-600", bar: "bg-stone-400" };
const resolveCat = (cat) => (cat ? { ...cat, ...CAT_COLORS[cat.color % CAT_COLORS.length] } : GENERAL);

const DEFAULT_TASK_CATEGORIES = [
  { id: "work", label: "Work", color: 0 },
  { id: "side", label: "Side hustle", color: 1 },
  { id: "growth", label: "Personal growth", color: 2 },
  { id: "personal", label: "Personal", color: 3 },
];
const DEFAULT_HABIT_CATEGORIES = [
  { id: "prayer", label: "Prayer", color: 3 },
  { id: "hgrowth", label: "Personal growth", color: 2 },
  { id: "workout", label: "Workout", color: 0 },
];

const SCOPES = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
];

const STORE = "app-v1";
const LEGACY = "habits-v1";

// ---------- shared category manager modal ----------
function CategoryManagerModal({ title, initial, onCommit, onClose }) {
  const [draft, setDraft] = useState(initial);
  const [expandId, setExpandId] = useState(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(0);

  const close = () => { onCommit(draft); onClose(); };
  const rename = (id, label) => setDraft((d) => d.map((c) => (c.id === id ? { ...c, label } : c)));
  const recolor = (id, col) => { setDraft((d) => d.map((c) => (c.id === id ? { ...c, color: col } : c))); setExpandId(null); };
  const del = (id) => setDraft((d) => d.filter((c) => c.id !== id));
  const move = (idx, dir) => setDraft((d) => { const j = idx + dir; if (j < 0 || j >= d.length) return d; const copy = [...d]; [copy[idx], copy[j]] = [copy[j], copy[idx]]; return copy; });
  const add = () => { const label = name.trim(); if (!label) return; setDraft((d) => [...d, { id: "c" + Date.now(), label, color }]); setName(""); setColor((c) => (c + 1) % CAT_COLORS.length); };

  return (
    <div className="fixed inset-0 z-30 bg-stone-900/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={close}>
      <div className="w-full max-w-md rounded-3xl bg-white border border-stone-200 p-5 shadow-xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <p className="font-semibold text-stone-700">{title}</p>
          <button onClick={close} className="text-stone-400 hover:text-stone-600"><X size={18} /></button>
        </div>

        {draft.length > 1 && <p className="text-xs text-stone-400 mb-2">Order sets priority — items at the top show first.</p>}
        <div className="space-y-2 mb-5">
          {draft.map((c0, idx) => {
            const c = resolveCat(c0);
            return (
              <div key={c.id} className="rounded-2xl border border-stone-100 p-2.5">
                <div className="flex items-center gap-2">
                  <div className="shrink-0 flex flex-col -my-1">
                    <button onClick={() => move(idx, -1)} disabled={idx === 0} className="text-stone-300 hover:text-stone-600 disabled:opacity-20 transition"><ChevronUp size={16} /></button>
                    <button onClick={() => move(idx, 1)} disabled={idx === draft.length - 1} className="text-stone-300 hover:text-stone-600 disabled:opacity-20 transition"><ChevronDown size={16} /></button>
                  </div>
                  <button onClick={() => setExpandId(expandId === c.id ? null : c.id)} className={`shrink-0 w-7 h-7 rounded-full ${c.dot} ring-2 ring-offset-1 ring-transparent hover:ring-stone-300 transition`} aria-label="Change color" />
                  <input value={c0.label} onChange={(e) => rename(c.id, e.target.value)} className="flex-1 text-sm text-stone-700 bg-stone-50 rounded-lg px-3 py-2 outline-none border border-transparent focus:border-stone-300" />
                  <button onClick={() => del(c.id)} className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-stone-300 hover:text-rose-400 hover:bg-rose-50 transition"><Trash2 size={15} /></button>
                </div>
                {expandId === c.id && (
                  <div className="flex flex-wrap gap-2 mt-2.5 px-1">
                    {CAT_COLORS.map((col, i) => (
                      <button key={i} onClick={() => recolor(c.id, i)} className={`w-7 h-7 rounded-full ${col.dot} transition ${c0.color === i ? "ring-2 ring-offset-2 ring-stone-400 scale-110" : "hover:scale-105"}`} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {draft.length === 0 && <p className="text-center text-sm text-stone-400 py-4">No categories yet — add one below.</p>}
        </div>

        <p className="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Add category</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {CAT_COLORS.map((col, i) => (
            <button key={i} onClick={() => setColor(i)} className={`w-7 h-7 rounded-full ${col.dot} transition ${color === i ? "ring-2 ring-offset-2 ring-stone-400 scale-110" : "hover:scale-105"}`} />
          ))}
        </div>
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="New category name…" className="flex-1 px-4 py-2.5 rounded-2xl bg-stone-50 border border-stone-200 text-stone-800 placeholder-stone-400 outline-none focus:border-stone-400 transition" />
          <button onClick={add} disabled={!name.trim()} className="shrink-0 px-4 rounded-2xl bg-stone-800 text-white text-sm font-medium hover:bg-stone-700 transition disabled:opacity-40">Add</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [habits, setHabits] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [taskCats, setTaskCats] = useState(DEFAULT_TASK_CATEGORIES);
  const [habitCats, setHabitCats] = useState(DEFAULT_HABIT_CATEGORIES);
  const [goal, setGoal] = useState(3);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("habits");

  // habit form
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [fName, setFName] = useState("");
  const [fEmoji, setFEmoji] = useState(EMOJIS[0]);
  const [fColor, setFColor] = useState(0);
  const [fCat, setFCat] = useState("");

  // tasks
  const [scope, setScope] = useState("daily");
  const [taskText, setTaskText] = useState("");
  const [newCat, setNewCat] = useState("");
  const [filter, setFilter] = useState("all");
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTaskText, setEditTaskText] = useState("");
  const [editCat, setEditCat] = useState("");

  // category manager: null | "task" | "habit"
  const [catModal, setCatModal] = useState(null);

  // ---------- storage ----------
  const writeStore = async (data) => {
    try { await window.storage.set(STORE, JSON.stringify(data)); } catch (e) { console.error("save failed", e); }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORE);
        if (res && res.value) {
          const data = JSON.parse(res.value);
          setHabits(data.habits || []);
          setTasks(data.tasks || []);
          const tc = data.taskCats || data.categories;
          const tcats = tc && tc.length ? tc : DEFAULT_TASK_CATEGORIES;
          const hcats = data.habitCats && data.habitCats.length ? data.habitCats : DEFAULT_HABIT_CATEGORIES;
          setTaskCats(tcats);
          setHabitCats(hcats);
          setNewCat(tcats[0]?.id || "");
          if (typeof data.goal === "number") setGoal(data.goal);
          setLoading(false);
          return;
        }
      } catch (e) {}
      try {
        const old = await window.storage.get(LEGACY);
        if (old && old.value) setHabits(JSON.parse(old.value));
      } catch (e) {}
      setNewCat(DEFAULT_TASK_CATEGORIES[0].id);
      setLoading(false);
    })();
  }, []);

  const persist = async (next) => {
    const data = {
      habits: next.habits ?? habits,
      tasks: next.tasks ?? tasks,
      goal: next.goal ?? goal,
      taskCats: next.taskCats ?? taskCats,
      habitCats: next.habitCats ?? habitCats,
    };
    if (next.habits) setHabits(next.habits);
    if (next.tasks) setTasks(next.tasks);
    if (next.goal !== undefined) setGoal(next.goal);
    if (next.taskCats) setTaskCats(next.taskCats);
    if (next.habitCats) setHabitCats(next.habitCats);
    writeStore(data);
  };

  const getTaskCat = (id) => resolveCat(taskCats.find((c) => c.id === id));
  const getHabitCat = (id) => resolveCat(habitCats.find((c) => c.id === id));

  // ---------- category commits ----------
  const commitTaskCats = (draft) => {
    persist({ taskCats: draft });
    if (!draft.find((c) => c.id === filter)) setFilter("all");
    if (!draft.find((c) => c.id === newCat)) setNewCat(draft[0]?.id || "");
  };
  const commitHabitCats = (draft) => {
    persist({ habitCats: draft });
    if (!draft.find((c) => c.id === fCat)) setFCat(draft[0]?.id || "");
  };

  // ---------- habit form ----------
  const openNew = () => { setEditingId(null); setFName(""); setFEmoji(EMOJIS[0]); setFColor(0); setFCat(habitCats[0]?.id || ""); setFormOpen(true); };
  const openEdit = (h) => { setEditingId(h.id); setFName(h.name); setFEmoji(h.emoji); setFColor(h.color); setFCat(h.category || habitCats[0]?.id || ""); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditingId(null); };
  const saveHabit = () => {
    const name = fName.trim();
    if (!name) return;
    if (editingId) persist({ habits: habits.map((h) => (h.id === editingId ? { ...h, name, emoji: fEmoji, color: fColor, category: fCat } : h)) });
    else persist({ habits: [...habits, { id: Date.now().toString(), name, emoji: fEmoji, color: fColor, category: fCat, createdAt: todayKey(), completions: {} }] });
    closeForm();
  };
  const toggleDate = (id, k) => persist({
    habits: habits.map((h) => {
      if (h.id !== id) return h;
      const c = { ...h.completions };
      if (c[k]) delete c[k]; else c[k] = true;
      return { ...h, completions: c };
    }),
  });
  const toggleToday = (id) => toggleDate(id, todayKey());
  const removeHabit = (id) => persist({ habits: habits.filter((h) => h.id !== id) });

  // ---------- tasks ----------
  const addTask = () => {
    const text = taskText.trim();
    if (!text) return;
    persist({ tasks: [{ id: Date.now().toString(), text, done: false, category: newCat, scope }, ...tasks] });
    setTaskText("");
  };
  const toggleTask = (id) => persist({ tasks: tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) });
  const removeTask = (id) => persist({ tasks: tasks.filter((t) => t.id !== id) });
  const clearDone = () => persist({ tasks: tasks.filter((t) => !(t.done && (t.scope || "daily") === scope)) });
  const startEditTask = (t) => { setEditingTaskId(t.id); setEditTaskText(t.text); setEditCat(getTaskCat(t.category).id); };
  const saveEditTask = () => {
    const text = editTaskText.trim();
    if (text) persist({ tasks: tasks.map((t) => (t.id === editingTaskId ? { ...t, text, category: editCat } : t)) });
    setEditingTaskId(null); setEditTaskText("");
  };
  const cancelEditTask = () => { setEditingTaskId(null); setEditTaskText(""); };
  const changeScope = (s) => { setScope(s); setFilter("all"); };

  // ---------- derived (habits) ----------
  const week = lastNDays(7);
  const dayLabels = ["S", "M", "T", "W", "T", "F", "S"];
  const doneToday = habits.filter((h) => h.completions[todayKey()]).length;
  const bestStreak = habits.reduce((m, h) => Math.max(m, computeStreak(h.completions)), 0);
  const R = 50, CIRC = 2 * Math.PI * R;
  const pct = goal > 0 ? Math.min(doneToday / goal, 1) : 0;
  const goalMet = doneToday >= goal && goal > 0;

  const habitMap = {};
  habits.forEach((h) => { const id = getHabitCat(h.category).id; (habitMap[id] = habitMap[id] || []).push(h); });
  const habitGroups = [...habitCats, GENERAL].filter((c) => habitMap[c.id]).map((c) => ({ cat: resolveCat(c), items: habitMap[c.id] }));
  const showHeaders = habitGroups.length > 1 || (habitGroups[0] && habitGroups[0].cat.id !== "general");

  // ---------- derived (tasks) ----------
  const scopeTasks = tasks.filter((t) => (t.scope || "daily") === scope);
  const catRank = {};
  taskCats.forEach((c, i) => { catRank[c.id] = i; });
  const rankOf = (t) => { const id = getTaskCat(t.category).id; return id in catRank ? catRank[id] : 999; };
  const sortedScope = [...scopeTasks].sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1) || rankOf(a) - rankOf(b));
  const counts = {};
  scopeTasks.forEach((t) => { const id = getTaskCat(t.category).id; counts[id] = (counts[id] || 0) + 1; });
  const usedCats = [...taskCats, GENERAL].filter((c) => counts[c.id]).map(resolveCat);
  const viewTasks = filter === "all" ? sortedScope : sortedScope.filter((t) => getTaskCat(t.category).id === filter);
  const viewDone = viewTasks.filter((t) => t.done).length;
  const viewTotal = viewTasks.length;
  const viewPct = viewTotal ? Math.round((viewDone / viewTotal) * 100) : 0;
  const progressColor = filter === "all" ? "bg-stone-700" : getTaskCat(filter).bar;
  const scopeLabel = SCOPES.find((s) => s.id === scope)?.label || "Daily";
  const openCount = tasks.filter((x) => !x.done).length;

  // ---------- habit card renderer ----------
  const renderHabitCard = (h) => {
    const p = PALETTE[h.color % PALETTE.length];
    const done = !!h.completions[todayKey()];
    const streak = computeStreak(h.completions);
    const rate = completionRate(h.completions, h.createdAt);
    return (
      <div key={h.id} className={`rounded-3xl bg-white border transition-all ${done ? `${p.ring} ring-2 border-transparent` : "border-stone-100"}`}>
        <div className="flex items-center gap-3 p-4">
          <button onClick={() => toggleToday(h.id)} className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center text-2xl transition-all active:scale-90 ${done ? `${p.solid} text-white shadow-sm` : `${p.soft}`}`}>{done ? <Check size={22} strokeWidth={3} /> : <span>{h.emoji}</span>}</button>
          <div className="flex-1 min-w-0">
            <p className={`font-semibold truncate ${done ? "text-stone-800" : "text-stone-700"}`}>{h.name}</p>
            <div className="flex items-center gap-3 mt-0.5 text-xs text-stone-400">
              <span className="flex items-center gap-1"><Flame size={12} className={streak > 0 ? "text-amber-500" : "text-stone-300"} />{streak} {streak === 1 ? "day" : "days"}</span>
              <span className="flex items-center gap-1"><TrendingUp size={12} />{rate}%</span>
            </div>
          </div>
          <button onClick={() => openEdit(h)} className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-stone-300 hover:text-stone-600 hover:bg-stone-100 transition" aria-label="Edit habit"><Pencil size={15} /></button>
          <button onClick={() => removeHabit(h.id)} className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-stone-300 hover:text-rose-400 hover:bg-rose-50 transition" aria-label="Delete habit"><Trash2 size={15} /></button>
        </div>
        <div className="flex items-center justify-between px-5 pb-4">
          {week.map((d) => {
            const k = toKey(d);
            const filled = !!h.completions[k];
            const isToday = k === todayKey();
            return (
              <div key={k} className="flex flex-col items-center gap-1.5">
                <span className={`text-[10px] ${isToday ? "text-stone-500 font-semibold" : "text-stone-300"}`}>{dayLabels[d.getDay()]}</span>
                <button onClick={() => toggleDate(h.id, k)} className={`w-7 h-7 rounded-lg flex items-center justify-center transition active:scale-90 ${filled ? `${p.dot} hover:opacity-80` : "bg-stone-100 hover:bg-stone-200"} ${isToday && !filled ? "ring-1 ring-stone-300" : ""}`}>{filled && <Check size={13} className="text-white" strokeWidth={3} />}</button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="min-h-screen bg-stone-50 flex items-center justify-center"><div className="text-stone-400 text-sm">Loading…</div></div>;
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800">
      <div className="max-w-md mx-auto px-5 pt-10 pb-28">
        <header className="mb-5">
          <div className="flex items-center gap-2 text-stone-400 text-xs font-medium uppercase tracking-widest mb-1">
            <Sparkles size={13} />
            <span>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-800">{tab === "habits" ? "Today's habits" : "Planner"}</h1>
        </header>

        <div className="flex gap-1 p-1 rounded-2xl bg-stone-100 mb-6">
          {[{ id: "habits", label: "Habits", icon: CalendarCheck }, { id: "tasks", label: "Tasks", icon: ListTodo }].map((t) => {
            const Icon = t.icon; const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition ${active ? "bg-white text-stone-800 shadow-sm" : "text-stone-400 hover:text-stone-600"}`}>
                <Icon size={16} /> {t.label}
                {t.id === "tasks" && openCount > 0 && <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-stone-800 text-white text-[10px] leading-none">{openCount}</span>}
              </button>
            );
          })}
        </div>

        {/* ============ HABITS TAB ============ */}
        {tab === "habits" && (
          <>
            {habits.length > 0 && (
              <div className="rounded-3xl bg-white border border-stone-100 p-5 mb-4 flex items-center gap-5">
                <div className="relative shrink-0">
                  <svg width="120" height="120" className="-rotate-90">
                    <circle cx="60" cy="60" r={R} fill="none" stroke="#f1f0ee" strokeWidth="10" />
                    <circle cx="60" cy="60" r={R} fill="none" stroke={goalMet ? "#10b981" : "#a8a29e"} strokeWidth="10" strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - pct)} style={{ transition: "stroke-dashoffset 0.5s ease, stroke 0.3s" }} />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-semibold text-stone-800">{doneToday}</span>
                    <span className="text-xs text-stone-400">of {goal}</span>
                  </div>
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-stone-700 mb-0.5">{goalMet ? "Goal reached! 🎉" : "Daily goal"}</p>
                  <p className="text-sm text-stone-400 mb-3">{goalMet ? "Beautiful work today." : `${goal - doneToday} more to hit your target.`}</p>
                  <div className="flex items-center gap-3">
                    <button onClick={() => persist({ goal: Math.max(1, goal - 1) })} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition active:scale-90"><Minus size={15} /></button>
                    <span className="text-sm font-medium text-stone-600 w-12 text-center">Goal {goal}</span>
                    <button onClick={() => persist({ goal: Math.min(habits.length || 99, goal + 1) })} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition active:scale-90"><Plus size={15} /></button>
                  </div>
                </div>
              </div>
            )}
            {habits.length > 0 && (
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-4 text-sm text-stone-500">
                  <span className="flex items-center gap-1.5"><Check size={15} className="text-emerald-500" />{doneToday}/{habits.length} done</span>
                  <span className="flex items-center gap-1.5"><Flame size={15} className="text-amber-500" />{bestStreak} day best</span>
                </div>
                <button onClick={() => setCatModal("habit")} className="flex items-center gap-1.5 text-xs font-medium text-stone-400 hover:text-stone-600 transition"><Settings2 size={13} /> Groups</button>
              </div>
            )}
            {habits.length === 0 && (
              <div className="text-center py-16 px-6 rounded-3xl bg-white border border-stone-100">
                <div className="text-4xl mb-3">🌱</div>
                <p className="text-stone-600 font-medium mb-1">Start your first habit</p>
                <p className="text-stone-400 text-sm mb-5">Small steps, every day. Don't break the chain.</p>
                <button onClick={openNew} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-stone-800 text-white text-sm font-medium hover:bg-stone-700 transition"><Plus size={16} /> Add a habit</button>
              </div>
            )}

            {habitGroups.map((g) => (
              <div key={g.cat.id} className="mb-5">
                {showHeaders && (() => {
                  const gDone = g.items.filter((h) => h.completions[todayKey()]).length;
                  const gPct = g.items.length ? Math.round((gDone / g.items.length) * 100) : 0;
                  const gComplete = gDone === g.items.length;
                  const gStreak = computeGroupStreak(g.items);
                  return (
                    <div className="mb-2 px-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${g.cat.dot}`} />
                        <h2 className="text-sm font-semibold text-stone-600">{g.cat.label}</h2>
                        {gStreak >= 2 && (
                          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[11px] font-semibold" title={`${gStreak}-day group streak`}>
                            <Flame size={11} />{gStreak}
                          </span>
                        )}
                        <span className="ml-auto text-xs text-stone-400 shrink-0">{gComplete ? "all done ✓" : `${gDone}/${g.items.length}`}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                        <div className={`h-full rounded-full ${g.cat.bar} transition-all duration-500`} style={{ width: `${gPct}%` }} />
                      </div>
                    </div>
                  );
                })()}
                <div className="space-y-3">{g.items.map(renderHabitCard)}</div>
              </div>
            ))}
          </>
        )}

        {/* ============ TASKS TAB ============ */}
        {tab === "tasks" && (
          <>
            <div className="flex gap-1 p-1 rounded-2xl bg-stone-100 mb-5">
              {SCOPES.map((s) => {
                const active = scope === s.id;
                const n = tasks.filter((t) => (t.scope || "daily") === s.id && !t.done).length;
                return (
                  <button key={s.id} onClick={() => changeScope(s.id)} className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium transition ${active ? "bg-white text-stone-800 shadow-sm" : "text-stone-400 hover:text-stone-600"}`}>
                    {s.label}
                    {n > 0 && <span className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none ${active ? "bg-stone-800 text-white" : "bg-stone-200 text-stone-500"}`}>{n}</span>}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 mb-3">
              <input value={taskText} onChange={(e) => setTaskText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTask()} placeholder={`Add a ${scope} task…`} className="flex-1 px-4 py-3 rounded-2xl bg-white border border-stone-200 text-stone-800 placeholder-stone-400 outline-none focus:border-stone-400 transition" />
              <button onClick={addTask} disabled={!taskText.trim()} className="shrink-0 w-12 rounded-2xl bg-stone-800 text-white flex items-center justify-center hover:bg-stone-700 transition disabled:opacity-40"><Plus size={20} /></button>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-6">
              {taskCats.map((c0) => {
                const c = resolveCat(c0); const sel = newCat === c.id;
                return (
                  <button key={c.id} onClick={() => setNewCat(c.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition ${sel ? `${c.soft} ${c.text}` : "bg-stone-100 text-stone-400 hover:bg-stone-200"}`}>
                    <span className={`w-2 h-2 rounded-full ${sel ? c.dot : "bg-stone-300"}`} />{c.label}
                  </button>
                );
              })}
              <button onClick={() => setCatModal("task")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-stone-400 border border-dashed border-stone-300 hover:border-stone-400 hover:text-stone-600 transition"><Settings2 size={13} /> Manage</button>
            </div>

            {scopeTasks.length === 0 ? (
              <div className="text-center py-16 px-6 rounded-3xl bg-white border border-stone-100">
                <div className="text-4xl mb-3">📝</div>
                <p className="text-stone-600 font-medium mb-1">No {scope} tasks yet</p>
                <p className="text-stone-400 text-sm">Pick a category above, then add your first {scope} task.</p>
              </div>
            ) : (
              <>
                <div className="rounded-3xl bg-white border border-stone-100 p-5 mb-4">
                  <div className="flex items-end justify-between mb-2">
                    <div>
                      <p className="font-semibold text-stone-700">{filter === "all" ? `${scopeLabel} list` : getTaskCat(filter).label}</p>
                      <p className="text-sm text-stone-400">{viewDone} of {viewTotal} done</p>
                    </div>
                    <span className="text-2xl font-semibold text-stone-800">{viewPct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden"><div className={`h-full rounded-full ${progressColor} transition-all duration-500`} style={{ width: `${viewPct}%` }} /></div>
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  <button onClick={() => setFilter("all")} className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${filter === "all" ? "bg-stone-800 text-white" : "bg-stone-100 text-stone-500 hover:bg-stone-200"}`}>All <span className="opacity-60">{scopeTasks.length}</span></button>
                  {usedCats.map((c) => {
                    const sel = filter === c.id;
                    return (
                      <button key={c.id} onClick={() => setFilter(c.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition ${sel ? `${c.soft} ${c.text}` : "bg-stone-100 text-stone-500 hover:bg-stone-200"}`}>
                        <span className={`w-2 h-2 rounded-full ${c.dot}`} />{c.label} <span className="opacity-60">{counts[c.id]}</span>
                      </button>
                    );
                  })}
                </div>

                {viewTasks.some((t) => t.done) && <div className="flex justify-end mb-2 px-1"><button onClick={clearDone} className="text-xs text-stone-400 hover:text-rose-400 transition">Clear completed</button></div>}

                <div className="space-y-2">
                  {viewTasks.length === 0 && <p className="text-center text-sm text-stone-400 py-8">No tasks in this category.</p>}
                  {viewTasks.map((t) => {
                    const cat = getTaskCat(t.category); const isEditing = editingTaskId === t.id;
                    return (
                      <div key={t.id} className="rounded-2xl bg-white border border-stone-100 px-4 py-3.5">
                        {isEditing ? (
                          <div>
                            <div className="flex items-center gap-2 mb-3">
                              <input autoFocus value={editTaskText} onChange={(e) => setEditTaskText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") saveEditTask(); if (e.key === "Escape") cancelEditTask(); }} className="flex-1 text-[15px] text-stone-700 bg-stone-50 rounded-lg px-3 py-2 outline-none border border-stone-200 focus:border-stone-400" />
                              <button onClick={saveEditTask} className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-emerald-500 hover:bg-emerald-50 transition"><Check size={16} strokeWidth={3} /></button>
                              <button onClick={cancelEditTask} className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-100 transition"><X size={16} /></button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {taskCats.map((c0) => {
                                const c = resolveCat(c0); const sel = editCat === c.id;
                                return (
                                  <button key={c.id} onClick={() => setEditCat(c.id)} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition ${sel ? `${c.soft} ${c.text}` : "bg-stone-100 text-stone-400 hover:bg-stone-200"}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${sel ? c.dot : "bg-stone-300"}`} />{c.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <button onClick={() => toggleTask(t.id)} className="shrink-0 active:scale-90 transition">{t.done ? <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center"><Check size={14} className="text-white" strokeWidth={3} /></div> : <Circle size={24} className="text-stone-300" strokeWidth={1.5} />}</button>
                            <div className="flex-1 min-w-0">
                              <span className={`block text-[15px] ${t.done ? "text-stone-300 line-through" : "text-stone-700"}`}>{t.text}</span>
                              <span className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${cat.soft} ${cat.text} ${t.done ? "opacity-50" : ""}`}><span className={`w-1.5 h-1.5 rounded-full ${cat.dot}`} />{cat.label}</span>
                            </div>
                            {!t.done && <button onClick={() => startEditTask(t)} className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-stone-300 hover:text-stone-600 hover:bg-stone-100 transition" aria-label="Edit task"><Pencil size={14} /></button>}
                            <button onClick={() => removeTask(t.id)} className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-stone-300 hover:text-rose-400 hover:bg-rose-50 transition" aria-label="Delete task"><Trash2 size={15} /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* floating add habit button */}
      {tab === "habits" && habits.length > 0 && !formOpen && (
        <button onClick={openNew} className="fixed bottom-6 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-stone-800 text-white font-medium shadow-lg shadow-stone-300 hover:bg-stone-700 active:scale-95 transition"><Plus size={18} /> New habit</button>
      )}

      {/* habit form modal */}
      {formOpen && (
        <div className="fixed inset-0 z-20 bg-stone-900/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={closeForm}>
          <div className="w-full max-w-md rounded-3xl bg-white border border-stone-200 p-5 shadow-xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><p className="font-semibold text-stone-700">{editingId ? "Edit habit" : "New habit"}</p><button onClick={closeForm} className="text-stone-400 hover:text-stone-600"><X size={18} /></button></div>
            <input autoFocus value={fName} onChange={(e) => setFName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveHabit()} placeholder="e.g. Morning prayer" className="w-full px-4 py-3 rounded-2xl bg-stone-50 border border-stone-200 text-stone-800 placeholder-stone-400 outline-none focus:border-stone-400 transition mb-4" />

            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-stone-400 uppercase tracking-wide">Group</p>
              <button onClick={() => setCatModal("habit")} className="flex items-center gap-1 text-[11px] font-medium text-stone-400 hover:text-stone-600 transition"><Settings2 size={12} /> Manage</button>
            </div>
            <div className="flex flex-wrap gap-2 mb-4">
              {habitCats.map((c0) => {
                const c = resolveCat(c0); const sel = fCat === c.id;
                return (
                  <button key={c.id} onClick={() => setFCat(c.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition ${sel ? `${c.soft} ${c.text}` : "bg-stone-100 text-stone-400 hover:bg-stone-200"}`}>
                    <span className={`w-2 h-2 rounded-full ${sel ? c.dot : "bg-stone-300"}`} />{c.label}
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Icon</p>
            <div className="flex flex-wrap gap-2 mb-4">{EMOJIS.map((em) => <button key={em} onClick={() => setFEmoji(em)} className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center transition ${fEmoji === em ? "bg-stone-800 scale-110" : "bg-stone-50 hover:bg-stone-100"}`}>{em}</button>)}</div>
            <p className="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Accent color</p>
            <div className="flex gap-2 mb-5">{PALETTE.map((p, i) => <button key={p.name} onClick={() => setFColor(i)} className={`w-8 h-8 rounded-full ${p.dot} transition ${fColor === i ? "ring-2 ring-offset-2 ring-stone-400 scale-110" : ""}`} />)}</div>
            <button onClick={saveHabit} disabled={!fName.trim()} className="w-full py-3 rounded-2xl bg-stone-800 text-white font-medium hover:bg-stone-700 transition disabled:opacity-40 disabled:cursor-not-allowed">{editingId ? "Save changes" : "Add habit"}</button>
          </div>
        </div>
      )}

      {/* shared category manager */}
      {catModal && (
        <CategoryManagerModal
          title={catModal === "task" ? "Task categories" : "Habit groups"}
          initial={catModal === "task" ? taskCats : habitCats}
          onCommit={catModal === "task" ? commitTaskCats : commitHabitCats}
          onClose={() => setCatModal(null)}
        />
      )}
    </div>
  );
}
