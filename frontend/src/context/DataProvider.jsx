import { useCallback, useEffect, useMemo, useState } from 'react'
import { DataContext } from './DataContext'
import { createSeedData } from '../data/seed'
import { formatDateInput } from '../utils/format'

const STORAGE_KEY = 'bengkelyu.demo.data.v1'

const DATA_KEYS = [
  'customers',
  'mechanics',
  'orders',
  'payments',
  'inventory',
  'cashflow',
]

function normalizeData(data) {
  const orders = data.orders.map((order) => {
    const completed = order.status === 'selesai' || order.status === 'dibayar'

    return {
      ...order,
      completedAt:
        order.completedAt ??
        (completed ? order.createdAt ?? formatDateInput() : null),
    }
  })

  const payments = data.payments.map((payment) => ({
    ...payment,
    amount: Number(payment.amount) || 0,
  }))

  const cashflow = data.cashflow.map((entry) => {
    if (entry.paymentId || entry.type !== 'masuk') return entry

    const linkedPayment = payments.find(
      (payment) =>
        payment.status === 'lunas' &&
        Number(payment.amount) === Number(entry.amount) &&
        payment.paidAt === entry.date &&
        String(entry.description).includes(payment.orderId),
    )

    return linkedPayment
      ? {
          ...entry,
          paymentId: linkedPayment.id,
          orderId: linkedPayment.orderId,
        }
      : entry
  })

  return { ...data, orders, payments, cashflow }
}

function loadData() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeedData()

    const parsed = JSON.parse(raw)
    const valid = DATA_KEYS.every((key) => Array.isArray(parsed?.[key]))

    return valid ? normalizeData(parsed) : createSeedData()
  } catch {
    return createSeedData()
  }
}

function nextId(items, prefix, digits = 3) {
  const max = items.reduce((highest, item) => {
    if (!String(item.id).startsWith(prefix)) return highest

    const value = Number(String(item.id).slice(prefix.length))
    return Number.isFinite(value) ? Math.max(highest, value) : highest
  }, 0)

  return `${prefix}${String(max + 1).padStart(digits, '0')}`
}

function nextOrderId(orders) {
  return nextId(orders, `WO-${new Date().getFullYear()}-`, 4)
}

function nextPaymentId(payments) {
  return nextId(payments, `PAY-${new Date().getFullYear()}-`, 4)
}

function paymentForOrder(payments, orderId) {
  return payments.find((payment) => payment.orderId === orderId) ?? null
}

function appendPaymentIncome(state, payment) {
  if (payment.status !== 'lunas') return state

  const alreadyRecorded = state.cashflow.some(
    (entry) => entry.paymentId === payment.id,
  )
  if (alreadyRecorded) return state

  const entry = {
    id: nextId(state.cashflow, 'CSH-'),
    date: payment.paidAt || formatDateInput(),
    type: 'masuk',
    category: 'Pembayaran servis',
    description: `Pembayaran ${payment.orderId} via ${payment.method}`,
    amount: Number(payment.amount),
    paymentId: payment.id,
    orderId: payment.orderId,
  }

  return { ...state, cashflow: [entry, ...state.cashflow] }
}

function withSettledOrder(state, order) {
  const today = formatDateInput()
  const existing = paymentForOrder(state.payments, order.id)

  if (existing?.status === 'lunas') {
    return appendPaymentIncome(state, existing)
  }

  if (existing) {
    const settled = {
      ...existing,
      amount: Number(existing.amount) || Number(order.estimate),
      status: 'lunas',
      paidAt: today,
    }
    const next = {
      ...state,
      payments: state.payments.map((payment) =>
        payment.id === existing.id ? settled : payment,
      ),
    }

    return appendPaymentIncome(next, settled)
  }

  const payment = {
    id: nextPaymentId(state.payments),
    orderId: order.id,
    customerId: order.customerId,
    amount: Number(order.estimate) || 0,
    method: 'Tunai',
    status: 'lunas',
    paidAt: today,
  }
  const next = { ...state, payments: [payment, ...state.payments] }

  return appendPaymentIncome(next, payment)
}

export default function DataProvider({ children }) {
  const [data, setData] = useState(loadData)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Penyimpanan browser bisa diblokir; data demo tetap jalan di memori.
    }
  }, [data])

  const addOrder = useCallback((payload) => {
    setData((previous) => {
      const order = {
        ...payload,
        id: nextOrderId(previous.orders),
        status: payload.status ?? 'antri',
        createdAt: payload.createdAt ?? formatDateInput(),
      }

      return { ...previous, orders: [order, ...previous.orders] }
    })
  }, [])

  const updateOrderStatus = useCallback((orderId, status) => {
    setData((previous) => {
      const order = previous.orders.find((item) => item.id === orderId)
      if (!order) return previous

      const today = formatDateInput()
      const completed = status === 'selesai' || status === 'dibayar'
      const updatedOrder = {
        ...order,
        status,
        completedAt: completed ? order.completedAt ?? today : null,
      }

      let next = {
        ...previous,
        orders: previous.orders.map((item) =>
          item.id === orderId ? updatedOrder : item,
        ),
      }

      // Membatalkan status "dibayar" juga membatalkan pembayaran dan kas
      // yang otomatis dibuat dari order tersebut agar semua menu tetap sinkron.
      if (order.status === 'dibayar' && status !== 'dibayar') {
        const linkedPaymentIds = new Set(
          next.payments
            .filter((payment) => payment.orderId === orderId)
            .map((payment) => payment.id),
        )

        next = {
          ...next,
          payments: next.payments.filter(
            (payment) => payment.orderId !== orderId,
          ),
          cashflow: next.cashflow.filter(
            (entry) =>
              !linkedPaymentIds.has(entry.paymentId) &&
              !(
                entry.orderId === orderId &&
                entry.category === 'Pembayaran servis'
              ),
          ),
        }
      }

      if (!completed) {
        next = {
          ...next,
          payments: next.payments.filter(
            (payment) =>
              !(payment.orderId === orderId && payment.status === 'pending'),
          ),
        }
      }

      return status === 'dibayar'
        ? withSettledOrder(next, updatedOrder)
        : next
    })
  }, [])

  const addCustomer = useCallback(
    (payload) => {
      const customer = {
        ...payload,
        id: nextId(data.customers, 'CUS-'),
        joinedAt: formatDateInput(),
      }

      setData((previous) => ({
        ...previous,
        customers: [customer, ...previous.customers],
      }))

      return customer
    },
    [data.customers],
  )

  const addMechanic = useCallback((payload) => {
    setData((previous) => {
      const mechanic = {
        ...payload,
        id: nextId(previous.mechanics, 'MEC-'),
        rating: 0,
        joinedAt: formatDateInput(),
      }

      return { ...previous, mechanics: [mechanic, ...previous.mechanics] }
    })
  }, [])

  const toggleMechanicStatus = useCallback((mechanicId) => {
    setData((previous) => ({
      ...previous,
      mechanics: previous.mechanics.map((mechanic) =>
        mechanic.id === mechanicId
          ? {
              ...mechanic,
              status: mechanic.status === 'aktif' ? 'libur' : 'aktif',
            }
          : mechanic,
      ),
    }))
  }, [])

  const addInventoryItem = useCallback((payload) => {
    setData((previous) => {
      const item = {
        ...payload,
        id: nextId(previous.inventory, 'PRT-'),
      }

      return { ...previous, inventory: [item, ...previous.inventory] }
    })
  }, [])

  const adjustStock = useCallback((itemId, delta) => {
    setData((previous) => ({
      ...previous,
      inventory: previous.inventory.map((item) =>
        item.id === itemId
          ? { ...item, stock: Math.max(0, Number(item.stock) + delta) }
          : item,
      ),
    }))
  }, [])

  const addPayment = useCallback((payload) => {
    setData((previous) => {
      const order = previous.orders.find(
        (item) => item.id === payload.orderId,
      )
      const payment = {
        ...payload,
        amount: Number(payload.amount),
        id: nextPaymentId(previous.payments),
      }

      let next = {
        ...previous,
        payments: [payment, ...previous.payments],
      }

      if (payment.status === 'lunas' && order) {
        next = {
          ...next,
          orders: next.orders.map((item) =>
            item.id === order.id
              ? {
                  ...item,
                  status: 'dibayar',
                  completedAt: item.completedAt ?? formatDateInput(),
                }
              : item,
          ),
        }
      }

      return appendPaymentIncome(next, payment)
    })
  }, [])

  const settlePayment = useCallback((paymentId) => {
    setData((previous) => {
      const payment = previous.payments.find((item) => item.id === paymentId)
      if (!payment) return previous

      const today = formatDateInput()
      const settled = { ...payment, status: 'lunas', paidAt: today }
      const next = {
        ...previous,
        payments: previous.payments.map((item) =>
          item.id === paymentId ? settled : item,
        ),
        orders: previous.orders.map((order) =>
          order.id === payment.orderId
            ? {
                ...order,
                status: 'dibayar',
                completedAt: order.completedAt ?? today,
              }
            : order,
        ),
      }

      return appendPaymentIncome(next, settled)
    })
  }, [])

  const addCashflowEntry = useCallback((payload) => {
    setData((previous) => {
      const entry = {
        ...payload,
        id: nextId(previous.cashflow, 'CSH-'),
      }

      return { ...previous, cashflow: [entry, ...previous.cashflow] }
    })
  }, [])

  const resetData = useCallback(() => {
    setData(createSeedData())
  }, [])

  const value = useMemo(
    () => ({
      ...data,
      addOrder,
      updateOrderStatus,
      addCustomer,
      addMechanic,
      toggleMechanicStatus,
      addInventoryItem,
      adjustStock,
      addPayment,
      settlePayment,
      addCashflowEntry,
      resetData,
    }),
    [
      data,
      addOrder,
      updateOrderStatus,
      addCustomer,
      addMechanic,
      toggleMechanicStatus,
      addInventoryItem,
      adjustStock,
      addPayment,
      settlePayment,
      addCashflowEntry,
      resetData,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
