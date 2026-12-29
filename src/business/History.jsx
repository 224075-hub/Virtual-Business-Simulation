
import { useEffect, useState } from 'react'
import { businessApi } from './businessApi'

const money = value =>
  `RM ${Number(value || 0).toFixed(2)}`

export default function History() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    businessApi.getHistory()
      .then(data => {
        if (active) setRecords(data)
      })
      .catch(err => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const totalRevenue = records.reduce(
    (sum, row) => sum + row.revenue, 0
  )

  const totalProfit = records.reduce(
    (sum, row) => sum + row.profit, 0
  )

  const totalCustomers = records.reduce(
    (sum, row) => sum + row.customersServed, 0
  )

  return (
    <section className="cc-history">

      <div className="cc-section-heading">
        <div>
          <h2>Business History</h2>
          <p>
            Track your daily business performance
            and celebrate your progress.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="cc-empty">
          <p>Loading business history...</p>
        </div>
      ) : error ? (
        <div className="cc-alert error">
          {error}
        </div>
      ) : (
        <>
          <div className="cc-history-stats">

            <article>
              <div className="cc-history-icon">💰</div>
              <span>Total Revenue</span>
              <h2>{money(totalRevenue)}</h2>
            </article>

            <article>
              <div className="cc-history-icon">📈</div>
              <span>Total Profit</span>

              <h2 className={
                totalProfit >= 0
                  ? 'cc-positive'
                  : 'cc-negative'
              }>
                {money(totalProfit)}
              </h2>
            </article>

            <article>
              <div className="cc-history-icon">👥</div>
              <span>Customers Served</span>
              <h2>{totalCustomers}</h2>
            </article>

            <article>
              <div className="cc-history-icon">📅</div>
              <span>Completed Days</span>
              <h2>{records.length}</h2>
            </article>

          </div>

          <div className="cc-history-heading">
            <h3>Daily Performance</h3>
            <p>
              A record of your completed business days.
            </p>
          </div>

          {records.length === 0 ? (
            <div className="cc-empty">
              <div className="cc-empty-icon">📋</div>

              <h3>No business records yet</h3>

              <p>
                Complete your first selling day
                to view your performance here.
              </p>
            </div>
          ) : (
            <div className="cc-table-wrapper">

              <table className="cc-history-table">

                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Revenue</th>
                    <th>Cost</th>
                    <th>Profit</th>
                    <th>Served</th>
                    <th>Lost</th>
                    <th>Remaining Cash</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map(row => (
                    <tr key={row.day}>

                      <td>
                        <span className="cc-day-badge">
                          Day {String(row.day).padStart(2, '0')}
                        </span>
                      </td>

                      <td>{money(row.revenue)}</td>

                      <td>{money(row.ingredientCost)}</td>

                      <td className={
                        row.profit >= 0
                          ? 'cc-positive'
                          : 'cc-negative'
                      }>
                        {money(row.profit)}
                      </td>

                      <td>{row.customersServed}</td>

                      <td>{row.customersLost}</td>

                      <td>
                        <strong>{money(row.cash)}</strong>
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>

            </div>
          )}
        </>
      )}

    </section>
  )
}
