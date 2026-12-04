// Patch 89 (ticket 141): loyalty card from the phone QR menu, drawn in docs/design/qr-ordering-app (05 to 06c).
// A banner under the categories (never dismissed), a bar over the cart while browsing, a sheet with
// "Nouvelle carte" / "J'ai déjà une carte", and the offer in "Commande envoyée". The server decides everything
// (erp_restaurant qr_loyalty): the lookup never answers a name, balance or code, and the order line never
// names the customer.
import { useState, type FormEvent, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, Download, Gift, X } from 'lucide-react'
import {
  loyaltyDetach,
  loyaltyLookup,
  loyaltySignup,
  type LoyaltyOffer,
  type LoyaltyOrderState,
  type LoyaltySignupResult,
} from '../lib/api'
import { parseFrappeError } from '@ury/core'
import { useI18n } from '../i18n'

/** The gain strings isolate their number ("+10") themselves, so the noun stays in the text's own order. */
const Gain = ({ children }: { children: ReactNode }) => <bdi className="font-semibold">{children}</bdi>

export function LoyaltyBanner({
  offer,
  attached,
  gain,
  hasOrder,
  onOpen,
}: {
  offer: LoyaltyOffer
  attached: boolean
  gain: string | null
  hasOrder: boolean
  onOpen: () => void
}) {
  const { t } = useI18n()
  if (attached) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2.5 text-sm text-green-800">
        <Gift className="h-[18px] w-[18px] shrink-0" aria-hidden />
        <span>
          {t('loyalty_added')}
          {offer.mode === 'stamps' ? (
            <>
              {' · '}
              <Gain>{t('loyalty_stamp')}</Gain> {t('loyalty_at_counter')}
            </>
          ) : (
            gain && (
              <>
                {' · '}
                <Gain>{gain}</Gain> {t('loyalty_at_payment')}
              </>
            )
          )}
        </span>
      </p>
    )
  }
  return (
    <div className="flex items-center gap-3 rounded-xl bg-primary/10 px-3 py-2.5">
      <Gift className="h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
      <p className="flex-1 text-sm font-medium">
        {hasOrder
          ? t('loyalty_banner_after')
          : offer.mode === 'stamps'
            ? t('loyalty_banner_stamps')
            : t('loyalty_banner')}
      </p>
      <button
        type="button"
        onClick={onOpen}
        className="shrink-0 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
      >
        {t('loyalty_join')}
      </button>
    </div>
  )
}

/** Over the cart bar while browsing (06a): the live gain of the cart and "Ajouter ma carte". */
export function LoyaltyBar({ offer, gain, onOpen }: { offer: LoyaltyOffer; gain: string | null; onOpen: () => void }) {
  const { t } = useI18n()
  return (
    <div className="border-b bg-primary/10">
      <div className="mx-auto flex max-w-[480px] items-center gap-2 px-4 py-2">
        <Gift className="h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
        <p className="flex-1 text-sm">
          {gain ? (
            <>
              {t('loyalty_bar_before')} <bdi className="font-semibold text-primary">{gain}</bdi>{' '}
              {t('loyalty_bar_after')}
            </>
          ) : offer.mode === 'stamps' ? (
            t('loyalty_banner_stamps')
          ) : (
            t('loyalty_banner')
          )}
        </p>
        <button
          type="button"
          onClick={onOpen}
          className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
        >
          {t('loyalty_add_card')}
        </button>
      </div>
    </div>
  )
}

function SheetHead({ title, onClose }: { title: string; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 id="sheet-title" className="text-lg font-semibold">
        {title}
      </h2>
      <button type="button" onClick={onClose} aria-label={t('close')} className="rounded-md p-1 text-muted-foreground">
        <X className="h-5 w-5" aria-hidden />
      </button>
    </div>
  )
}

/** "Commande envoyée" with the card offer (06c). */
export function SentSheet({
  offer,
  gain,
  isPickup,
  onCreate,
  onHaveCard,
  onClose,
}: {
  offer: LoyaltyOffer
  gain: string | null
  isPickup: boolean
  onCreate: () => void
  onHaveCard: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  return (
    <>
      <div className="mb-1 flex items-center gap-2">
        <CircleCheck className="h-5 w-5 text-green-700" aria-hidden />
        <h2 id="sheet-title" className="text-lg font-semibold">
          {t('sent_title')}
        </h2>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">{isPickup ? t('pay_first') : t('sent_counter')}</p>
      <div className="flex items-center gap-3 rounded-xl bg-primary/10 p-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-background text-primary">
          <Gift className="h-6 w-6" aria-hidden />
        </span>
        <div>
          {(gain || offer.mode === 'stamps') && (
            <p className="text-2xl font-bold text-primary">
              <bdi>{gain ?? t('loyalty_stamp')}</bdi>
            </p>
          )}
          <p className="text-sm">{offer.mode === 'stamps' ? t('loyalty_offer_stamps') : t('loyalty_offer')}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="mt-4 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground"
      >
        {t('loyalty_create')}
      </button>
      <button
        type="button"
        onClick={onHaveCard}
        className="mt-2 w-full rounded-lg border border-primary py-3 font-semibold text-primary"
      >
        {t('loyalty_tab_have')}
      </button>
      <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-sm text-muted-foreground">
        {t('loyalty_later')}
      </button>
    </>
  )
}

type Tab = 'new' | 'have'
type View =
  | { kind: 'form' }
  | { kind: 'created'; result: LoyaltySignupResult }
  | { kind: 'exists' }
  | { kind: 'attached'; order?: LoyaltyOrderState }
  | { kind: 'not_found' }
  | { kind: 'ask_till' }
  | { kind: 'too_many' }

const PRIVACY = (lang: string) => `https://reflowgo.ma/${lang}/policy#loyalty`

/** "•• •• •• 56 78": only the last four digits the customer typed. */
function masked(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return `•• •• •• ${digits.slice(-4, -2)} ${digits.slice(-2)}`
}

async function downloadCard(qr: string) {
  // The QR as a PNG file, white margin included in the SVG. Where a download cannot run (in-app browsers),
  // the caller opens the image instead so it can be kept from there.
  const image = new Image()
  image.src = qr
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 600
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 600, 600)
  ctx.drawImage(image, 0, 0, 600, 600)
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = 'carte-fidelite.png'
  link.click()
}

export function LoyaltySheet({
  session,
  offer,
  gain,
  initialTab,
  restaurantLogo,
  restaurantName,
  onAttached,
  onDetached,
  onClose,
}: {
  session: string
  offer: LoyaltyOffer
  gain: string | null
  initialTab: Tab
  restaurantLogo?: string | null
  restaurantName?: string | null
  onAttached: () => void
  onDetached: () => void
  onClose: () => void
}) {
  const { t, lang } = useI18n()
  const [tab, setTab] = useState<Tab>(initialTab)
  const [view, setView] = useState<View>({ kind: 'form' })
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setFailed(null)
    setFieldError(null)
    try {
      await action()
    } catch (err) {
      // Frappe's rate_limit answers 429: the same "too many tries" screen as the server's own limits.
      if ((err as { httpStatus?: number } | null)?.httpStatus === 429) setView({ kind: 'too_many' })
      else setFailed(parseFrappeError(err, t('loyalty_failed')))
    } finally {
      setBusy(false)
    }
  }

  const invalid = (field?: string) =>
    setFieldError(field === 'full_name' ? 'full_name' : field === 'consent' ? 'consent' : 'phone')

  // A phone number is at least 9 digits (06 12 34 56 78, +212 6...). Checked here too so an empty tap does not use
  // one of the hourly tries.
  const phoneOk = () => phone.replace(/\D/g, '').length >= 9

  /** fromExists: the number was refused at signup as already known, so "not found" means the number belongs to a
   * customer without an active card (a till customer, a company): the till can help, a new card cannot. */
  const lookup = (fromExists = false) => {
    if (!phoneOk()) return invalid('phone')
    return run(async () => {
      const result = await loyaltyLookup(session, phone)
      if (result.status === 'attached') {
        setView({ kind: 'attached', order: result.order })
        if (result.order !== 'not_taken') onAttached()
      } else if (result.status === 'invalid') invalid('phone')
      else if (result.status === 'unavailable') setFailed(t('loyalty_unavailable'))
      else if (result.status === 'not_found' && fromExists) setView({ kind: 'ask_till' })
      else setView({ kind: result.status })
    })
  }

  const signup = () => {
    if (name.trim().length < 2) return invalid('full_name')
    if (!phoneOk()) return invalid('phone')
    if (!consent) return invalid('consent')
    return run(async () => {
      const result = await loyaltySignup(session, name, phone, consent)
      if (result.status === 'created') {
        setView({ kind: 'created', result })
        if (result.order !== 'not_taken') onAttached()
      } else if (result.status === 'invalid') invalid(result.field)
      else if (result.status === 'unavailable') setFailed(t('loyalty_unavailable'))
      else setView({ kind: result.status })
    })
  }

  const change = () =>
    run(async () => {
      await loyaltyDetach(session)
      onDetached()
      setPhone('')
      setTab('have')
      setView({ kind: 'form' })
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!busy) void (tab === 'new' ? signup() : lookup())
  }

  const estimate =
    offer.mode === 'stamps' ? t('loyalty_estimate_stamps') : gain ? t('loyalty_estimate', { gain }) : null
  const brand = restaurantLogo ? (
    <img src={restaurantLogo} alt={restaurantName || ''} className="h-9 w-auto max-w-[140px] rounded object-contain" />
  ) : (
    <span className="truncate font-semibold">{restaurantName}</span>
  )
  // The open order already has another customer (or could not be changed): the card is kept, the till adds it.
  const orderBox = (order?: LoyaltyOrderState) =>
    order === 'not_taken' ? warning(t('loyalty_not_on_order')) : estimateBox
  const estimateBox = estimate && (
    <p className="mt-3 flex items-start gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
      <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{estimate}</span>
    </p>
  )
  const continueButton = (
    <button
      type="button"
      onClick={onClose}
      className="mt-3 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground"
    >
      {t('loyalty_continue')}
    </button>
  )
  const warning = (text: string) => (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-800">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  )
  const secondary = 'mt-2 w-full rounded-lg border border-primary py-3 font-semibold text-primary disabled:opacity-50'
  const primary = 'mt-3 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-50'

  if (view.kind === 'created') {
    const { result } = view
    return (
      <>
        <SheetHead
          title={t('loyalty_welcome', {
            name: (result.full_name || '').split(' ')[0],
          })}
          onClose={onClose}
        />
        <div className="rounded-xl border p-4">
          <div className="flex items-center justify-between gap-3">
            {brand}
            <span className="text-xs text-muted-foreground">{t('loyalty_title')}</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <p className="min-w-0 truncate text-lg font-semibold">{result.full_name}</p>
            {result.qr && <img src={result.qr} alt={t('loyalty_qr_alt')} className="h-28 w-28 shrink-0" />}
          </div>
        </div>
        {orderBox(result.order)}
        {result.google_wallet && (
          <a href={result.google_wallet} target="_blank" rel="noopener" className="mt-3 block">
            <img
              src={`/assets/erp_restaurant/images/google-wallet/add-${lang}.svg`}
              alt={t('loyalty_google_wallet')}
              className="h-12 w-full object-contain"
            />
          </a>
        )}
        {result.qr && (
          <button
            type="button"
            onClick={() => void downloadCard(result.qr!).catch(() => window.open(result.qr, '_blank'))}
            className={`${secondary} flex items-center justify-center gap-2`}
          >
            <Download className="h-4 w-4" aria-hidden />
            {t('loyalty_download')}
          </button>
        )}
        {continueButton}
      </>
    )
  }

  if (view.kind === 'attached') {
    return (
      <>
        <SheetHead title={t('loyalty_attached_title')} onClose={onClose} />
        <div className="rounded-xl border p-4">
          <div className="flex items-center justify-between gap-3">
            {brand}
            <span className="text-xs text-muted-foreground">{t('loyalty_title')}</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">{t('loyalty_found')}</p>
              <p dir="ltr" className="text-lg font-semibold tabular-nums">
                {masked(phone)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 text-green-700">
              <CircleCheck className="h-5 w-5" aria-hidden />
            </span>
          </div>
        </div>
        {orderBox(view.order)}
        <p className="mt-2 text-center text-xs text-muted-foreground">{t('loyalty_private')}</p>
        {continueButton}
        <p className="mt-3 text-center text-sm text-muted-foreground">
          {t('loyalty_not_you')}{' '}
          <button
            type="button"
            onClick={() => void change()}
            disabled={busy}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {t('loyalty_change')}
          </button>
        </p>
        {failed && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {failed}
          </p>
        )}
      </>
    )
  }

  if (view.kind === 'exists') {
    return (
      <>
        <SheetHead title={t('loyalty_title')} onClose={onClose} />
        {warning(t('loyalty_exists'))}
        <p className="mt-3 text-sm text-muted-foreground">{t('loyalty_exists_hint')}</p>
        <button type="button" disabled={busy} onClick={() => void lookup(true)} className={primary}>
          {t('loyalty_add_this')}
        </button>
        <button type="button" onClick={() => setView({ kind: 'form' })} className={secondary}>
          {t('loyalty_other_number')}
        </button>
        <p className="mt-3 text-center text-xs text-muted-foreground">{t('loyalty_private')}</p>
        {failed && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {failed}
          </p>
        )}
      </>
    )
  }

  if (view.kind === 'not_found') {
    return (
      <>
        <SheetHead title={t('loyalty_title')} onClose={onClose} />
        {warning(t('loyalty_not_found', { phone: `\u2066${phone.trim()}\u2069` }))}
        <p className="mt-3 text-sm text-muted-foreground">{t('loyalty_not_found_hint')}</p>
        <button
          type="button"
          onClick={() => {
            setTab('new')
            setView({ kind: 'form' })
          }}
          className={primary}
        >
          {t('loyalty_create_with')}
        </button>
        <button type="button" onClick={() => setView({ kind: 'form' })} className={secondary}>
          {t('loyalty_fix_number')}
        </button>
      </>
    )
  }

  if (view.kind === 'ask_till') {
    return (
      <>
        <SheetHead title={t('loyalty_title')} onClose={onClose} />
        {warning(t('loyalty_ask_till'))}
        {continueButton}
      </>
    )
  }

  if (view.kind === 'too_many') {
    return (
      <>
        <SheetHead title={t('loyalty_title')} onClose={onClose} />
        {warning(t('loyalty_too_many'))}
        {continueButton}
      </>
    )
  }

  const input =
    'mt-1 w-full rounded-lg border px-3 py-3 text-base outline-none focus:border-primary focus:ring-1 focus:ring-primary'
  const fieldMessage = (
    field: string,
    key: 'loyalty_invalid_name' | 'loyalty_invalid_phone' | 'loyalty_invalid_consent',
  ) =>
    fieldError === field && (
      <p role="alert" className="mt-1 text-sm text-destructive">
        {t(key)}
      </p>
    )

  return (
    <>
      <SheetHead title={t('loyalty_title')} onClose={onClose} />
      <div role="tablist" className="mb-3 grid grid-cols-2 rounded-lg bg-muted p-1">
        {(['new', 'have'] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key)
              setFieldError(null)
              setFailed(null)
            }}
            className={`rounded-md px-2 py-2 text-sm font-medium ${
              tab === key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {key === 'new' ? t('loyalty_tab_new') : t('loyalty_tab_have')}
          </button>
        ))}
      </div>
      <form onSubmit={submit} noValidate>
        {tab === 'new' ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {offer.mode === 'stamps' ? t('loyalty_new_intro_stamps') : t('loyalty_new_intro')}
            </p>
            <label className="block text-sm font-medium">
              {t('loyalty_name')}
              <input
                className={input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                maxLength={60}
                aria-invalid={fieldError === 'full_name'}
              />
            </label>
            {fieldMessage('full_name', 'loyalty_invalid_name')}
            <label className="mt-3 block text-sm font-medium">
              {t('loyalty_phone')}
              <input
                className={input}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                placeholder="06 12 34 56 78"
                aria-invalid={fieldError === 'phone'}
              />
            </label>
            {fieldMessage('phone', 'loyalty_invalid_phone')}
            <label className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]"
                aria-invalid={fieldError === 'consent'}
              />
              <span>
                {t('loyalty_consent')}{' '}
                <a href={PRIVACY(lang)} target="_blank" rel="noopener" className="text-primary underline">
                  {t('loyalty_privacy')}
                </a>
                .
              </span>
            </label>
            {fieldMessage('consent', 'loyalty_invalid_consent')}
            <button type="submit" disabled={busy} className={primary}>
              {busy ? t('loyalty_creating') : t('loyalty_create')}
            </button>
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">{t('loyalty_have_intro')}</p>
            <label className="block text-sm font-medium">
              {t('loyalty_card_phone')}
              <input
                className={input}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                placeholder="06 12 34 56 78"
                aria-invalid={fieldError === 'phone'}
              />
            </label>
            {fieldMessage('phone', 'loyalty_invalid_phone')}
            <button type="submit" disabled={busy} className={primary}>
              {t('loyalty_attach')}
            </button>
            <p className="mt-3 text-center text-xs text-muted-foreground">{t('loyalty_show_at_counter')}</p>
          </>
        )}
        {failed && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {failed}
          </p>
        )}
      </form>
    </>
  )
}
