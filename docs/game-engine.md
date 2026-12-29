# Chick & Co. game engine (Member 3)

The browser only plays the game. The Worker decides the customers, the prices and the money.

| File in `worker/game/` | What it holds |
|---|---|
| `config.js` | Every number in the game. Change the balance here only |
| `formulas.js` | The maths. No database, so it is easy to test |
| `routes.js` | The four endpoints |
| `gameApi.js` | Connects the endpoints to the login and the AI events |
| `schema.proposed.sql` | The tables the engine needs, for Member 2 to copy |
| `tests/`, `demo.js` | In `worker/game`, run `npm install` once, then `npm test` or `npm run demo` (plays 10 days and prints the results) |

## Connecting it to the main Worker

`gameApi.js` checks the login with `requireUser` and passes the player's id to the engine. In `worker/src/index.ts`:

```js
import { gameApi } from '../game/gameApi.js'

// inside fetch, before "Route not found":
const gameResponse = await gameApi(request, env)
if (gameResponse) return gameResponse
```

It needs `worker/src/requireUser` (Member 1) and `worker/src/ai/getMarketEvent.js` (Member 4).

The D1 binding must be called `DB`. A path may start with `/api` or not.

## Endpoints

| Endpoint | What it does |
|---|---|
| `POST /game/new` | Deletes this player's old game, then creates cash, stock and menu. `next_event_day` goes back to 2 |
| `GET /day/today` | `{ day, phase, cash, supplierPrices, stock, event }`. `phase` is `restock` or `selling`. 404 `no_game` means show only "New game" |
| `POST /day/start` | `{ day, shiftSeconds, customers, stock }`. `stock` is in portions, for example `{ "ayam": 30, "oil": 40 }`. Calling it again returns the same customers |
| `POST /day/close` | Receives `{ day, servedCustomerIds, wasted }`, with the ids in the order they were served, and returns the summary below |

```json
{ "day": 1, "revenue": 202, "ingredientCost": 71.85, "profit": 130.15,
  "customersServed": 17, "customersLost": 4,
  "leftoverStock": { "ayam": 5, "sosej": 7 }, "cash": 242.8 }
```

`wasted` is optional: food that was burnt or thrown away, in portions, for example `{ "ayam": 1, "oil": 1 }`. It comes out of the stock and is part of `ingredientCost`.

Errors look like `{ "error": "empty_menu", "message": "..." }`.

## Formulas

**Supplier price**, once per game day:

`newPrice = oldPrice x (1 + dailyDrift) x (1 + priceChangePct / 100)`

`dailyDrift` is a random -4% to +4%, plus a pull of 15% of the way back to the normal price, so a headline's effect fades over several days. The headline part applies to its own ingredient only. The price always stays between 0.5x and 2x the base price.

**Demand** for one item with one topping:

`demand = 1 - 1.5 x (price / fairPrice - 1)`, kept between 0 and 1.3

At the fair price demand is 1. At 10% too expensive it is 0.85. At about 67% too expensive it is 0.

**Customers** = 20 x average demand (weighted by popularity) x luck (0.9 to 1.1)

**Profit** = revenue - ingredient cost, where the cost is the portions used x the average price paid per portion.

## How cheating is stopped

- The browser sends ids only, never money. Invented and repeated ids are ignored.
- A customer only counts if they had already arrived, using the Worker's clock.
- Orders beyond the stock are ignored.
- Selling prices are locked when the shift starts.
- Restarting a shift gives the same customers.
- A day can be closed once only (`UNIQUE (user_id, day)`). A double click returns the same summary.

**Limit:** a modified browser could wait out the whole shift and then claim it served everyone. The most it can gain is the result of a perfect player.

## To confirm with the team

- [ ] **Members 1 and 2:** the type of `user_id` (I used TEXT).
- [ ] **Member 2:** the tables in `schema.proposed.sql`. `POST /game/new` seeds each player's rows, so no separate seed file is needed.
- [ ] **Member 2:** the restock endpoint updates cash and stock for purchases, and only when `phase` is `restock`. `planPurchase` in `formulas.js` does the maths, and `tests/testdb.js` has an example. The engine updates cash and stock for sales.
- [ ] **Member 2:** a price is for one **pack**, and stock is counted in **portions** (1 pack of ayam = 2 portions).
- [ ] **Member 2:** a menu item needs a recipe in `config.js`. The engine ignores items without one, so "add" means adding an item from that list.
- [ ] **Member 4:** the six event categories match `INGREDIENTS` in `config.js`: `ayam`, `sosej`, `cheese_powder`, `chilli_powder`, `ori_powder`, `oil`.
- [ ] **Member 2:** `oil` is a sixth ingredient. One pack is RM7.00 and holds 20 portions, and every item uses 1 portion. The restock screen must sell it, because nothing can be fried without it.
- [ ] **Member 4:** `getMarketEvent` is called several times a day. It must return the saved event for that day if there is one, and only then look at `next_event_day`.
- [ ] **Member 4:** a `customers` category already works (`priceChangePct: -30` means 30% fewer customers). Do we want it?
- [ ] **Member 5:** send `servedCustomerIds` in serving order, and open `GET /day/today` before `POST /day/start`.
- [ ] **Everyone:** a player with no cash and no stock can only press New game. Is that our "game over"?

## Notes for the stall screen (Member 5)

- **Five at a time:** at most `MAX_AT_STALL` customers stand at the stall. The next ones wait in line, and their patience starts when they step up. So a customer can appear later than `arriveAt`, never earlier.
- **Patience:** 55 to 65 seconds, plus 5 seconds for each extra thing in the order.
- **Restart and Stop** only touch the screen. The Worker keeps the same customers, and `POST /day/start` returns them again.
- **Close stall** sends `POST /day/close` early, with the customers served so far.
