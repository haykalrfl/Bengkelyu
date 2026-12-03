// Workshop dashboard: bento layout with service pipeline and revenue spark.
import { useState } from 'react'
import Avatar from '../components/ui/Avatar'
import Badge from '../components/ui/Badge'
import Button from '../components/Button'
import {
  ArrowRightIcon,
  BoxIcon,
  PlusIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  WalletIcon,
} from '../components/Icons'
import { useAppData } from '../hooks/useAppData'
import { useAuth } from '../hooks/useAuth'
import {
  currentMonthKey,
  formatCurrency,
  formatDate,
  formatDateInput,
  monthKey,
} from '../utils/format'
import { ORDER_STATUS } from '../utils/status'

const PIPELINE = [
  { status: 'antri', color: 'var(--status-queue)' },
  { status: 'dikerjakan', color: 'var(--status-progress)' },
  { status: 'selesai', color: 'var(--status-done)' },
  { status: 'dibayar', color: 'var(--status-paid)' },
]

function buildWeek(orders, offset = 0) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index) - offset)

    const key = formatDateInput(date)
    const entries = orders.filter(
      (order) =>
        (order.status === 'selesai' || order.status === 'dibayar') &&
        (order.completedAt ?? order.createdAt) === key,
    )

    return {
      key,
      total: entries.reduce((sum, order) => sum + Number(order.estimate), 0),
      count: entries.length,
      label: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date),
      fullLabel: formatDate(key),
    }
  })
}

function RevenueSpark({ week }) {
  const width = 640
  const height = 148
  const padX = 8
  const padTop = 16
  const padBottom = 10
  const max = Math.max(...week.map((day) => day.total), 1)
  const usableWidth = width - padX * 2
  const usableHeight = height - padTop - padBottom
  const step = week.length > 1 ? usableWidth / (week.length - 1) : 0

  const points = week.map((day, index) => ({
    ...day,
    x: padX + step * index,
    y: height - padBottom - (day.total / max) * usableHeight,
  }))

  const linePath = points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
    )
    .join(' ')

  const areaPath = `${linePath} L ${(padX + usableWidth).toFixed(1)} ${
    height - padBottom
  } L ${padX.toFixed(1)} ${height - padBottom} Z`

  const peakIndex = week.reduce(
    (best, day, index) => (day.total > week[best].total ? index : best),
    0,
  )
  const hasRevenue = week.some((day) => day.total > 0)

  return (
    <div className="spark">
      <svg
        className="spark-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Grafik pendapatan tujuh hari terakhir"
      >
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            className="spark-grid-line"
            x1={padX}
            x2={width - padX}
            y1={padTop + usableHeight * ratio}
            y2={padTop + usableHeight * ratio}
          />
        ))}

        <path d={areaPath} fill="url(#revenue-fill)" />
        <path className="spark-line" d={linePath} />

        {points.map((point, index) => (
          <circle
            key={point.key}
            className={`spark-dot ${
              hasRevenue && index === peakIndex ? 'is-peak' : ''
            }`}
            cx={point.x}
            cy={point.y}
            r={hasRevenue && index === peakIndex ? 3.8 : 2.6}
          >
            <title>{`${point.fullLabel}: ${formatCurrency(point.total)}`}</title>
          </circle>
        ))}
      </svg>

      <div className="spark-labels" aria-hidden="true">
        {week.map((day, index) => (
          <span
            key={day.key}
            className={`spark-label ${
              day.total > 0 && index === peakIndex ? 'is-peak' : ''
            }`}
            title={day.fullLabel}
          >
            {day.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function Dashboard({ onNavigate }) {
  const { orders, customers, mechanics, inventory, payments, cashflow } =
    useAppData()
  const { user } = useAuth()

  const thisMonth = currentMonthKey()

  const activeOrders = orders.filter(
    (order) => order.status === 'antri' || order.status === 'dikerjakan',
  )
  const queuedCount = orders.filter((order) => order.status === 'antri').length
  const workingCount = orders.filter(
    (order) => order.status === 'dikerjakan',
  ).length

  const lowStock = inventory
    .filter((item) => Number(item.stock) <= Number(item.minStock))
    .sort(
      (a, b) =>
        Number(a.stock) / Math.max(1, Number(a.minStock)) -
        Number(b.stock) / Math.max(1, Number(b.minStock)),
    )

  const week = buildWeek(orders)
  const weekTotal = week.reduce((sum, day) => sum + day.total, 0)
  const weekCount = week.reduce((sum, day) => sum + day.count, 0)
  const previousWeek = buildWeek(orders, 7)
  const previousWeekTotal = previousWeek.reduce(
    (sum, day) => sum + day.total,
    0,
  )

  const revenueTrend =
    previousWeekTotal > 0
      ? {
          value: `${Math.abs(
            Math.round(
              ((weekTotal - previousWeekTotal) / previousWeekTotal) * 100,
            ),
          )}%`,
          direction: weekTotal >= previousWeekTotal ? 'up' : 'down',
          label: 'Dibanding 7 hari sebelumnya',
        }
      : null

  const pipeline = PIPELINE.map(({ status, color }) => {
    const items = orders.filter((order) => order.status === status)

    return {
      status,
      color,
      label: ORDER_STATUS[status].label,
      count: items.length,
      value: items.reduce((sum, order) => sum + Number(order.estimate), 0),
    }
  })
  const pipelineTotal = pipeline.reduce((sum, item) => sum + item.count, 0)
  const activeValue = activeOrders.reduce(
    (sum, order) => sum + Number(order.estimate),
    0,
  )

  const recentOrders = [...orders]
    .sort((a, b) => {
      if (a.createdAt === b.createdAt) return b.id.localeCompare(a.id)
      return b.createdAt.localeCompare(a.createdAt)
    })
    .slice(0, 5)

  const monthCashflow = cashflow.filter(
    (entry) => monthKey(entry.date) === thisMonth,
  )
  const income = monthCashflow
    .filter((entry) => entry.type === 'masuk')
    .reduce((sum, entry) => sum + Number(entry.amount), 0)
  const expense = monthCashflow
    .filter((entry) => entry.type === 'keluar')
    .reduce((sum, entry) => sum + Number(entry.amount), 0)
  const cashflowScale = Math.max(income, expense, 1)

  const pendingPayments = payments.filter(
    (payment) => payment.status === 'pending',
  )
  const unbilledOrders = orders.filter(
    (order) =>
      order.status === 'selesai' &&
      !payments.some((payment) => payment.orderId === order.id),
  )
  const receivableTotal =
    pendingPayments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0,
    ) +
    unbilledOrders.reduce((sum, order) => sum + Number(order.estimate), 0)
  const receivableCount = pendingPayments.length + unbilledOrders.length

  const activeMechanics = mechanics.filter(
    (mechanic) => mechanic.status === 'aktif',
  )
  const maxJobs = Math.max(
    ...activeMechanics.map(
      (mechanic) =>
        activeOrders.filter((order) => order.mechanicId === mechanic.id).length,
    ),
    3,
  )

  function customerName(customerId) {
    return (
      customers.find((customer) => customer.id === customerId)?.name ?? '-'
    )
  }

  const firstName = user?.name?.split(' ')[0] ?? 'Bos'
  const [todayLabel] = useState(() => formatDate(new Date(), 'long'))

  return (
    <div className="page">
      <header className="dash-head">
        <div className="dash-head-copy">
          <span className="dash-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            Operasional bengkel · {todayLabel}
          </span>
          <h1>Selamat datang, {firstName}</h1>
          <p>
            <strong>{queuedCount} order antre</strong>,{' '}
            <strong>{workingCount} sedang dikerjakan</strong> — {activeOrders.length}{' '}
            kendaraan masih di bengkel.
          </p>
        </div>

        <div className="dash-head-actions">
          <Button
            variant="ghost"
            className="btn-sm"
            onClick={() => onNavigate('cashflow')}
          >
            <WalletIcon size={16} /> Lihat arus kas
          </Button>
          <Button className="btn-sm" onClick={() => onNavigate('orders')}>
            <PlusIcon size={16} /> Order baru
          </Button>
        </div>
      </header>

      <div className="dashboard-grid">
        <section className="panel dash-revenue grid-span-8">
          <div className="panel-head">
            <div>
              <span
                className="panel-kicker"
                title="Nilai order yang sudah selesai atau dibayar"
              >
                Pendapatan servis · 7 hari
              </span>
              <strong className="dash-revenue-value">
                {formatCurrency(weekTotal)}
              </strong>
              <div className="dash-revenue-meta">
                {revenueTrend && (
                  <span
                    className={`dash-trend is-${revenueTrend.direction}`}
                    title={revenueTrend.label}
                  >
                    {revenueTrend.direction === 'down' ? (
                      <TrendingDownIcon size={12} />
                    ) : (
                      <TrendingUpIcon size={12} />
                    )}
                    {revenueTrend.value}
                  </span>
                )}
                <span>{weekCount} order selesai</span>
                <span>Rata-rata {formatCurrency(weekTotal / 7)}/hari</span>
              </div>
            </div>

            <span className="panel-index" aria-hidden="true">
              01
            </span>
          </div>

          <RevenueSpark week={week} />

          <div className="dash-metric-rail">
            <div className="dash-metric">
              <span className="dash-metric-label">Order aktif</span>
              <strong className="dash-metric-value">
                {activeOrders.length}
              </strong>
            </div>
            <div className="dash-metric">
              <span className="dash-metric-label">Pelanggan</span>
              <strong className="dash-metric-value">{customers.length}</strong>
            </div>
            <div className="dash-metric">
              <span className="dash-metric-label">Stok menipis</span>
              <strong
                className={`dash-metric-value ${
                  lowStock.length > 0 ? 'is-warning' : ''
                }`}
              >
                {lowStock.length}
              </strong>
            </div>
            <div className="dash-metric">
              <span
                className="dash-metric-label"
                title="Pembayaran pending dan order selesai yang belum ditagih"
              >
                Piutang servis
              </span>
              <strong
                className="dash-metric-value is-money"
                title={`${receivableCount} tagihan terbuka`}
              >
                {formatCurrency(receivableTotal)}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel grid-span-4">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Alur servis</span>
              <h2 className="panel-title">Status order</h2>
            </div>
            <span className="panel-index" aria-hidden="true">
              02
            </span>
          </div>

          <div className="pipeline-bar" aria-hidden="true">
            {pipelineTotal === 0 ? (
              <span className="pipeline-seg is-empty" />
            ) : (
              pipeline
                .filter((item) => item.count > 0)
                .map((item) => (
                  <span
                    key={item.status}
                    className="pipeline-seg"
                    style={{
                      flexGrow: item.count,
                      background: item.color,
                    }}
                  />
                ))
            )}
          </div>

          <ul className="pipeline-list">
            {pipeline.map((item) => (
              <li key={item.status}>
                <button
                  type="button"
                  className="pipeline-item"
                  onClick={() => onNavigate('orders')}
                >
                  <span
                    className="pipeline-dot"
                    style={{ background: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  <span className="pipeline-meta">
                    <strong>{item.count}</strong>
                    <span>{formatCurrency(item.value)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="pipeline-foot">
            <span>{activeOrders.length} pekerjaan berjalan</span>
            <strong>{formatCurrency(activeValue)}</strong>
          </div>
        </section>

        <section className="panel dash-orders grid-span-8">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Antrean terbaru</span>
              <h2 className="panel-title">Order terakhir masuk</h2>
            </div>
            <div className="panel-head-tools">
              <span className="panel-index panel-index-sm" aria-hidden="true">
                03
              </span>
              <button
                type="button"
                className="link-button"
                onClick={() => onNavigate('orders')}
              >
                Lihat semua <ArrowRightIcon size={14} />
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Pelanggan</th>
                  <th>Status</th>
                  <th className="text-right">Estimasi</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => {
                  const status = ORDER_STATUS[order.status]

                  return (
                    <tr key={order.id}>
                      <td>
                        <span className="cell-title job-id">{order.id}</span>
                        <span className="cell-sub">
                          <span className="plate-tag">
                            {order.vehicle.plate}
                          </span>{' '}
                          <span className="dash-order-model">
                            {order.vehicle.model}
                          </span>
                        </span>
                      </td>
                      <td>{customerName(order.customerId)}</td>
                      <td>
                        <Badge tone={status.tone} dot>
                          {status.label}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <strong>{formatCurrency(order.estimate)}</strong>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel grid-span-4">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Inventori</span>
              <h2 className="panel-title">Stok menipis</h2>
            </div>
            <span className="panel-index" aria-hidden="true">
              04
            </span>
          </div>

          {lowStock.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <BoxIcon size={20} />
              </span>
              <strong>Semua stok aman</strong>
              <p>Tidak ada sparepart yang perlu diisi ulang hari ini.</p>
            </div>
          ) : (
            <ul className="stock-list">
              {lowStock.slice(0, 4).map((item) => {
                const ratio = Math.min(
                  100,
                  Math.round(
                    (Number(item.stock) /
                      Math.max(1, Number(item.minStock))) *
                      100,
                  ),
                )

                return (
                  <li key={item.id}>
                    <div className="stock-list-head">
                      <span>
                        <strong>{item.name}</strong>
                        <span>{item.sku}</span>
                      </span>
                      <Badge tone={ratio <= 50 ? 'danger' : 'warning'}>
                        {item.stock} {item.unit}
                      </Badge>
                    </div>
                    <div className="stock-track">
                      <span
                        className={`stock-fill ${
                          ratio <= 50 ? 'is-empty-stock' : 'is-low'
                        }`}
                        style={{ width: `${Math.max(6, ratio)}%` }}
                      />
                    </div>
                    <span className="stock-meta">
                      Minimum {item.minStock} {item.unit}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}

          <button
            type="button"
            className="link-button stock-link"
            onClick={() => onNavigate('inventory')}
          >
            Kelola sparepart <ArrowRightIcon size={14} />
          </button>
        </section>

        <section className="panel grid-span-6">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Tim hari ini</span>
              <h2 className="panel-title">Mekanik bertugas</h2>
            </div>
            <div className="panel-head-tools">
              <span className="panel-index panel-index-sm" aria-hidden="true">
                05
              </span>
              <button
                type="button"
                className="link-button"
                onClick={() => onNavigate('mechanics')}
              >
                Lihat tim <ArrowRightIcon size={14} />
              </button>
            </div>
          </div>

          <ul className="dash-team-list">
            {activeMechanics.map((mechanic) => {
              const jobs = activeOrders.filter(
                (order) => order.mechanicId === mechanic.id,
              ).length

              return (
                <li key={mechanic.id}>
                  <span className="dash-team-avatar">
                    <Avatar name={mechanic.name} size="sm" />
                    <span
                      className={`dash-team-dot ${jobs > 0 ? 'is-busy' : ''}`}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="dash-team-copy">
                    <strong>{mechanic.name}</strong>
                    <span>{mechanic.specialty}</span>
                  </span>
                  <span
                    className="dash-team-load"
                    title={`${jobs} order aktif`}
                    aria-hidden="true"
                  >
                    <span className="dash-team-track">
                      <span
                        className="dash-team-fill"
                        style={{ width: `${(jobs / maxJobs) * 100}%` }}
                      />
                    </span>
                  </span>
                  <span
                    className={`dash-team-count ${jobs === 0 ? 'is-idle' : ''}`}
                  >
                    {jobs}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="panel grid-span-6">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Kas bengkel</span>
              <h2 className="panel-title">Arus kas bulan ini</h2>
            </div>
            <div className="panel-head-tools">
              <span className="panel-index panel-index-sm" aria-hidden="true">
                06
              </span>
              <button
                type="button"
                className="link-button"
                onClick={() => onNavigate('cashflow')}
              >
                Detail <ArrowRightIcon size={14} />
              </button>
            </div>
          </div>

          <div className="cashflow-summary">
            <div className="cashflow-row">
              <span className="cashflow-label">
                <span className="cashflow-icon is-income">
                  <TrendingUpIcon size={15} />
                </span>
                Pemasukan
              </span>
              <strong className="text-success">{formatCurrency(income)}</strong>
            </div>
            <div className="cashflow-track">
              <span
                className="cashflow-fill is-income"
                style={{ width: `${(income / cashflowScale) * 100}%` }}
              />
            </div>

            <div className="cashflow-row">
              <span className="cashflow-label">
                <span className="cashflow-icon is-expense">
                  <TrendingDownIcon size={15} />
                </span>
                Pengeluaran
              </span>
              <strong className="text-danger">{formatCurrency(expense)}</strong>
            </div>
            <div className="cashflow-track">
              <span
                className="cashflow-fill is-expense"
                style={{ width: `${(expense / cashflowScale) * 100}%` }}
              />
            </div>

            <div className="cashflow-balance">
              <span>Saldo bulan ini</span>
              <strong>{formatCurrency(income - expense)}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
