// Connects the game engine to the login (Member 1) and the AI events (Member 4).
//
// In worker/src/index.ts, before "Route not found":
//   const gameResponse = await gameApi(request, env)
//   if (gameResponse) return gameResponse
import { requireUser } from '../src/requireUser'
import { getMarketEvent } from '../src/ai/getMarketEvent.js'
import { handleGameRequest, isGameRequest } from './routes.js'

export async function gameApi(request, env) {
  if (!isGameRequest(request)) return null // not ours, for example /api/auth/login

  const auth = await requireUser(request)
  if (auth instanceof Response) return auth // 401 when not logged in

  // auth.id comes from the session, so players can only reach their own game.
  return handleGameRequest(request, env, { userId: auth.id, getMarketEvent })
}
