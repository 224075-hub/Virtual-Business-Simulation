import { HEADLINE_MAX, PRICE_CHANGE_LIMIT } from "./eventConfig.js";

// Turn the model's text into an object. Handles ```json fences and extra words.
export function extractJson(text) {
  const cleaned = String(text ?? "").replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON object found in the reply");
  return JSON.parse(cleaned.slice(start, end + 1));
}

// Plain text only, 1 to 80 characters
export function cleanHeadline(value) {
  if (typeof value !== "string") throw new Error("headline must be a string");
  const headline = value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  if (headline.length === 0) throw new Error("headline is empty");
  if (headline.length > HEADLINE_MAX) throw new Error("headline is too long");
  return headline;
}

// Price event: real category, whole-number change that is not 0
export function validatePriceEvent(raw, categories) {
  const headline = cleanHeadline(raw?.headline);
  if (!categories.includes(raw?.category)) throw new Error("unknown category");
  const num = Number(raw?.priceChangePct);
  if (!Number.isFinite(num)) throw new Error("priceChangePct is not a number");
  const clamped = Math.max(-PRICE_CHANGE_LIMIT, Math.min(PRICE_CHANGE_LIMIT, Math.round(num)));
  if (clamped === 0) throw new Error("priceChangePct must not be 0 for a price event");
  return { headline, category: raw.category, priceChangePct: clamped };
}

// News-only event: we keep the headline and ignore anything else the AI sent
export function validateNewsEvent(raw) {
  return { headline: cleanHeadline(raw?.headline), category: "none", priceChangePct: 0 };
}