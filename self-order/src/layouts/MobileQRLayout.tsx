import { useState } from 'react'
import { formatCurrency } from '@ury/core'
import { useOrderingSession } from '../hooks/useOrderingSession'
import type { CallReason, OrderingContext } from '../lib/api'
import { LanguageSwitch, useI18n } from '../i18n'

interface LayoutProps {
  initialContext?: OrderingContext
}

function MobileQRLayout({ initialContext }: LayoutProps) {
  const {
    context,
    menu,
    order,
    cart,
    loading,
    submitting,
    error,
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
  } = useOrderingSession(initialContext)
  const { t, items } = useI18n()
  // Patch 87 (ticket 139): a cancel needs a second tap ("order" = the pickup order, else a request name);
  // "call a waiter" asks why first.
  const [confirming, setConfirming] = useState<string | null>(null)
  const [choosingReason, setChoosingReason] = useState(false)

  function tapCancel(target: string) {
    if (confirming !== target) {
      setConfirming(target)
      // The second tap counts for 4 seconds only, so a stray tap later never cancels.
      window.setTimeout(() => setConfirming((current) => (current === target ? null : current)), 4000)
      return
    }
    setConfirming(null)
    void handleCancel(target === 'order' ? undefined : target)
  }

  function chooseReason(reason: CallReason) {
    setChoosingReason(false)
    void handleCallWaiter(reason)
  }

  function handleStartOver() {
    if (window.confirm(t('start_over_confirm'))) {
      resetSession()
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        {t('loading_menu')}
      </div>
    )
  }

  if (error && !context) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center text-destructive">
        {error}
      </div>
    )
  }

  // `source` (not the absence of a table) is the authoritative signal for
  // pickup mode — set server-side by _verify_qr_token/_resolve_device, never
  // guessed from context.table being falsy.
  const isPickup = context?.source === 'QR Pickup'

  return (
    <div className="min-h-screen pb-28">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/95 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-semibold">
          {isPickup ? t('order_for_pickup') : context?.table ? t('table', { table: context.table }) : t('order')}
        </h1>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <button
            onClick={handleStartOver}
            className="rounded-md border px-2 py-1 text-xs font-medium text-muted-foreground"
          >
            {t('start_over')}
          </button>
        </div>
      </header>

      {error && (
        <div className="mx-4 mt-3 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      {order?.requests && order.requests.length > 0 && (
        <section className="mx-4 mt-4 space-y-2">
          {/* Ticket 40: table orders wait for the counter; the three latest answers are shown. */}
          {order.requests.slice(0, 3).map((req) => (
            <div
              key={req.name}
              className={`rounded-lg border p-3 text-sm ${
                req.status === 'Refused' ? 'border-destructive text-destructive' : req.status === 'Pending' ? 'bg-muted' : ''
              }`}
            >
              <p className="font-medium">
                {req.status === 'Pending'
                  ? t('request_pending')
                  : req.status === 'Accepted'
                    ? t('request_accepted')
                    : req.status === 'Cancelled'
                      ? t('request_cancelled')
                      : t('request_refused', { reason: req.reason })}
              </p>
              <p className="text-muted-foreground">
                {req.items.map((line) => `${Number(line.qty)} × ${line.item_name}`).join(', ')}
              </p>
              {req.status === 'Pending' && (
                <button
                  className="mt-2 rounded-md border border-destructive px-3 py-1 text-xs font-medium text-destructive disabled:opacity-50"
                  disabled={!!cancelling}
                  onClick={() => tapCancel(req.name)}
                >
                  {cancelling === req.name ? t('cancelling') : confirming === req.name ? t('cancel_confirm') : t('cancel_request')}
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {orderCancelled && (
        <section className="mx-4 mt-4 rounded-lg border p-3 text-center text-sm">
          <p className="font-medium">{t('order_cancelled')}</p>
          <button onClick={resetSession} className="mt-3 w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground">
            {t('start_over')}
          </button>
        </section>
      )}

      {!orderCancelled && order && order.items.length > 0 && (
        <section className="mx-4 mt-4 rounded-lg border p-3">
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">{t('order_so_far')}</h2>
          {isPickup && order.pickup_code && (
            <p className="mb-2 rounded-md bg-muted p-2 text-center text-sm font-semibold">
              {t('pickup_code', { code: order.pickup_code })}
            </p>
          )}
          {isPickup && order.kitchen_on_payment && (
            <p className="mb-2 text-center text-sm font-medium">{t('pay_first')}</p>
          )}
          <ul className="space-y-1 text-sm">
            {order.items.map((row, idx) => (
              <li key={`${row.item_code}-${idx}`} className="flex justify-between">
                <span>{row.item_name} × {row.qty}</span>
                <span className="tabular-nums">{formatCurrency(row.amount)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between border-t pt-2 text-sm font-semibold">
            <span>{t('total')}</span>
            <span className="tabular-nums">{formatCurrency(order.grand_total)}</span>
          </div>
          {context?.capabilities.customer_payment_enabled && !order.billed && (
            <button
              className="mt-3 w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              disabled={payingOnline}
              onClick={payOnline}
            >
              {payingOnline ? t('starting_payment') : t('pay_online')}
            </button>
          )}
          {paymentRequest && !paymentRequest.payment_url && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t('payment_request_created', { amount: `${paymentRequest.amount} ${paymentRequest.currency}` })}
            </p>
          )}
          {!isPickup && context?.capabilities.request_bill_enabled && !order.billed && (
            <button
              className="mt-3 w-full rounded-md border border-primary py-2 text-sm font-medium text-primary disabled:opacity-50"
              disabled={billRequested}
              onClick={handleRequestBill}
            >
              {billRequested ? t('bill_requested') : t('request_bill')}
            </button>
          )}
          {/* Patch 87: a pickup order nobody has started (kitchen ticket held until payment); the server checks again. */}
          {isPickup && order.kitchen_on_payment && (
            <button
              className="mt-3 w-full rounded-md border border-destructive py-2 text-sm font-medium text-destructive disabled:opacity-50"
              disabled={!!cancelling}
              onClick={() => tapCancel('order')}
            >
              {cancelling === 'order' ? t('cancelling') : confirming === 'order' ? t('cancel_confirm') : t('cancel_order')}
            </button>
          )}
        </section>
      )}

      {/* Patch 87: "call a waiter", from a table only. */}
      {!isPickup && context?.table && (
        <section className="mx-4 mt-4">
          {waiterCalled ? (
            <p className="rounded-md bg-primary/10 p-3 text-center text-sm font-medium text-primary">{t('waiter_called')}</p>
          ) : choosingReason ? (
            <div className="rounded-lg border border-primary p-3">
              <p className="mb-2 text-sm font-medium">{t('call_why')}</p>
              <div className="flex flex-wrap gap-2">
                {(['question', 'order', 'other'] as const).map((reason) => (
                  <button
                    key={reason}
                    onClick={() => chooseReason(reason)}
                    className="rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                  >
                    {t(`call_${reason}`)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              onClick={() => setChoosingReason(true)}
              className="w-full rounded-md border border-primary py-2 text-sm font-medium text-primary"
            >
              {t('call_waiter')}
            </button>
          )}
        </section>
      )}

      <section className="mx-4 mt-4 grid grid-cols-2 gap-3">
        {menu.map((item) => (
          <button
            key={item.item}
            onClick={() => addToCart(item)}
            className="flex flex-col overflow-hidden rounded-lg border text-start transition active:scale-[0.98]"
          >
            {context?.capabilities.show_item_images && item.item_image && (
              <img src={item.item_image} alt={item.item_name} className="h-24 w-full object-cover" />
            )}
            <div className="p-2">
              <div className="text-sm font-medium">{item.item_name}</div>
              <div className="text-sm text-muted-foreground tabular-nums">{formatCurrency(item.rate)}</div>
              {cart[item.item] && (
                <div className="mt-1 text-xs font-semibold text-primary">{t('in_cart', { qty: cart[item.item].qty })}</div>
              )}
            </div>
          </button>
        ))}
      </section>

      {cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t bg-background p-4">
          <ul className="mb-2 max-h-32 space-y-1 overflow-y-auto text-sm">
            {cartItems.map((entry) => (
              <li key={entry.item.item} className="flex items-center justify-between">
                <span>{entry.item.item_name}</span>
                <span className="flex items-center gap-2">
                  <button
                    onClick={() => decrementCart(entry.item.item)}
                    className="h-6 w-6 rounded-full border text-xs leading-none"
                    aria-label={t('remove_one', { name: entry.item.item_name })}
                  >
                    −
                  </button>
                  {entry.qty}
                  <button
                    onClick={() => addToCart(entry.item)}
                    className="h-6 w-6 rounded-full border text-xs leading-none"
                    aria-label={t('add_one', { name: entry.item.item_name })}
                  >
                    +
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className="mb-2 flex items-center justify-between text-sm font-semibold">
            <span>{items(cartCount)}</span>
            <span className="tabular-nums">{formatCurrency(cartTotal)}</span>
          </div>
          <button
            onClick={submitCart}
            disabled={submitting}
            className="w-full rounded-md bg-primary py-3 font-medium text-primary-foreground disabled:opacity-50"
          >
            {submitting ? t('placing_order') : t('place_order')}
          </button>
        </div>
      )}
    </div>
  )
}

export default MobileQRLayout
