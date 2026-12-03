import { useCallback, useEffect, useRef, useState } from 'react'
import {
  addItems,
  bootstrap,
  callWaiter,
  cancelOrder,
  clearResumeContext,
  createPaymentRequest,
  getCurrentOrder,
  getMenu,
  getResumeContext,
  getStoredContext,
  requestBill,
  storeContext,
  type CallReason,
  type CustomerOrder,
  type MenuItem,
  type OrderingContext,
  type PaymentRequestResult,
} from '../lib/api'
import { parseFrappeError } from '@ury/core'
import { tr } from '../i18n'

// Same keys api.ts uses internally for sessionStorage persistence. api.ts
// doesn't expose a clear function (only get/store), so resetSession clears
// them directly here rather than changing api.ts's exported surface.
const SESSION_KEY = 'ury_order_session'
const CONTEXT_KEY = 'ury_order_context'

type Cart = Record<string, { item: MenuItem; qty: number }>

// Patch 80: the table session this phone opened with this QR code, while the server accepts it and its
// order is not paid or cancelled; else null (and forgotten), and a new session is opened as before.
async function resumeSession(token: string): Promise<OrderingContext | null> {
  const saved = getResumeContext(token)
  if (!saved || saved.source !== 'QR Table') return null
  try {
    const current = await getCurrentOrder(saved.session)
    if (!current.session_closed) {
      storeContext(saved)
      return saved
    }
  } catch (err) {
    // Expired or unknown session (403 / 404): forget it. A network or server error keeps it for the
    // next reload, else flaky Wi-Fi would lose the order again; the page shows its usual error.
    const e = (err ?? {}) as { httpStatus?: number; exc_type?: string }
    const gone =
      e.httpStatus === 403 || e.httpStatus === 404 || /PermissionError|DoesNotExistError/.test(String(e.exc_type ?? ''))
    if (!gone) throw err
  }
  clearResumeContext(token)
  return null
}

function useQueryToken(): string | null {
  const params = new URLSearchParams(window.location.search)
  return params.get('t')
}

/**
 * Owns all the stateful ordering logic shared across layouts: token
 * bootstrap, menu/order loading, cart management, order submission, and
 * bill requests. Layout components consume this hook and are responsible
 * only for rendering.
 *
 * Pass `initialContext` when the caller has already resolved a context
 * through some other bootstrap path (e.g. device-credential bootstrap for
 * a kiosk/tablet, done once in App.tsx before a layout is chosen) — this
 * skips the QR-token/session-resume bootstrap entirely and loads menu/order
 * directly against the given context, so a device only ever bootstraps once.
 */
export function useOrderingSession(initialContext?: OrderingContext) {
  const token = useQueryToken()
  const [context, setContext] = useState<OrderingContext | null>(null)
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [order, setOrder] = useState<CustomerOrder | null>(null)
  const [cart, setCart] = useState<Cart>({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [billRequested, setBillRequested] = useState(false)
  // Patch 87 (ticket 139): customer cancel and "call a waiter".
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [orderCancelled, setOrderCancelled] = useState(false)
  const [waiterCalled, setWaiterCalled] = useState(false)
  const waiterTimer = useRef<number | null>(null)
  const [paymentRequest, setPaymentRequest] = useState<PaymentRequestResult | null>(null)
  const [payingOnline, setPayingOnline] = useState(false)

  const loadOrder = useCallback(async (session: string) => {
    const current = await getCurrentOrder(session)
    setOrder(current)
    return current
  }, [])

  const init = useCallback(async () => {
    setLoading(true)
    try {
      let ctx: OrderingContext
      if (initialContext) {
        ctx = initialContext
      } else if (token) {
        ctx = (await resumeSession(token)) ?? (await bootstrap(token))
      } else {
        const storedContext = getStoredContext()
        if (storedContext) {
          // No fresh token in the URL (e.g. a bookmarked/refreshed page)
          // — reuse the full context saved at bootstrap time, not just
          // the session token, so capabilities/table/layout survive a
          // refresh too. The backend still rejects the session once it
          // actually expires.
          ctx = storedContext
        } else {
          setError(tr('missing_code'))
          setLoading(false)
          return
        }
      }
      setContext(ctx)
      const menuResponse = await getMenu(ctx.session)
      setMenu(menuResponse.items.filter((item) => !item.disabled))
      await loadOrder(ctx.session)
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('menu_failed'))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContext, token])

  useEffect(() => {
    init()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ticket 40: while an order waits for the counter, check every few seconds for its answer,
  // only while the page is on screen, and for 20 minutes at most (each check keeps the session
  // alive). Reopening the page loads the order again.
  const waiting = !!order?.requests?.some((r) => r.status === 'Pending')
  const session = context?.session
  useEffect(() => {
    if (!waiting || !session) return
    const stopAt = Date.now() + 20 * 60 * 1000
    const timer = window.setInterval(() => {
      if (Date.now() > stopAt) {
        window.clearInterval(timer)
        return
      }
      if (document.hidden) return
      loadOrder(session).catch(() => undefined)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [waiting, session, loadOrder])

  // A busy table (another order on it, adding off): said when the menu opens, not at sending. Checked
  // again every 15 seconds while the page is on screen, so the notice goes once the table is free; for
  // 20 minutes at most, like the wait above (each check keeps the session alive).
  const tableBusy = !!order?.table_busy
  useEffect(() => {
    if (!tableBusy || !session) return
    const stopAt = Date.now() + 20 * 60 * 1000
    const timer = window.setInterval(() => {
      if (Date.now() > stopAt) {
        window.clearInterval(timer)
        return
      }
      if (document.hidden) return
      loadOrder(session).catch(() => undefined)
    }, 15000)
    return () => window.clearInterval(timer)
  }, [tableBusy, session, loadOrder])

  /**
   * Manual "start a fresh order" action — the MVP alternative to an
   * auto-idle-reset timer (not wired up yet). Always clears the cart and
   * any in-memory order/payment/bill state, and always clears both
   * sessionStorage keys so a stale session/context can never leak into the
   * next customer.
   *
   * For device-bootstrapped sessions (kiosk/tablet — `initialContext` was
   * passed to the hook) there's a durable device credential behind the
   * context, so we can immediately re-bootstrap a fresh session via `init`
   * without sending the customer back through a QR scan.
   *
   * For QR/link-based sessions the token is still in the URL, so `init`
   * opens a new session from it; Patch 80 first forgets the session kept
   * for that code, so "start over" really starts a new order.
   */
  const resetSession = useCallback(() => {
    if (token) clearResumeContext(token)
    sessionStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(CONTEXT_KEY)
    setCart({})
    setOrder(null)
    setBillRequested(false)
    setOrderCancelled(false)
    setWaiterCalled(false)
    if (waiterTimer.current) window.clearTimeout(waiterTimer.current)
    setPaymentRequest(null)
    setPayingOnline(false)
    setSubmitting(false)
    setError(null)
    setContext(null)
    setMenu([])
    init()
  }, [init, token])

  function addToCart(item: MenuItem) {
    setCart((prev) => {
      const existing = prev[item.item]
      return { ...prev, [item.item]: { item, qty: (existing?.qty ?? 0) + 1 } }
    })
  }

  function decrementCart(itemCode: string) {
    setCart((prev) => {
      const existing = prev[itemCode]
      if (!existing) return prev
      if (existing.qty <= 1) {
        const rest = { ...prev }
        delete rest[itemCode]
        return rest
      }
      return { ...prev, [itemCode]: { ...existing, qty: existing.qty - 1 } }
    })
  }

  const cartItems = Object.values(cart)
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0)
  const cartTotal = cartItems.reduce((sum, entry) => sum + entry.qty * entry.item.rate, 0)

  async function submitCart() {
    if (!context || cartItems.length === 0) return
    setSubmitting(true)
    setError(null)
    try {
      // Still busy? Keep the cart and the notice instead of sending an order the server refuses.
      if (tableBusy && (await loadOrder(context.session)).table_busy) return
      const payload = cartItems.map((entry) => ({ item: entry.item.item, qty: entry.qty }))
      const updated = await addItems(context.session, payload)
      setOrder(updated)
      setCart({})
    } catch (err) {
      // Frappe's error object is not an Error: read the server's own message.
      setError(parseFrappeError(err, tr('order_failed')))
      // The table may have been taken meanwhile: the busy notice replaces the message then.
      loadOrder(context.session).catch(() => undefined)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRequestBill() {
    if (!context) return
    try {
      await requestBill(context.session)
      setBillRequested(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('bill_failed'))
    }
  }

  async function handleCancel(request?: string) {
    if (!context) return
    setCancelling(request || 'order')
    setError(null)
    try {
      await cancelOrder(context.session, request)
      if (!request) setOrderCancelled(true)
      await loadOrder(context.session).catch(() => undefined)
    } catch (err) {
      setError(parseFrappeError(err, tr('cancel_failed')))
      loadOrder(context.session).catch(() => undefined)
    } finally {
      setCancelling(null)
    }
  }

  async function handleCallWaiter(reason: CallReason) {
    if (!context) return
    setError(null)
    // Shown at once (no second tap while the call travels); taken back if it fails.
    setWaiterCalled(true)
    try {
      await callWaiter(context.session, reason)
      // The server takes one call per table session every 2 minutes; the button comes back after that.
      if (waiterTimer.current) window.clearTimeout(waiterTimer.current)
      waiterTimer.current = window.setTimeout(() => setWaiterCalled(false), 2 * 60 * 1000)
    } catch (err) {
      setWaiterCalled(false)
      setError(parseFrappeError(err, tr('call_failed')))
    }
  }

  async function payOnline() {
    if (!context) return
    setPayingOnline(true)
    setError(null)
    try {
      const result = await createPaymentRequest(context.session)
      setPaymentRequest(result)
      if (result.payment_url) {
        window.location.href = result.payment_url
      }
    } catch (err) {
      // Includes the graceful "online payment isn't set up yet" case from
      // the backend — surfaced as a normal error message, not a crash.
      setError(err instanceof Error ? err.message : tr('payment_failed'))
    } finally {
      setPayingOnline(false)
    }
  }

  return {
    context,
    menu,
    order,
    cart,
    loading,
    submitting,
    // Every layout shows `error` above the menu: a real error first, else the busy notice.
    error: error ?? (tableBusy ? tr('table_busy') : null),
    billRequested,
    paymentRequest,
    payingOnline,
    addToCart,
    decrementCart,
    submitCart,
    handleRequestBill,
    cancelling,
    orderCancelled,
    waiterCalled,
    handleCancel,
    handleCallWaiter,
    payOnline,
    resetSession,
    cartItems,
    cartCount,
    cartTotal,
  }
}
