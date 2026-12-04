import { useEffect, useMemo, useRef, useState } from 'react'
import { formatCurrency } from '@ury/core'
import {
  BellRing,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleHelp,
  CirclePlus,
  Clock,
  MessageCircle,
  Minus,
  Plus,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Store,
  Utensils,
  X,
} from 'lucide-react'
import { LoyaltyBanner, LoyaltyBar, LoyaltySheet, SentSheet } from '../components/QrLoyalty'
import { useOrderingSession } from '../hooks/useOrderingSession'
import { loyaltyGain } from '../lib/loyalty'
import type { CallReason, MenuItem, OrderingContext } from '../lib/api'
import { LANGS, useI18n } from '../i18n'

interface LayoutProps {
  initialContext?: OrderingContext
}

const ALL = '__all__'
const REASON_ICONS = { question: CircleHelp, order: CirclePlus, other: MessageCircle } as const

// Patch 88 (ticket 140): the phone screen redrawn (docs/design/qr-ordering-app): the restaurant's logo,
// menu cards with a photo and a + / "− n +" over it, categories as chips, a cart bar with a sheet,
// "call a waiter" as a sheet, a pickup code card, "Propulsé par Reflowgo" at the bottom.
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
  const { t, items, lang, setLang } = useI18n()
  // Patch 87 (ticket 139): a cancel needs a second tap ("order" = the pickup order, else a request name).
  const [confirming, setConfirming] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'cart' | 'waiter' | 'loyalty' | 'sent' | null>(null)
  const [category, setCategory] = useState(ALL)
  // Patch 89 (ticket 141): the loyalty sheet's first tab, and this session's card as the customer last changed it
  // (the order reload then confirms it).
  const [loyaltyTab, setLoyaltyTab] = useState<'new' | 'have'>('new')
  const [attachedHere, setAttachedHere] = useState<{ session: string; value: boolean } | null>(null)
  const sentTotal = useRef(0)
  const offered = useRef<string | null>(null)

  const categories = useMemo(() => {
    const seen = new Map<string, string>()
    for (const item of menu) {
      const key = item.course ?? ''
      if (!seen.has(key)) seen.set(key, item.course_label ?? item.course ?? t('other'))
    }
    return Array.from(seen.entries()).map(([key, label]) => ({ key, label }))
  }, [menu, t])

  // A category that left the menu (Recommencer, menu change) falls back to the whole menu.
  const activeCategory = category === ALL || categories.some((cat) => cat.key === category) ? category : ALL

  // An emptied cart (sent, or the last dish removed) closes its sheet.
  useEffect(() => {
    if (sheet === 'cart' && cartCount === 0) setSheet(null)
  }, [sheet, cartCount])

  // After a send, the request card (or a refusal) is at the top of the page: show it. A refusal also
  // closes the cart sheet, whose overlay would hide the message.
  const wasSubmitting = useRef(false)
  const offer = context?.loyalty ?? null
  const attached =
    attachedHere && attachedHere.session === context?.session ? attachedHere.value : !!order?.loyalty_attached
  useEffect(() => {
    if (submitting && !wasSubmitting.current) sentTotal.current = cartTotal
    if (wasSubmitting.current && !submitting && (cartCount === 0 || error)) {
      // Patch 89: a sent order without a card gets the card offer once per session (06c).
      const offerCard = !error && !!offer && !attached && !!context && offered.current !== context.session
      if (offerCard && context) offered.current = context.session
      setSheet(offerCard ? 'sent' : null)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    wasSubmitting.current = submitting
  }, [submitting, cartCount, error, cartTotal, offer, attached, context])

  function openLoyalty(tab: 'new' | 'have') {
    setLoyaltyTab(tab)
    setSheet('loyalty')
  }

  // A sheet: Escape closes it, the page behind does not scroll, focus goes into it and back after.
  const sheetRef = useRef<HTMLDivElement>(null)
  const menuStart = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!sheet) return
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    sheetRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheet(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [sheet])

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
    setSheet(null)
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
  const showImages = context?.capabilities.show_item_images !== false
  const sections = categories
    .filter((cat) => activeCategory === ALL || cat.key === activeCategory)
    .map((cat) => ({ ...cat, items: menu.filter((item) => (item.course ?? '') === cat.key) }))

  const place = isPickup ? t('order_for_pickup') : context?.table ? t('table', { table: context.table }) : t('order')
  // Patch 89: no offer once the order is paid or closed (a card added then would earn nothing).
  const showLoyalty = !!offer && !orderCancelled && !order?.session_closed
  const showLoyaltyBar = showLoyalty && !attached && cartCount > 0
  const orderTotal = order?.grand_total ?? 0

  return (
    <div
      className={`mx-auto min-h-screen max-w-[480px] bg-background ${
        showLoyaltyBar ? 'pb-40' : cartCount > 0 ? 'pb-28' : 'pb-4'
      }`}
    >
      <header className="flex items-center justify-between gap-3 px-4 pt-3">
        {/* The place sits under the logo or the restaurant's name (owner 2026-12-04). */}
        <div className="flex min-w-0 flex-col items-start gap-1">
          {context?.restaurant_logo ? (
            <img
              src={context.restaurant_logo}
              alt={context.restaurant_name || ''}
              className="h-11 w-auto max-w-[min(200px,55vw,100%)] rounded-md object-contain"
            />
          ) : (
            context?.restaurant_name && (
              <span className="max-w-full truncate text-base font-semibold">{context.restaurant_name}</span>
            )
          )}
          <h1 className="line-clamp-2 max-w-full text-sm font-semibold leading-tight text-primary">{place}</h1>
        </div>
        <div role="group" aria-label={t('language')} className="flex shrink-0 rounded-md bg-muted p-0.5">
          {LANGS.map((option) => (
            <button
              key={option.code}
              type="button"
              lang={option.code}
              onClick={() => setLang(option.code)}
              aria-pressed={lang === option.code}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                lang === option.code ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-3 flex items-center justify-between gap-2 px-4">
        {/* Patch 87: "call a waiter", from a table only. */}
        {!isPickup && context?.table ? (
          waiterCalled ? (
            <p role="status" className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary">
              <BellRing className="h-[18px] w-[18px]" aria-hidden />
              {t('waiter_called')}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setSheet('waiter')}
              className="flex items-center gap-2 rounded-lg border border-primary px-3 py-2 text-sm font-medium text-primary"
            >
              <BellRing className="h-[18px] w-[18px]" aria-hidden />
              {t('call_waiter')}
            </button>
          )
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={handleStartOver}
          className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm text-muted-foreground"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t('start_over')}
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      {order?.requests && order.requests.length > 0 && (
        <section className="mx-4 mt-4 space-y-2">
          {/* Ticket 40: table orders wait for the counter; the three latest answers are shown. */}
          {order.requests.slice(0, 3).map((req) => {
            const pending = req.status === 'Pending'
            return (
              <div
                key={req.name}
                className={`rounded-xl border p-3 text-sm ${
                  pending
                    ? 'border-amber-300 bg-amber-50'
                    : req.status === 'Refused'
                      ? 'border-destructive/40 bg-destructive/5'
                      : ''
                }`}
              >
                <p
                  className={`flex items-center gap-2 font-semibold ${
                    pending
                      ? 'text-amber-800'
                      : req.status === 'Accepted'
                        ? 'text-green-700'
                        : req.status === 'Refused'
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                  }`}
                >
                  {pending ? (
                    <Clock className="h-4 w-4 shrink-0" aria-hidden />
                  ) : req.status === 'Accepted' ? (
                    <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
                  ) : null}
                  {pending
                    ? t('request_pending')
                    : req.status === 'Accepted'
                      ? t('request_accepted')
                      : req.status === 'Cancelled'
                        ? t('request_cancelled')
                        : t('request_refused', { reason: req.reason })}
                </p>
                {pending ? (
                  <ul className="mt-2 space-y-0.5">
                    {req.items.map((line, idx) => (
                      <li key={idx}>
                        <span className="text-muted-foreground">{Number(line.qty)} ×</span> {line.item_name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted-foreground">
                    {req.items.map((line) => `${Number(line.qty)} × ${line.item_name}`).join(', ')}
                  </p>
                )}
                {pending && (
                  <button
                    type="button"
                    className="mt-3 rounded-lg border border-destructive bg-background px-4 py-2 text-sm font-medium text-destructive disabled:opacity-50"
                    disabled={!!cancelling}
                    onClick={() => tapCancel(req.name)}
                  >
                    {cancelling === req.name
                      ? t('cancelling')
                      : confirming === req.name
                        ? t('cancel_confirm')
                        : t('cancel_request')}
                  </button>
                )}
              </div>
            )
          })}
        </section>
      )}

      {orderCancelled && (
        <section className="mx-4 mt-4 rounded-xl border p-4 text-center text-sm">
          <p className="font-medium">{t('order_cancelled')}</p>
          <button
            type="button"
            onClick={resetSession}
            className="mt-3 w-full rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground"
          >
            {t('start_over')}
          </button>
        </section>
      )}

      {!orderCancelled && order && order.items.length > 0 && (
        <section className="mx-4 mt-4">
          {!isPickup && <h2 className="mb-2 text-base font-semibold">{t('order_so_far')}</h2>}
          <div className="overflow-hidden rounded-xl border">
            {isPickup && order.pickup_code && (
              <div className="bg-primary/10 px-4 py-4 text-center">
                <p className="text-sm font-medium text-primary">{t('pickup_code_label')}</p>
                <p className="text-6xl font-bold tabular-nums leading-tight">{order.pickup_code}</p>
              </div>
            )}
            <div className="p-3">
              {isPickup && order.kitchen_on_payment && (
                <p className="mb-2 flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-sm font-medium text-amber-800">
                  <Store className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  {t('pay_first')}
                </p>
              )}
              <ul className="space-y-1.5 text-sm">
                {order.items.map((row, idx) => (
                  <li key={`${row.item_code}-${idx}`} className="flex justify-between gap-2">
                    <span>
                      <span className="text-muted-foreground">{row.qty} ×</span> {row.item_name}
                    </span>
                    <span className="font-medium tabular-nums">{formatCurrency(row.amount)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex justify-between border-t pt-2 text-base font-semibold">
                <span>{t('total')}</span>
                <span className="tabular-nums">{formatCurrency(order.grand_total)}</span>
              </div>
              {context?.capabilities.customer_payment_enabled && !order.billed && (
                <button
                  type="button"
                  className="mt-3 w-full rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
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
                  type="button"
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:bg-primary/10 disabled:text-primary"
                  disabled={billRequested}
                  onClick={handleRequestBill}
                >
                  <ReceiptText className="h-[18px] w-[18px]" aria-hidden />
                  {billRequested ? t('bill_requested') : t('request_bill')}
                </button>
              )}
              {/* Patch 87: a pickup order nobody has started (kitchen ticket held until payment); the server checks again. */}
              {isPickup && order.kitchen_on_payment && (
                <button
                  type="button"
                  className="mt-3 w-full rounded-lg border border-destructive py-2.5 text-sm font-medium text-destructive disabled:opacity-50"
                  disabled={!!cancelling}
                  onClick={() => tapCancel('order')}
                >
                  {cancelling === 'order'
                    ? t('cancelling')
                    : confirming === 'order'
                      ? t('cancel_confirm')
                      : t('cancel_order')}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      <div ref={menuStart} aria-hidden />
      {categories.length > 1 && (
        <nav
          aria-label={t('menu_categories')}
          className="sticky top-0 z-10 mt-4 flex gap-2 overflow-x-auto border-b bg-background px-4 py-3 [scrollbar-width:none]"
        >
          {[{ key: ALL, label: t('all_items') }, ...categories].map((cat) => (
            <button
              key={cat.key}
              type="button"
              aria-pressed={activeCategory === cat.key}
              onClick={() => {
                setCategory(cat.key)
                // Back to the top of the menu only (the chips stay pinned), never above the order card.
                const top = (menuStart.current?.getBoundingClientRect().top ?? 0) + window.scrollY
                if (window.scrollY > top) window.scrollTo({ top })
              }}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
                activeCategory === cat.key ? 'bg-foreground text-background' : 'bg-muted text-foreground'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </nav>
      )}

      <main className="px-4">
        {/* Patch 89: the card offer, never dismissed (owner); once added, the line that says so. */}
        {showLoyalty && offer && (
          <div className="mt-4">
            <LoyaltyBanner
              offer={offer}
              attached={attached}
              gain={loyaltyGain(offer, orderTotal + cartTotal, t)}
              hasOrder={!!order && order.items.length > 0 && cartCount === 0}
              onOpen={() => openLoyalty('new')}
            />
          </div>
        )}
        {sections.map((section) => (
          <section key={section.key} className="mt-4">
            {categories.length > 1 && <h2 className="mb-3 text-lg font-semibold">{section.label}</h2>}
            <div className="grid grid-cols-2 gap-3">
              {section.items.map((item) => (
                <DishCard
                  key={item.item}
                  item={item}
                  qty={cart[item.item]?.qty ?? 0}
                  showImage={showImages}
                  onAdd={() => addToCart(item)}
                  onRemove={() => decrementCart(item.item)}
                />
              ))}
            </div>
          </section>
        ))}
      </main>

      {context?.powered_by_logo && (
        <footer className="mt-8 flex items-center justify-center gap-2 pb-4 text-xs text-muted-foreground">
          <span>{t('powered_by')}</span>
          <a href="https://reflowgo.ma" target="_blank" rel="noopener">
            <img src={context.powered_by_logo} alt="Reflowgo" className="h-4 w-auto" />
          </a>
        </footer>
      )}

      {cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background">
          {showLoyaltyBar && offer && (
            <LoyaltyBar offer={offer} gain={loyaltyGain(offer, cartTotal, t)} onOpen={() => openLoyalty('new')} />
          )}
          <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setSheet('cart')}
              aria-haspopup="dialog"
              className="flex items-center gap-3 text-start"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted">
                <ShoppingBag className="h-5 w-5" aria-hidden />
                <span className="sr-only">{t('view_cart')}</span>
              </span>
              <span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  {items(cartCount)}
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                </span>
                <span className="block text-lg font-bold tabular-nums">{formatCurrency(cartTotal)}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={submitCart}
              disabled={submitting}
              className="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {submitting ? t('placing') : t('place_order')}
            </button>
          </div>
        </div>
      )}

      {sheet && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-black/40"
          // Patch 89: a tap beside the card sheet does not close it (a new card's QR is shown once).
          onClick={() => sheet !== 'loyalty' && setSheet(null)}
        >
          <div
            ref={sheetRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-title"
            className="max-h-[85dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl bg-background px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2 outline-none"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-muted" aria-hidden />
            {sheet === 'loyalty' && offer && context ? (
              <LoyaltySheet
                session={context.session}
                offer={offer}
                gain={loyaltyGain(offer, orderTotal + cartTotal || sentTotal.current, t)}
                initialTab={loyaltyTab}
                restaurantLogo={context.restaurant_logo}
                restaurantName={context.restaurant_name}
                onAttached={() => setAttachedHere({ session: context.session, value: true })}
                onDetached={() => setAttachedHere({ session: context.session, value: false })}
                onClose={() => setSheet(null)}
              />
            ) : sheet === 'sent' && offer ? (
              <SentSheet
                offer={offer}
                gain={loyaltyGain(offer, sentTotal.current, t)}
                isPickup={isPickup}
                onCreate={() => openLoyalty('new')}
                onHaveCard={() => openLoyalty('have')}
                onClose={() => setSheet(null)}
              />
            ) : sheet === 'cart' || sheet === 'waiter' ? (
              <>
            <div className="mb-3 flex items-center justify-between">
              <h2 id="sheet-title" className="text-lg font-semibold">
                {sheet === 'cart' ? t('cart') : t('call_why')}
              </h2>
              <button
                type="button"
                onClick={() => setSheet(null)}
                aria-label={t('close')}
                className="rounded-md p-1 text-muted-foreground"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            {sheet === 'cart' ? (
              <>
                <ul className="divide-y">
                  {cartItems.map((entry) => (
                    <li key={entry.item.item} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{entry.item.item_name}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">{formatCurrency(entry.item.rate)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => decrementCart(entry.item.item)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"
                          aria-label={t('remove_one', { name: entry.item.item_name })}
                        >
                          <Minus className="h-4 w-4" aria-hidden />
                        </button>
                        <span className="w-4 text-center font-semibold tabular-nums">{entry.qty}</span>
                        <button
                          type="button"
                          onClick={() => addToCart(entry.item)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"
                          aria-label={t('add_one', { name: entry.item.item_name })}
                        >
                          <Plus className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                      <span className="min-w-16 whitespace-nowrap text-end font-semibold tabular-nums">
                        {formatCurrency(entry.qty * entry.item.rate)}
                      </span>
                    </li>
                  ))}
                </ul>
                {error && <p className="mt-2 rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}
                <div className="mt-1 flex justify-between border-t pt-3 text-lg font-semibold">
                  <span>{t('total')}</span>
                  <span className="tabular-nums">{formatCurrency(cartTotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={submitCart}
                  disabled={submitting}
                  className="mt-3 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {submitting ? t('placing_order') : t('place_order')}
                </button>
              </>
            ) : (
              <div className="space-y-2">
                {(['question', 'order', 'other'] as const).map((reason) => {
                  const Icon = REASON_ICONS[reason]
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => chooseReason(reason)}
                      className="flex w-full items-center gap-3 rounded-xl border p-3 text-start font-medium"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="flex-1">{t(`call_${reason}`)}</span>
                      <ChevronRight className="h-5 w-5 text-muted-foreground rtl:rotate-180" aria-hidden />
                    </button>
                  )
                })}
              </div>
            )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

interface DishCardProps {
  item: MenuItem
  qty: number
  showImage: boolean
  onAdd: () => void
  onRemove: () => void
}

// Ticket 140 (owner): no "Ajouter" row: a round + over the photo's bottom corner becomes a "− n +" pill
// in the same place, so every card keeps one height. A tap on the card adds one too.
function DishCard({ item, qty, showImage, onAdd, onRemove }: DishCardProps) {
  const { t } = useI18n()
  return (
    <div
      className={`relative overflow-hidden rounded-xl border bg-background ${
        qty > 0 ? 'border-primary ring-1 ring-primary' : ''
      }`}
    >
      <button type="button" onClick={onAdd} className="block w-full text-start">
        <div className="aspect-[4/3] w-full bg-muted">
          {showImage && item.item_image ? (
            <img src={item.item_image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
              <Utensils className="h-8 w-8" aria-hidden />
            </div>
          )}
        </div>
        <div className="p-3">
          <p className="line-clamp-2 text-[15px] font-medium leading-snug">{item.item_name}</p>
          <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{formatCurrency(item.rate)}</p>
        </div>
      </button>
      {/* Over the photo's bottom end corner: aspect-[4/3] of the card width. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-[4/3] items-end justify-end p-2">
        {qty > 0 ? (
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-background px-1 py-1 shadow-md">
            <button
              type="button"
              onClick={onRemove}
              aria-label={t('remove_one', { name: item.item_name })}
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary"
            >
              <Minus className="h-[18px] w-[18px]" aria-hidden />
            </button>
            <output className="min-w-5 text-center text-base font-semibold tabular-nums" aria-live="polite">
              {qty}
            </output>
            <button
              type="button"
              onClick={onAdd}
              aria-label={t('add_one', { name: item.item_name })}
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary"
            >
              <Plus className="h-[18px] w-[18px]" aria-hidden />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            aria-label={t('add_one', { name: item.item_name })}
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}

export default MobileQRLayout
