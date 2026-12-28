// Run with:  node --test
// These tests need no internet and no Cloudflare account. They use a fake AI and a fake database.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { CATEGORIES } from "./eventConfig.js";
import { chooseKind, isEventDay, pickGap } from "./schedule.js";
import { extractJson, validateNewsEvent, validatePriceEvent } from "./validate.js";
import { buildMessages } from "./prompt.js";
import { generateEvent } from "./generateEvent.js";
import { getMarketEventWith } from "./eventService.js";

const fallback = JSON.parse(readFileSync(new URL("./fallbackEvents.json", import.meta.url)));
const silent = () => {}; // keep test output clean
console.warn = silent;

// ---------- fakes ----------
const fakeAI = (reply) => ({ run: async () => ({ choices: [{ message: { content: reply } }] }) });

function fakeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE game_state (user_id TEXT PRIMARY KEY, next_event_day INTEGER DEFAULT 2);
    CREATE TABLE market_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, day INTEGER NOT NULL,
      headline TEXT NOT NULL, category TEXT NOT NULL, price_change_pct INTEGER NOT NULL,
      source TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (user_id, day));
  `);
  const prepare = (sql) => {
    let params = [];
    const stmt = {
      bind: (...p) => { params = p; return stmt; },
      first: async () => db.prepare(sql).get(...params) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...params) }),
      run: async () => db.prepare(sql).run(...params),
      _run: () => db.prepare(sql).run(...params),
    };
    return stmt;
  };
  return { raw: db, prepare, batch: async (list) => { for (const s of list) s._run(); } };
}

// ---------- fallback file ----------
test("fallback events follow the contract", () => {
  for (const e of fallback.priceEvents) {
    assert.ok(CATEGORIES.includes(e.category));
    assert.ok(e.priceChangePct !== 0 && Math.abs(e.priceChangePct) <= 30);
  }
  for (const e of fallback.newsOnlyEvents) {
    assert.equal(e.category, "none");
    assert.equal(e.priceChangePct, 0);
  }
});

// ---------- schedule ----------
test("schedule: kind, gap and event day", () => {
  assert.equal(chooseKind(() => 0.1), "news");
  assert.equal(chooseKind(() => 0.9), "price");
  assert.equal(pickGap(() => 0), 2);
  assert.equal(pickGap(() => 0.99), 3);
  assert.equal(isEventDay(1, 2), false);
  assert.equal(isEventDay(2, 2), true);
  assert.equal(isEventDay(5, 4), true); // a skipped day still triggers
});

// ---------- validate ----------
test("extractJson handles code fences and extra words", () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Sure! Here it is: {"a":1} Hope that helps'), { a: 1 });
  assert.throws(() => extractJson("no json here"));
  assert.throws(() => extractJson('{"a": '));
});

test("price event: clamps, rounds and rejects bad values", () => {
  const ok = { headline: "Chicken shortage", category: "ayam", priceChangePct: 15 };
  assert.deepEqual(validatePriceEvent(ok, CATEGORIES), ok);
  assert.equal(validatePriceEvent({ ...ok, priceChangePct: 50 }, CATEGORIES).priceChangePct, 30);
  assert.equal(validatePriceEvent({ ...ok, priceChangePct: -99 }, CATEGORIES).priceChangePct, -30);
  assert.equal(validatePriceEvent({ ...ok, priceChangePct: 5.6 }, CATEGORIES).priceChangePct, 6);
  assert.equal(validatePriceEvent({ ...ok, priceChangePct: "12" }, CATEGORIES).priceChangePct, 12);
  assert.throws(() => validatePriceEvent({ ...ok, priceChangePct: 0 }, CATEGORIES));
  assert.throws(() => validatePriceEvent({ ...ok, priceChangePct: 0.2 }, CATEGORIES)); // rounds to 0
  assert.throws(() => validatePriceEvent({ ...ok, priceChangePct: "lots" }, CATEGORIES));
  assert.throws(() => validatePriceEvent({ ...ok, category: "fish" }, CATEGORIES));
  assert.throws(() => validatePriceEvent({ ...ok, category: "none" }, CATEGORIES));
  assert.throws(() => validatePriceEvent({ ...ok, headline: "" }, CATEGORIES));
  assert.throws(() => validatePriceEvent({ ...ok, headline: "x".repeat(81) }, CATEGORIES));
  assert.throws(() => validatePriceEvent({ category: "ayam", priceChangePct: 5 }, CATEGORIES));
});

test("headline: tags are stripped and spaces tidied", () => {
  const e = validatePriceEvent(
    { headline: "  <b>Chicken</b>   prices   fall ", category: "ayam", priceChangePct: -5 }, CATEGORIES);
  assert.equal(e.headline, "bChicken/b prices fall");
  assert.ok(!/[<>]/.test(e.headline));
});

test("news event: category and change are forced to none / 0", () => {
  const e = validateNewsEvent({ headline: "Team wins", category: "ayam", priceChangePct: 25, extra: 1 });
  assert.deepEqual(e, { headline: "Team wins", category: "none", priceChangePct: 0 });
});

// ---------- prompt ----------
test("prompt contains the rules, categories and recent headlines", () => {
  const price = buildMessages("price", {
    categories: CATEGORIES, examples: fallback.priceEvents.slice(0, 3), recentHeadlines: ["Old headline"] });
  const text = price.map((m) => m.content).join("\n");
  assert.ok(text.includes("cheese_powder") && text.includes("-30 to 30") && text.includes("Old headline"));
  const news = buildMessages("news", { categories: CATEGORIES, examples: fallback.newsOnlyEvents.slice(0, 3) });
  const newsText = news.map((m) => m.content).join("\n");
  assert.ok(newsText.includes("NOTHING to do with food"));
  assert.ok(!newsText.includes("priceChangePct"));
});

// ---------- generateEvent ----------
test("generateEvent: good AI reply is used", async () => {
  const env = { AI: fakeAI('{"headline":"Sausage factory fire","category":"sosej","priceChangePct":22}') };
  const r = await generateEvent(env, "price", { fallback });
  assert.equal(r.source, "ai");
  assert.equal(r.event.category, "sosej");
});

test("generateEvent: fenced reply and out-of-range change are cleaned", async () => {
  const env = { AI: fakeAI('```json\n{"headline":"Big flood","category":"ayam","priceChangePct":80}\n```') };
  const r = await generateEvent(env, "price", { fallback });
  assert.equal(r.source, "ai");
  assert.equal(r.event.priceChangePct, 30);
});

test("generateEvent: news kind forces none / 0 even if the AI adds a price", async () => {
  const env = { AI: fakeAI('{"headline":"Parade downtown","category":"sosej","priceChangePct":10}') };
  const r = await generateEvent(env, "news", { fallback });
  assert.equal(r.source, "ai");
  assert.equal(r.event.category, "none");
  assert.equal(r.event.priceChangePct, 0);
});

test("generateEvent: bad reply, error and timeout all give a fallback of the same kind", async () => {
  const bad = await generateEvent({ AI: fakeAI("I cannot do that") }, "price", { fallback });
  assert.equal(bad.source, "fallback");
  assert.ok(bad.event.priceChangePct !== 0);

  const boom = await generateEvent({ AI: { run: async () => { throw new Error("3040 out of capacity"); } } }, "news", { fallback });
  assert.equal(boom.source, "fallback");
  assert.equal(boom.event.category, "none");

  const slow = { AI: { run: () => new Promise(() => {}) } }; // never answers
  const t = await generateEvent(slow, "price", { fallback, timeoutMs: 50 });
  assert.equal(t.source, "fallback");
});

test("generateEvent: fallback avoids recent headlines when it can", async () => {
  const recent = fallback.priceEvents.slice(1).map((e) => e.headline); // all but the first
  const r = await generateEvent({ AI: fakeAI("nope") }, "price", { fallback, recentHeadlines: recent });
  assert.equal(r.event.headline, fallback.priceEvents[0].headline);
});

// ---------- getMarketEventWith (fake database) ----------
test("schedule over several days, with one AI call per event day", async () => {
  const d1 = fakeD1();
  d1.raw.prepare("INSERT INTO game_state (user_id) VALUES ('u1')").run(); // next_event_day = 2
  let calls = 0;
  const env = { DB: d1, AI: { run: async () => { calls++; return { choices: [{ message: { content: '{"headline":"Chicken shortage","category":"ayam","priceChangePct":15}' } }] }; } } };
  const opts = { fallback, rand: () => 0.9 }; // 0.9 -> price event, gap of 3 days

  assert.equal(await getMarketEventWith(env, "u1", 1, opts), null); // day 1: nothing
  const e2 = await getMarketEventWith(env, "u1", 2, opts);           // day 2: first event
  assert.equal(e2.day, 2); assert.equal(e2.source, "ai"); assert.equal(e2.category, "ayam");
  assert.equal(calls, 1);

  const again = await getMarketEventWith(env, "u1", 2, opts);        // same day again: reuse
  assert.deepEqual(again, e2); assert.equal(calls, 1);

  assert.equal(d1.raw.prepare("SELECT next_event_day AS n FROM game_state WHERE user_id='u1'").get().n, 5);
  assert.equal(await getMarketEventWith(env, "u1", 3, opts), null);
  assert.equal(await getMarketEventWith(env, "u1", 4, opts), null);
  const e5 = await getMarketEventWith(env, "u1", 5, opts);           // day 5: next event
  assert.equal(e5.day, 5); assert.equal(calls, 2);
});

test("a failed AI call still gives an event and still schedules the next one", async () => {
  const d1 = fakeD1();
  d1.raw.prepare("INSERT INTO game_state (user_id) VALUES ('u2')").run();
  const env = { DB: d1, AI: { run: async () => { throw new Error("down"); } } };
  const e = await getMarketEventWith(env, "u2", 2, { fallback, rand: () => 0.1 }); // 0.1 -> news, gap 2
  assert.equal(e.source, "fallback");
  assert.equal(e.category, "none");
  assert.equal(d1.raw.prepare("SELECT next_event_day AS n FROM game_state WHERE user_id='u2'").get().n, 4);
});

test("players do not share events", async () => {
  const d1 = fakeD1();
  d1.raw.prepare("INSERT INTO game_state (user_id) VALUES ('a'), ('b')").run();
  const env = { DB: d1, AI: fakeAI('{"headline":"Chicken supply","category":"ayam","priceChangePct":-10}') };
  await getMarketEventWith(env, "a", 2, { fallback, rand: () => 0.9 });
  assert.equal(d1.raw.prepare("SELECT COUNT(*) AS c FROM market_events WHERE user_id='b'").get().c, 0);
});