import { FIRST_EVENT_DAY } from "./eventConfig.js";
import { generateEvent } from "./generateEvent.js";
import { chooseKind, isEventDay, pickGap } from "./schedule.js";

function toEvent(row) {
  return {
    day: row.day,
    source: row.source,
    headline: row.headline,
    category: row.category,
    priceChangePct: row.price_change_pct,
  };
}

async function readEvent(db, userId, day) {
  const row = await db
    .prepare(
      "SELECT day, headline, category, price_change_pct, source FROM market_events WHERE user_id = ? AND day = ?",
    )
    .bind(userId, day)
    .first();
  return row ? toEvent(row) : null;
}

// The main logic. Returns the event for this game day, or null if there is none.
// The wrapper in getMarketEvent.js supplies the fallback data.
export async function getMarketEventWith(env, userId, day, { fallback, rand = Math.random, timeoutMs } = {}) {
  const db = env.DB;

  // 1. Already made for this day? Reuse it, so the AI is called only once per event day.
  const existing = await readEvent(db, userId, day);
  if (existing) return existing;

  // 2. Is today an event day?
  const state = await db
    .prepare("SELECT next_event_day FROM game_state WHERE user_id = ?")
    .bind(userId)
    .first();
  const nextEventDay = state?.next_event_day ?? FIRST_EVENT_DAY;
  if (!isEventDay(day, nextEventDay)) return null;

  // 3. Make the event (AI first, fallback if it fails)
  const recent = await db
    .prepare("SELECT headline FROM market_events WHERE user_id = ? ORDER BY day DESC LIMIT 5")
    .bind(userId)
    .all();
  const recentHeadlines = (recent.results ?? []).map((r) => r.headline);

  const { event, source } = await generateEvent(env, chooseKind(rand), {
    fallback,
    recentHeadlines,
    rand,
    timeoutMs,
  });

  // 4. Save it and schedule the next one (2 or 3 days later)
  await db.batch([
    db
      .prepare(
        "INSERT OR IGNORE INTO market_events (user_id, day, headline, category, price_change_pct, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(userId, day, event.headline, event.category, event.priceChangePct, source, new Date().toISOString()),
    db
      .prepare("UPDATE game_state SET next_event_day = ? WHERE user_id = ?")
      .bind(day + pickGap(rand), userId),
  ]);

  return readEvent(db, userId, day);
}