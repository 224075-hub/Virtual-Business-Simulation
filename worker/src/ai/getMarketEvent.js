import fallbackEvents from "./fallbackEvents.json";
import { getMarketEventWith } from "./eventService.js";

// Member 3 calls this inside the Worker:
//   const event = await getMarketEvent(env, userId, day);   // an event object, or null
export function getMarketEvent(env, userId, day) {
  return getMarketEventWith(env, userId, day, { fallback: fallbackEvents });
}