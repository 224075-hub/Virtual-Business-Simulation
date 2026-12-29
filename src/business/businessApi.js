
const API_URL = (
  import.meta.env.VITE_API_URL || ''
).replace(/\/+$/, '').replace(/\/api$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(
      data?.message || data?.error || 'Request failed.'
    )

    error.status = response.status
    error.code = data?.error

    throw error
  }

  if (data === null) {
    throw new Error('Invalid API response.')
  }

  return data
}

export const businessApi = {
  getMe() {
    return request('/auth/me')
  },

  getMenu() {
    return request('/menu')
  },

  addMenu(data) {
    return request('/menu', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  updateMenu(id, price) {
    return request(`/menu/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ price }),
    })
  },

  discontinueMenu(id) {
    return request(`/menu/${id}`, {
      method: 'DELETE',
    })
  },

  getInventory() {
    return request('/inventory')
  },

  restock(day, purchases) {
    return request('/restock', {
      method: 'POST',
      body: JSON.stringify({
        day,
        purchases,
      }),
    })
  },

  getHistory() {
    return request('/history')
  },

  getToday() {
    return request('/day/today')
  },

  startDay() {
  return request('/day/start', {
    method: 'POST',
  })
},

closeDay(day, servedCustomerIds, wasted = {}) {
  return request('/day/close', {
    method: 'POST',
    body: JSON.stringify({
      day,
      servedCustomerIds,
      wasted,
    }),
  })
},

  newGame() {
    return request('/game/new', {
      method: 'POST',
    })
  },
}
