# Market Event Contract

**Owners:** Member 4 (creates the events) and Member 3 (uses them in the game engine)
**Status:** Proposed (change to "Agreed" once Member 3 approves the Pull Request)
**Last updated:** (date)

## Purpose

Every 2 or 3 game days, a headline pops up on the 3D news ticker. Some headlines move the price of **one product category**. Others are just news and change nothing. The AI writes the headline. The game engine (Member 3) does all the money maths.

## 1. Two kinds of event

| Kind | `category` | `priceChangePct` | Example |
|---|---|---|---|
| **Price event** | one of the categories in section 2 | -30 to 30, **not 0** | "Sugar shortage hits suppliers" (sugar, +15) |
| **News-only event** | `"none"` | `0` | "Local football team wins the championship" |

## 2. Event shape (what the AI returns)

```json
{
  "headline": "Sugar shortage hits suppliers",
  "category": "sugar",
  "priceChangePct": 15
}
```

| Field | Type | Rule |
|---|---|---|
| `headline` | string | Plain text, 1 to 80 characters, shown on the 3D news ticker |
| `category` | string | `none`, or one of: `rice`, `sugar`, `cooking_oil`, `eggs`, `milk`, `bread`, `vegetables`, `snacks`, `drinks` |
| `priceChangePct` | integer | From -30 to 30. Positive means the market price goes up. Must be 0 when `category` is `none`, and not 0 otherwise |

The category list is **to confirm with Members 2 and 3**. Every starter product must belong to one of these categories.

## 3. When events happen (decided by code, not by the AI)

| Setting (kept in the config file) | Starting value | Meaning |
|---|---|---|
| `FIRST_EVENT_DAY` | 2 | The first headline appears on this game day |
| `EVENT_GAP_CHOICES` | `[2, 3]` | After each event, the next one comes 2 or 3 days later (picked at random) |
| `NEWS_ONLY_CHANCE` | 0.3 | Share of events that are news-only |

After making an event, the Worker picks the next gap and saves `next_event_day`. On the days in between, there is no event and nothing new pops up.

**The code decides the kind. The AI decides the content:**

- For a **price event**, the AI chooses the category and the percentage, and writes the headline.
- For a **news-only event**, the AI writes only a headline. The Worker sets `category` to `none` and `priceChangePct` to `0`, whatever the AI returned.

## 4. What Member 3 receives

The Worker adds two fields:

```json
{
  "day": 4,
  "source": "ai",
  "headline": "Sugar shortage hits suppliers",
  "category": "sugar",
  "priceChangePct": 15
}
```

| Field | Added by | Meaning |
|---|---|---|
| `day` | Worker | The game day this event belongs to |
| `source` | Worker | `"ai"` or `"fallback"` |

Member 3 calls one function inside the Worker (no extra HTTP request needed):

```js
const event = await getMarketEvent(env, userId, day)   // an event object, or null
```

- `null` means there is no event today.
- If `category` is `"none"`, change nothing in the prices.
- Otherwise, apply it to that category only:

```
newMarketPrice = oldPrice * (1 + dailyDrift) * (1 + priceChangePct / 100)
```

## 5. Checks the Worker runs (Member 4)

1. Parse the AI reply as JSON. Remove code fences if the model added them.
2. `headline` must be a non-empty string. Strip `<` and `>`, trim it, and reject it if it is over 80 characters.
3. **Price event:** `category` must be in the list (not `none`). Round `priceChangePct`, clamp it to -30..30, and reject it if it ends up as 0.
4. **News-only event:** ignore whatever the AI sent for `category` and `priceChangePct`. Set them to `none` and `0`.
5. Ignore any extra fields.
6. If anything fails, or the AI call errors out, pick a random event of the **same kind** from `fallbackEvents.json` (`priceEvents` or `newsOnlyEvents`) and set `source` to `"fallback"`.

## 6. Storage (Member 2 creates both)

The AI is called **only on event days**, and the result is saved and reused.

| Table | Columns |
|---|---|
| `market_events` | `id`, `user_id`, `day`, `headline`, `category`, `price_change_pct`, `source`, `created_at` |
| `game_state` (add a column) | `next_event_day` |

Add a unique rule on (`user_id`, `day`) in `market_events`.

## 7. Files

| File | Purpose |
|---|---|
| `marketEvent.schema.json` | The event shape as a JSON Schema |
| `fallbackEvents.json` | Hand-written events: `priceEvents` and `newsOnlyEvents` |

## Changing this contract

1. Tell the other owner **before** changing anything (a new field, a new category, a different range).
2. Change this file in a Pull Request.
3. The other owner approves it before it is merged.
4. Add a line to the changelog.

## Open questions

- [ ] Final category list (Members 2 and 3)
- [ ] Is -30 to 30 the right range for the game? (Member 3)
- [ ] Does the 3D ticker keep showing the last headline on days with no event? (Member 5)

## Changelog

| Date | Change | By |
|---|---|---|
| (date) | First version | Member 4 |
| (date) | Added news-only events, the 2 to 3 day schedule and `next_event_day` | Member 4 |
