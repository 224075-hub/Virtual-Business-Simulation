import { EVENT_GAP_CHOICES, NEWS_ONLY_CHANCE } from "./eventConfig.js";

// "price" = moves one category's price, "news" = headline only
export function chooseKind(rand = Math.random) {
  return rand() < NEWS_ONLY_CHANCE ? "news" : "price";
}

// How many days until the next event (2 or 3)
export function pickGap(rand = Math.random) {
  return EVENT_GAP_CHOICES[Math.floor(rand() * EVENT_GAP_CHOICES.length)];
}

export function isEventDay(day, nextEventDay) {
  return day >= nextEventDay;
}