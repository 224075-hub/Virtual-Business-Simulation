
import { useEffect, useState, useCallback } from 'react'

import { useAuth } from '../context/AuthContext'
import { businessApi } from './businessApi'

import MenuManagement from './MenuManagement'
import Restock from './Restock'
import History from './History'
import MarketEventPopup from './MarketEventPopup'
import DaySummary from './DaySummary'

import './business.css'

export default function BusinessPreview() {
  const { user, logout } = useAuth()

  const [page, setPage] = useState('menu')
  const [today, setToday] = useState(null)
  const [menu, setMenu] = useState([])
  const [inventory, setInventory] = useState(null)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [noGame, setNoGame] = useState(false)
  const [error, setError] = useState('')
  const [showEvent, setShowEvent] = useState(false)
  const [summary, setSummary] = useState(null)

  const eventStorageKey = useCallback(
    day => `chick-co-event-${user?.id}-${day}`,
    [user?.id]
  )

  // ========================================
  // LOAD ACTUAL GAME DATA
  // ========================================

  const loadGame = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const dayData = await businessApi.getToday()

      const [menuData, inventoryData] = await Promise.all([
        businessApi.getMenu(),
        businessApi.getInventory(),
      ])

      setToday(dayData)
      setMenu(menuData)
      setInventory(inventoryData)
      setNoGame(false)

      if (dayData.event) {
        const alreadySeen = localStorage.getItem(
          eventStorageKey(dayData.day)
        )

        setShowEvent(!alreadySeen)
      } else {
        setShowEvent(false)
      }

    } catch (err) {
      if (err.code === 'no_game') {
        setNoGame(true)
        setToday(null)
        setMenu([])
        setInventory(null)
        setSummary(null)
        setShowEvent(false)
      } else {
        setError(err.message || 'Unable to load your game.')
      }

    } finally {
      setLoading(false)
    }
  }, [eventStorageKey])

  useEffect(() => {
    loadGame()
  }, [loadGame])

  // ========================================
  // NEW GAME / RESET GAME
  // ========================================

  async function startNewGame() {
    if (busy || loading) return

    if (!noGame) {
      const confirmed = window.confirm(
        'Start a new game? Your current cash, inventory, menu and history will be reset.'
      )

      if (!confirmed) return
    }

    setBusy(true)
    setError('')

    try {
      await businessApi.newGame()

      const prefix = `chick-co-event-${user?.id}-`

      Object.keys(localStorage).forEach(key => {
        if (key.startsWith(prefix)) {
          localStorage.removeItem(key)
        }
      })

      setShowEvent(false)
      setSummary(null)
      setPage('menu')

      await loadGame()

    } catch (err) {
      setError(err.message || 'Unable to start a new game.')

    } finally {
      setBusy(false)
    }
  }

  // ========================================
  // MENU CRUD
  // ========================================

  async function addMenu(data) {
    const updatedMenu = await businessApi.addMenu(data)
    setMenu(updatedMenu)
  }

  async function updateMenu(id, price) {
    const updatedMenu = await businessApi.updateMenu(id, price)
    setMenu(updatedMenu)
  }

  async function discontinueMenu(id) {
    const updatedMenu = await businessApi.discontinueMenu(id)
    setMenu(updatedMenu)
  }

  // ========================================
  // RESTOCK UPDATE
  // ========================================

  function handleRestocked(updatedInventory) {
    setInventory(updatedInventory)

    setToday(previous => ({
      ...previous,
      cash: updatedInventory.cash,
      phase: updatedInventory.phase,
    }))
  }

  // ========================================
  // MARKET EVENT
  // ========================================

  function closeMarketEvent() {
    if (today?.day) {
      localStorage.setItem(
        eventStorageKey(today.day),
        'seen'
      )
    }

    setShowEvent(false)
    setPage('restock')
  }

  
  // ========================================
  // CONTINUE TO NEXT DAY
  // ========================================

  async function continueNextDay() {
    if (busy || loading) return

    setPage('restock')
    await loadGame()
  }

  // ========================================
  // LOGOUT
  // ========================================

  async function handleLogout() {
    if (busy) return

    setBusy(true)
    setError('')

    try {
      await logout()

    } catch (err) {
      setError(err.message || 'Unable to log out.')

    } finally {
      setBusy(false)
    }
  }

  // ========================================
  // MAIN WEBSITE
  // ========================================

  return (
    <div className="cc-app">

      {/* HEADER */}

      <header className="cc-header">

        <div className="cc-brand">

          <span className="cc-logo">🍗</span>

          <div>
            <h1>Chick & Co.</h1>
            <p>Pasar Malam Simulator</p>
          </div>

        </div>

        <div className="cc-header-stats">

          <div>
            <span>Player</span>
            <strong>
              {user?.username || 'Player'}
            </strong>
          </div>

          <div>
            <span>Business Day</span>

            <strong>
              {today
                ? String(today.day).padStart(2, '0')
                : '--'}
            </strong>
          </div>

          <div>
            <span>Available Cash</span>

            <strong>
              {today
                ? `RM ${Number(today.cash).toFixed(2)}`
                : '--'}
            </strong>
          </div>

          <button
            type="button"
            className="cc-logout-button"
            onClick={handleLogout}
            disabled={busy}
          >
            Log Out
          </button>

        </div>

      </header>

      {/* MAIN CONTENT */}

      <main className="cc-main">

        {/* HERO */}

        <section className="cc-hero">

          <div>

            <p>STALL MANAGEMENT</p>

            <h2>Good food. Good business.</h2>

            <span>
              Welcome, {user?.username || 'Player'}!
              Let's grow your food business.
            </span>

          </div>

          <div className="cc-hero-food">
            🍗
          </div>

        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="cc-dashboard-error"
            role="alert"
          >

            <span>{error}</span>

            <button
              type="button"
              onClick={loadGame}
              disabled={loading || busy}
            >
              Try Again
            </button>

          </div>
        )}

        {/* LOADING STATE */}

        {loading ? (

          <div className="cc-dashboard-state">

            <h2>Loading your stall...</h2>

            <p>
              Retrieving your business data.
            </p>

          </div>

        ) : noGame ? (

          /* NEW PLAYER */

          <section className="cc-dashboard-state">

            <div className="cc-state-icon">
              🏪
            </div>

            <h2>
              Your business journey starts here!
            </h2>

            <p>
              Start your own food stall, manage your menu,
              purchase ingredients and grow your business.
            </p>

            <button
              type="button"
              className="cc-start-button"
              onClick={startNewGame}
              disabled={busy}
            >
              {busy
                ? 'Creating Game...'
                : 'Start New Game'}
            </button>

          </section>

        ) : today ? (

          /* SAVED GAME DASHBOARD */

          <>

            {/* NAVIGATION */}

            <nav className="cc-dashboard-nav">

              <div className="cc-nav-links">

                <button
                  type="button"
                  className={
                    page === 'menu' ? 'active' : ''
                  }
                  onClick={() => setPage('menu')}
                  disabled={busy}
                >
                  🍗 My Menu
                </button>

                <button
                  type="button"
                  className={
                    page === 'restock' ? 'active' : ''
                  }
                  onClick={() => setPage('restock')}
                  disabled={busy}
                >
                  📦 Restock
                </button>

                <button
                  type="button"
                  className={
                    page === 'history' ? 'active' : ''
                  }
                  onClick={() => setPage('history')}
                  disabled={busy}
                >
                  📊 History
                </button>

                {summary && (
                  <button
                    type="button"
                    className={
                      page === 'summary' ? 'active' : ''
                    }
                    onClick={() => setPage('summary')}
                    disabled={busy}
                  >
                    📋 Day Summary
                  </button>
                )}

              </div>

              <div className="cc-nav-links">

                <button
                  type="button"
                  className="cc-reset-button"
                  onClick={startNewGame}
                  disabled={busy || loading}
                >
                  ↻ New Game
                </button>

                

              </div>

            </nav>

            {/* GAME STATUS */}

            <div className="cc-live-status">

              <span className="cc-status-dot" />

              Saved game loaded

              <span>•</span>

              Day {today.day}

              <span>•</span>

              {today.phase === 'selling'
                ? 'Selling Phase'
                : 'Preparation Phase'}

            </div>

            {/* ACTIVE SHIFT NOTICE */}

            {today.phase === 'selling' && (
              <div className="cc-dashboard-error">
                A selling shift is currently active.
                Menu and restock changes are restricted.
              </div>
            )}

            {/* MENU MANAGEMENT */}

            {page === 'menu' && (
              <MenuManagement
                menu={menu}
                onAdd={addMenu}
                onUpdate={updateMenu}
                onDiscontinue={discontinueMenu}
              />
            )}

            {/* RESTOCK */}

            {page === 'restock' && (
              <Restock
                inventory={inventory}
                onRestocked={handleRestocked}
              />
            )}

            {/* BUSINESS HISTORY */}

            {page === 'history' && (
              <History />
            )}

            {/* END-OF-DAY SUMMARY */}

            {page === 'summary' && summary && (
              <DaySummary
                summary={summary}
                onHistory={() => setPage('history')}
                onContinue={continueNextDay}
              />
            )}

          </>

        ) : (

          /* FAILED TO LOAD GAME */

          <div className="cc-dashboard-state">

            <h2>Unable to load game</h2>

            <p>
              Please check your connection and try again.
            </p>

            <button
              type="button"
              className="cc-start-button"
              onClick={loadGame}
              disabled={loading || busy}
            >
              Reload Game
            </button>

          </div>

        )}

      </main>

      {/* AI MARKET HEADLINE */}

      {showEvent &&
        today?.event &&
        page !== 'summary' &&
        !loading &&
        !busy && (
          <MarketEventPopup
            day={today.day}
            event={today.event}
            onClose={closeMarketEvent}
          />
        )}

    </div>
  )
}
