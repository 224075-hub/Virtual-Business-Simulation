// Settings for the AI market events.
// The rules behind these numbers are in docs/market-event-contract.md.

export const AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const AI_TIMEOUT_MS = 8000;   // give up and use a fallback event after this long
export const AI_MAX_TOKENS = 200;    // a headline is short; this also caps Neuron use

export const CATEGORIES = [
  "ayam", "sosej", "cheese_powder", "chilli_powder", "ori_powder", "oil",
];
// Short explanations, so the model knows what each category means
export const CATEGORY_NOTES = {
  ayam: "chicken",
  sosej: "sausages",
  cheese_powder: "serbuk cheese topping",
  chilli_powder: "serbuk chilli topping",
  ori_powder: "ori (original) seasoning topping",
  oil: "cooking oil for frying",
};
export const PRICE_CHANGE_LIMIT = 30; // priceChangePct is kept between -30 and 30
export const HEADLINE_MAX = 80;

// When events happen (decided by code, not by the AI)
export const FIRST_EVENT_DAY = 2;
export const EVENT_GAP_CHOICES = [2, 3]; // days until the next event
export const NEWS_ONLY_CHANCE = 0.3;     // share of events that change no price