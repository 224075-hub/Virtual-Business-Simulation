# Ayam Gunting Stall: Pasar Malam Simulator

SSE3308 (K1) group project, Topic #8: Virtual Business Simulation.

> Lines marked **TODO** need the team to fill in or confirm them. Delete this note when none are left.

## What it is

A web game where the player runs an *ayam gunting* stall at a pasar malam, one day at a time. The stall sells ayam gunting, sosej and three toppings (serbuk cheese, chilli and ori). Each day the player restocks, sets prices, serves customers in a 3D stall, and sees the day's revenue and profit. Every 2 to 3 game days, an AI-written market headline appears as a popup and may change an ingredient's price.

Inspired by [Jom Niaga](https://github.com/qiemx/jom-niaga). We built our own stall, code and sounds, and did not copy its code or assets.

## Game flow

1. Start game: log in, then choose New game or Continue.
2. Day overview: the AI headline popup appears on event days.
3. Restock: buy ingredients at today's supplier prices and set selling prices.
4. Sell: a timed shift where the player serves customers in the 3D stall.
5. Day ends: a summary shows revenue, ingredient cost and profit. Then restock again.

## Tech stack

| Layer | Tool |
|---|---|
| Frontend | Vite + React + React Three Fiber |
| Middle layer (API) | Cloudflare Worker |
| Database | Cloudflare D1 |
| AI | Cloudflare Workers AI (`@cf/google/gemma-4-26b-a4b-it`) |
| Hosting | Cloudflare Workers (serves the API and the built site) **TODO: confirm** |
| Code | GitHub |

## Team

| Member | Name | Area |
|---|---|---|
| 1 | **TODO** | Login and security, Cloudflare account owner |
| 2 | **TODO** | Database, CRUD and 2D screens |
| 3 | **TODO** | Game engine |
| 4 | **TODO** | AI events, GitHub, deployment |
| 5 | **TODO** | 3D stall and serving |

## Folder layout

**TODO: update once the project is scaffolded.**

```
docs/                 Contracts and plans (e.g. market-event-contract.md)
worker/src/ai/        AI market events (see its own README.md)
worker/               Worker (API) code
src/                  React app
```

## Run it on your laptop

You need: Git, Node.js (the current LTS version), VS Code, and access to the team's Cloudflare account (ask Member 1 to invite you).

1. Clone the repo and open the folder in VS Code.
2. Install packages: `npm install`
3. Log in to Cloudflare: `npx wrangler login`
4. Create your local secrets file: copy `.dev.vars.example` to `.dev.vars` and fill it in. **TODO: list the variable names**
5. Set up the local database: **TODO: add the migration command**
6. Start the app: `npm run dev` and open the address it prints. **TODO: confirm the command**

Using the AI locally counts against Cloudflare's free Neuron allowance, even on your laptop.

### Run the AI tests

```
cd worker/src/ai
node --test
```

Needs Node 22.5 or newer. These tests use a fake AI and a fake database, so they cost nothing.

## Secrets

Never commit `.env`, `.dev.vars` or any key. For the deployed app, set secrets with `npx wrangler secret put NAME`. **TODO: list the secret names.**

## Deploy

1. Make sure you are a member of the team's Cloudflare account.
2. Build the site: `npm run build`
3. Deploy: `npx wrangler deploy`
4. If the database changed, run the migrations against the real database too. **TODO: add the command**

Live address: **TODO**

## Branches and workflow

- Never push directly to `main`.
- Each member works on their own branch and opens a Pull Request when a piece works.
- Pull the latest `main` into your branch before each work session.
- One teammate approves each Pull Request before it is merged.

## Security (three layers)

- **Front:** the React app sends logged-out users to the login page.
- **Middle:** the Worker checks the session on every request, validates inputs and calculates all money results.
- **Back:** D1 can only be reached through the Worker, and every query is tied to the logged-in player.

Passwords are hashed with PBKDF2 and a random salt per user. Only the hash is stored.

## AI feature

The Worker asks Workers AI for one market headline on event days, checks the reply, and uses a hand-written fallback if the AI fails. See `worker/src/ai/README.md` and `docs/market-event-contract.md`.

## Credits and licences

| Item | Source | Licence |
|---|---|---|
| Jom Niaga | Inspiration only | Not reused |
| 3D models | **TODO** | **TODO** |
| Sounds and fonts | **TODO** | **TODO** |

## Known limits

- The AI headline can occasionally disagree with its number. The code limits the size of any change and falls back to a fixed event when needed.
- The free Cloudflare plan has daily limits on AI Neurons and D1 row reads and writes.
- The game data is made up for learning purposes.
