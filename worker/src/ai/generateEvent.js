import { AI_MAX_TOKENS, AI_MODEL, AI_TIMEOUT_MS, CATEGORIES } from "./eventConfig.js";
import { buildMessages } from "./prompt.js";
import { extractJson, validateNewsEvent, validatePriceEvent } from "./validate.js";

function pickOne(list, rand) {
  return list[Math.floor(rand() * list.length)];
}

function pickSome(list, n, rand) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("AI call timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// One call to Workers AI. The reply comes back in the chat.completion format.
export async function askModel(env, messages) {
  const res = await env.AI.run(AI_MODEL, {
    messages,
    max_tokens: AI_MAX_TOKENS,
    chat_template_kwargs: { enable_thinking: false }, // no "thinking" text: faster and cheaper
  });
  return res?.choices?.[0]?.message?.content ?? "";
}

// Ask the AI for an event of this kind ("price" or "news"). Never throws:
// if anything goes wrong we return a hand-written fallback event instead.
export async function generateEvent(
  env,
  kind,
  { fallback, recentHeadlines = [], rand = Math.random, timeoutMs = AI_TIMEOUT_MS } = {},
) {
  const pool = kind === "news" ? fallback.newsOnlyEvents : fallback.priceEvents;
  try {
    const messages = buildMessages(kind, {
      categories: CATEGORIES,
      examples: pickSome(pool, 3, rand),
      recentHeadlines,
    });
    const text = await withTimeout(askModel(env, messages), timeoutMs);
    const raw = extractJson(text);
    const event = kind === "news" ? validateNewsEvent(raw) : validatePriceEvent(raw, CATEGORIES);
    return { event, source: "ai" };
  } catch (err) {
    // If EVERY event says "fallback", read this message in the Wrangler logs.
    console.warn("AI event failed, using a fallback event:", err.message);
    const fresh = pool.filter((e) => !recentHeadlines.includes(e.headline));
    return { event: { ...pickOne(fresh.length ? fresh : pool, rand) }, source: "fallback" };
  }
}