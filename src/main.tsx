import React, { FormEvent, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type Habit = {
  id: string;
  name: string;
  reason: string;
  loss: string;
  color: string;
  createdAt: string;
  completedDates: string[];
};

type HabitDraft = Pick<Habit, "name" | "reason" | "loss" | "color">;

const STORAGE_KEY = "dopamine-streak-habits-v1";
const COLORS = ["#ffbf47", "#3fbf9b", "#ef6f6c", "#4977d1", "#8f6ed5"];

const starterHabits: Habit[] = [
  {
    id: "starter-water",
    name: "水を1杯飲む",
    reason: "小さな達成で朝のスイッチを入れる",
    loss: "集中の立ち上がりが遅くなり、午前の勢いを失う",
    color: "#3fbf9b",
    createdAt: todayKey(),
    completedDates: [],
  },
  {
    id: "starter-walk",
    name: "5分だけ歩く",
    reason: "体を動かして気分を先に整える",
    loss: "気分転換の機会を逃し、疲れを持ち越しやすい",
    color: "#ffbf47",
    createdAt: todayKey(),
    completedDates: [],
  },
];

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(key: string, delta: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + delta);
  return todayKey(date);
}

function loadHabits() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return starterHabits;
    const parsed = JSON.parse(saved) as Habit[];
    return Array.isArray(parsed) ? parsed : starterHabits;
  } catch {
    return starterHabits;
  }
}

function saveHabits(habits: Habit[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
}

function streakFor(habit: Habit, today = todayKey()) {
  const done = new Set(habit.completedDates);
  let cursor = done.has(today) ? today : addDays(today, -1);
  let streak = 0;

  while (done.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

function lastSevenDays(today = todayKey()) {
  return Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
}

function App() {
  const [habits, setHabits] = useState<Habit[]>(loadHabits);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const today = todayKey();
  const week = lastSevenDays(today);

  const checkedToday = habits.filter((habit) => habit.completedDates.includes(today)).length;
  const totalStreak = habits.reduce((sum, habit) => sum + streakFor(habit, today), 0);
  const completionRate = habits.length ? Math.round((checkedToday / habits.length) * 100) : 0;
  const focusHabit = habits.find((habit) => !habit.completedDates.includes(today)) ?? habits[0];

  const weekStats = useMemo(
    () =>
      week.map((day) => {
        const count = habits.filter((habit) => habit.completedDates.includes(day)).length;
        return {
          day,
          label: new Intl.DateTimeFormat("ja-JP", { weekday: "short" }).format(new Date(day)),
          rate: habits.length ? Math.round((count / habits.length) * 100) : 0,
          count,
        };
      }),
    [habits, week],
  );

  function persist(nextHabits: Habit[]) {
    setHabits(nextHabits);
    saveHabits(nextHabits);
  }

  function toggleToday(id: string) {
    persist(
      habits.map((habit) => {
        if (habit.id !== id) return habit;
        const hasToday = habit.completedDates.includes(today);
        return {
          ...habit,
          completedDates: hasToday
            ? habit.completedDates.filter((date) => date !== today)
            : [...habit.completedDates, today].sort(),
        };
      }),
    );
  }

  function upsertHabit(draft: HabitDraft) {
    if (editingId) {
      persist(habits.map((habit) => (habit.id === editingId ? { ...habit, ...draft } : habit)));
    } else {
      persist([
        ...habits,
        {
          ...draft,
          id: crypto.randomUUID(),
          createdAt: today,
          completedDates: [],
        },
      ]);
    }
    setEditingId(null);
    setIsFormOpen(false);
  }

  function removeHabit(id: string) {
    const target = habits.find((habit) => habit.id === id);
    if (!target || !confirm(`「${target.name}」を削除しますか？`)) return;
    persist(habits.filter((habit) => habit.id !== id));
  }

  const editingHabit = habits.find((habit) => habit.id === editingId);

  return (
    <main className="app-shell">
      <section className="hero" aria-label="今日の進捗">
        <div>
          <p className="eyebrow">Today</p>
          <h1>今日の一票を積む</h1>
          <p className="hero-copy">理由を先に見る。損失も見る。最後に小さく勝つ。</p>
        </div>
        <div className="progress-orb" style={{ "--rate": `${completionRate}%` } as React.CSSProperties}>
          <strong>{completionRate}%</strong>
          <span>{checkedToday}/{habits.length || 0}</span>
        </div>
      </section>

      <section className="stats-grid" aria-label="サマリー">
        <div>
          <span>総streak</span>
          <strong>{totalStreak}</strong>
        </div>
        <div>
          <span>今日完了</span>
          <strong>{checkedToday}</strong>
        </div>
        <div>
          <span>習慣数</span>
          <strong>{habits.length}</strong>
        </div>
      </section>

      {focusHabit && (
        <section className="motivation-panel" aria-label="今日やる理由">
          <div className="panel-row">
            <span className="dot" style={{ background: focusHabit.color }} />
            <p>{focusHabit.name}</p>
          </div>
          <div className="reason-loss">
            <div>
              <span>今日やる理由</span>
              <strong>{focusHabit.reason}</strong>
            </div>
            <div>
              <span>やらない損失</span>
              <strong>{focusHabit.loss}</strong>
            </div>
          </div>
        </section>
      )}

      <section className="section-head">
        <div>
          <p className="eyebrow">Habits</p>
          <h2>今日のチェック</h2>
        </div>
        <button
          className="icon-button primary"
          aria-label="習慣を追加"
          onClick={() => {
            setEditingId(null);
            setIsFormOpen(true);
          }}
        >
          +
        </button>
      </section>

      <section className="habit-list" aria-label="習慣リスト">
        {habits.map((habit) => {
          const isDone = habit.completedDates.includes(today);
          return (
            <article className={`habit-card ${isDone ? "is-done" : ""}`} key={habit.id}>
              <button className="check-button" onClick={() => toggleToday(habit.id)} aria-label={`${habit.name}をチェック`}>
                {isDone ? "✓" : ""}
              </button>
              <div className="habit-body">
                <div className="habit-title-row">
                  <h3>{habit.name}</h3>
                  <span style={{ background: habit.color }} />
                </div>
                <p>{habit.reason}</p>
                <div className="habit-meta">
                  <strong>{streakFor(habit, today)}日</strong>
                  <span>streak</span>
                </div>
              </div>
              <div className="habit-actions">
                <button
                  onClick={() => {
                    setEditingId(habit.id);
                    setIsFormOpen(true);
                  }}
                >
                  編集
                </button>
                <button onClick={() => removeHabit(habit.id)}>削除</button>
              </div>
            </article>
          );
        })}
      </section>

      <section className="chart-section" aria-label="週間達成率">
        <div className="section-head compact">
          <div>
            <p className="eyebrow">Week</p>
            <h2>週間達成率</h2>
          </div>
        </div>
        <div className="bar-chart">
          {weekStats.map((stat) => (
            <div className="bar-item" key={stat.day}>
              <div className="bar-track">
                <span style={{ height: `${Math.max(stat.rate, 4)}%` }} />
              </div>
              <strong>{stat.rate}</strong>
              <small>{stat.label}</small>
            </div>
          ))}
        </div>
      </section>

      {isFormOpen && (
        <HabitForm
          initial={editingHabit}
          onCancel={() => {
            setEditingId(null);
            setIsFormOpen(false);
          }}
          onSubmit={upsertHabit}
        />
      )}
    </main>
  );
}

function HabitForm({
  initial,
  onCancel,
  onSubmit,
}: {
  initial?: Habit;
  onCancel: () => void;
  onSubmit: (draft: HabitDraft) => void;
}) {
  const [draft, setDraft] = useState<HabitDraft>({
    name: initial?.name ?? "",
    reason: initial?.reason ?? "",
    loss: initial?.loss ?? "",
    color: initial?.color ?? COLORS[0],
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.name.trim()) return;
    onSubmit({
      name: draft.name.trim(),
      reason: draft.reason.trim() || "今日の自分に小さな勝ちを渡す",
      loss: draft.loss.trim() || "明日の自分がもう一度ゼロから始めることになる",
      color: draft.color,
    });
  }

  return (
    <div className="sheet-backdrop" role="presentation">
      <form className="habit-form" onSubmit={submit}>
        <div className="form-head">
          <h2>{initial ? "習慣を編集" : "習慣を追加"}</h2>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="閉じる">
            ×
          </button>
        </div>

        <label>
          <span>習慣名</span>
          <input
            autoFocus
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            placeholder="例: 英単語を10個見る"
          />
        </label>
        <label>
          <span>今日やる理由</span>
          <textarea
            value={draft.reason}
            onChange={(event) => setDraft({ ...draft, reason: event.target.value })}
            placeholder="例: 未来の選択肢を増やす"
          />
        </label>
        <label>
          <span>やらなかった場合の損失</span>
          <textarea
            value={draft.loss}
            onChange={(event) => setDraft({ ...draft, loss: event.target.value })}
            placeholder="例: せっかく作った流れが切れる"
          />
        </label>

        <div className="color-row" aria-label="色を選択">
          {COLORS.map((color) => (
            <button
              type="button"
              key={color}
              className={draft.color === color ? "selected" : ""}
              style={{ background: color }}
              aria-label={`${color}を選択`}
              onClick={() => setDraft({ ...draft, color })}
            />
          ))}
        </div>

        <button className="save-button" type="submit">
          {initial ? "更新する" : "追加する"}
        </button>
      </form>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
