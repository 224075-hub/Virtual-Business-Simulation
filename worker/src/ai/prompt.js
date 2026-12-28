import { CATEGORY_NOTES, HEADLINE_MAX, PRICE_CHANGE_LIMIT } from "./eventConfig.js";

const SYSTEM =
  "You write short news headlines for a game about running an ayam gunting stall at a " +
  "pasar malam (night market) in a small Malaysian town. Use made-up places only, with no real brands, companies or people. " +
  "Reply with ONLY one JSON object. No explanation and no code fences.";

export function buildMessages(kind, { categories, examples = [], recentHeadlines = [] }) {
  const avoid = recentHeadlines.length
    ? `Do not repeat or closely copy these recent headlines:\n- ${recentHeadlines.join("\n- ")}\n\n`
    : "";
  const maxLen = HEADLINE_MAX - 10;

  let user;
  if (kind === "news") {
    const shown = examples.map((e) => JSON.stringify({ headline: e.headline })).join("\n");
    user =
      "Write ONE light local news headline that has NOTHING to do with food, shops or prices " +
      "(for example sports, events, roads or weather).\n\n" +
      `Rules:\n- "headline": plain text, at most ${maxLen} characters.\n\n` +
      avoid +
      `Examples of the format:\n${shown}\n\nReturn only the JSON object.`;
  } else {
    const shown = examples.map((e) => JSON.stringify(e)).join("\n");
    user =
      "Write ONE market news event that changes the supplier price of ONE ingredient used by the stall.\n\n" +
      `Allowed categories: ${categories.map((c) => (CATEGORY_NOTES[c] ? `${c} (${CATEGORY_NOTES[c]})` : c)).join(", ")}\n\n` +
      "Rules:\n" +
      `- "headline": plain text, news style, at most ${maxLen} characters.\n` +
      '- "category": exactly one of the allowed categories.\n' +
      `- "priceChangePct": a whole number from -${PRICE_CHANGE_LIMIT} to ${PRICE_CHANGE_LIMIT}, not 0. ` +
      "Positive means the price goes up, negative means it goes down.\n" +
      "- Make the size of the change match the story: a small story means a small change.\n\n" +
      avoid +
      `Examples of the format:\n${shown}\n\nReturn only the JSON object.`;
  }
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: user },
  ];
}