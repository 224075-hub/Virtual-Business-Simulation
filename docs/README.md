# AI market events (Member 4)

Writes one headline every 2 or 3 game days. Some headlines move one category's price, some are news only.
The rules are in `docs/market-event-contract.md`.

## Files

| File | What it does |
|---|---|
| `getMarketEvent.js` | **The function Member 3 calls.** Returns the day's event, or `null` |
| `eventService.js` | The logic: is today an event day, reuse or create, save, schedule the next one |
| `generateEvent.js` | Calls Workers AI, checks the reply, falls back if anything goes wrong |
| `prompt.js` | The instructions sent to the model |
| `validate.js` | Clean-up and checks (clamp to -30..30, force news-only to `none` / `0`) |
| `schedule.js` | Which kind of event, and the 2 or 3 day gap |
| `eventConfig.js` | All the settings in one place |
| `fallbackEvents.json` | Hand-written events used when the AI fails |
| `marketEvent.schema.json` | The event shape as a JSON Schema |
| `ai.test.js` | 15 tests (no internet or Cloudflare account needed) |

## One-time setup

1. **AI binding** in the Worker config file (`wrangler.jsonc`):
   ```jsonc
   { "ai": { "binding": "AI" } }
   ```
   No API key goes in the code. The binding uses your Cloudflare account.
2. **D1 binding named `DB`** (Member 2 sets this up).
3. **Tables** (ask Member 2, and match the `user_id` type to Member 1's):
   ```sql
   CREATE TABLE market_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     user_id TEXT NOT NULL,
     day INTEGER NOT NULL,
     headline TEXT NOT NULL,
     category TEXT NOT NULL,
     price_change_pct INTEGER NOT NULL,
     source TEXT NOT NULL,
     created_at TEXT NOT NULL,
     UNIQUE (user_id, day)
   );

   ALTER TABLE game_state ADD COLUMN next_event_day INTEGER DEFAULT 2;
   ```
   Every player needs a `game_state` row from the start. When a game restarts, delete that player's `market_events` and set `next_event_day` back to 2.
4. Log in once: `npx wrangler login`

## Try the AI on its own (temporary)

Add this to the Worker's `fetch` function, run `npx wrangler dev`, and open
`http://localhost:8787/dev/ai-test?kind=price` (or `kind=news`):

```js
import { generateEvent } from "./ai/generateEvent.js";
import fallbackEvents from "./ai/fallbackEvents.json";

// inside fetch(request, env):
const url = new URL(request.url);
if (url.pathname === "/dev/ai-test") {
  const kind = url.searchParams.get("kind") === "news" ? "news" : "price";
  return Response.json(await generateEvent(env, kind, { fallback: fallbackEvents }));
}
```

**Delete this route before you merge or deploy.** It has no login check, so anyone could use up your free Neurons.

Look at `source` in the answer. `"ai"` means the model worked. `"fallback"` means something failed, and the reason is printed in the Wrangler log as `AI event failed, using a fallback event: ...`.

Local development still uses Cloudflare's models, so it counts against the 10,000 free Neurons per day.

## How Member 3 uses it

```js
import { getMarketEvent } from "./ai/getMarketEvent.js";

const event = await getMarketEvent(env, userId, day);   // an event object, or null
if (event && event.category !== "none") {
  // multiply that category's market price by (1 + event.priceChangePct / 100)
}
```

Calling it again for the same day returns the same event and does not call the AI again.

## Run the tests

```
node --test
```

You need Node 22.5 or newer. If Node says "Cannot use import statement outside a module", add `"type": "module"` to `package.json`.

## Notes

- The call follows Cloudflare's own Gemma 4 example: `env.AI.run(model, { messages, chat_template_kwargs: { enable_thinking: false } })`, and the answer is read from `choices[0].message.content`.
- `max_tokens` is a common setting that I did not find confirmed on the model's page. If the real call fails and the log mentions it, delete that line in `generateEvent.js`.
- To change the model, edit `AI_MODEL` in `eventConfig.js`. Pick one from the free list.