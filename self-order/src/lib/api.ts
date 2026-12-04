import { activeLang } from '../i18n'
import { call, storage } from '@ury/core'

const M = 'ury.ury.api.self_ordering'

export interface OrderingCapabilities {
  product_detail_enabled: boolean
  show_item_images: boolean
  show_item_descriptions: boolean
  item_notes_enabled: boolean
  request_bill_enabled: boolean
  customer_payment_enabled: boolean
  payment_link_enabled: boolean
  pay_at_counter_enabled: boolean
  add_to_running_table_enabled: boolean
}

export type OrderingLayout = 'Mobile' | 'Tablet' | 'Landscape Kiosk' | 'Portrait Kiosk'

export interface OrderingContext {
  session: string
  source: string
  restaurant: string
  table: string | null
  layout: OrderingLayout
  capabilities: OrderingCapabilities
  // Patch 62: the site currency's symbol and side, sent by erp_restaurant ("30 DH" like the till).
  currency_symbol?: string | null
  symbol_on_right?: number
  // Patch 88 (ticket 140): the restaurant's public logo and name, and the footer's Reflowgo logo, sent by erp_restaurant.
  restaurant_logo?: string | null
  restaurant_name?: string | null
  powered_by_logo?: string | null
  // Patch 89 (ticket 141): the loyalty card offered in this menu, sent by erp_restaurant; absent or null = not offered.
  loyalty?: LoyaltyOffer | null
}

export type LoyaltyOffer = { mode: 'points'; amount_per_point: number | null } | { mode: 'stamps' }

export interface MenuItem {
  item: string
  item_name: string
  rate: number
  special_dish: number
  disabled: number
  item_image: string | null
  course: string | null
  course_label: string | null
}

export interface MenuResponse {
  items: MenuItem[]
  modified_time: string | null
  name: string | null
}

export interface OrderItem {
  item_code: string
  item_name: string
  qty: number
  comment: string | null
  rate: number
  amount: number
}

export interface CustomerOrder {
  invoice: string | null
  table?: string | null
  order_type?: string
  // Pickup reference code (derived from the invoice name) — the only
  // identifier a QR Pickup customer has, since there's no table to point
  // to. Present (possibly null before an order exists) on every response.
  pickup_code?: string | null
  items: OrderItem[]
  grand_total: number
  billed: boolean
  // Ticket 40 (erp_restaurant qr_validation): table orders waiting for the counter, newest
  // first, and a pickup order whose kitchen ticket waits for the payment.
  requests?: QrOrderRequest[]
  kitchen_on_payment?: boolean
  // erp_restaurant: the table already has another order (staff or another customer) and adding to it
  // is off, so this session's order would be refused: the app says it when the menu opens.
  table_busy?: boolean
  // Patch 89 (ticket 141): this session added a loyalty card (never which one).
  loyalty_attached?: boolean
  // erp_restaurant: order paid or cancelled, or the table's code turned off: a reload starts a new
  // session instead of resuming this one (Patch 80).
  session_closed?: boolean
}

export interface QrOrderRequest {
  name: string
  status: 'Pending' | 'Accepted' | 'Refused' | 'Cancelled'
  reason: string
  items: { item_name: string; qty: number }[]
}

export interface OrderStatus {
  session_status: string
  invoice: string | null
  billed?: boolean
  submitted?: boolean
  open_requests?: { name: string; request_type: string; status: string }[]
}

// Persist the full ordering context (not just the opaque session token)
// across the browser session — a page refresh/resume must not force a
// customer to rescan, and must not lose capabilities/table/layout either
// (a session-token-only resume can't reconstruct those without another
// round trip the backend doesn't offer for an already-open session).
const SESSION_KEY = 'ury_order_session'
const CONTEXT_KEY = 'ury_order_context'

export function getStoredSession(): string | null {
  return sessionStorage.getItem(SESSION_KEY)
}

export function getStoredContext(): OrderingContext | null {
  const raw = sessionStorage.getItem(CONTEXT_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as OrderingContext
  } catch {
    return null
  }
}

// Patch 80: every get_ordering_context opens a NEW session, so a reload of the QR page (the table's
// code stays in the address) lost the customer's order: busy table, no bill request. The session is
// kept on the phone per QR code (localStorage: a re-scan in a new tab resumes too) and reused while the
// server accepts it and its order is open.
const RESUME_PREFIX = 'ury_order_resume:'

export function getResumeContext(token: string): OrderingContext | null {
  try {
    const raw = localStorage.getItem(RESUME_PREFIX + token)
    return raw ? (JSON.parse(raw) as OrderingContext) : null
  } catch {
    return null
  }
}

function storeResumeContext(token: string, context: OrderingContext) {
  // Table sessions only: a pickup customer who scans again wants a new, separate order.
  if (context.source !== 'QR Table') return
  try {
    localStorage.setItem(RESUME_PREFIX + token, JSON.stringify(context))
  } catch {
    // Private mode or full storage: a reload starts a new session, as before.
  }
}

export function clearResumeContext(token: string) {
  try {
    localStorage.removeItem(RESUME_PREFIX + token)
  } catch {
    // nothing kept
  }
}

export function storeContext(context: OrderingContext) {
  sessionStorage.setItem(SESSION_KEY, context.session)
  sessionStorage.setItem(CONTEXT_KEY, JSON.stringify(context))
  // Patch 62: @ury/core formatCurrency reads these keys (Patch 60); a customer's phone has none cached.
  if (context.currency_symbol) {
    storage.setItem('currencySymbol', context.currency_symbol)
    storage.setItem('currencySymbolOnRight', context.symbol_on_right ? '1' : '0')
  }
}

// Every whitelisted Frappe method response is wrapped as {"message": <actual
// return value>} — call.get/call.post return that whole envelope as-is
// (frappe-js-sdk does not unwrap it; see pos/src/lib/menu-api.ts's
// GetMenuResponse for the same established pattern in this codebase). Every
// function below must unwrap `.message` itself. Missing this doesn't throw —
// it silently produces `undefined` fields (e.g. `context.session` would be
// undefined instead of a string), which cascades into every subsequent call
// silently sending no value for that parameter at all. Confirmed live via
// browser network capture: get_customer_menu was called with an entirely
// empty query string because the "session" it was given was undefined.
interface FrappeResponse<T> {
  message: T
}

export async function bootstrap(token: string): Promise<OrderingContext> {
  const response = await call.get<FrappeResponse<OrderingContext>>(`${M}.get_ordering_context`, { _lang: activeLang(), token })
  storeContext(response.message)
  storeResumeContext(token, response.message)
  return response.message
}

export async function bootstrapDevice(deviceId: string, deviceCredential: string): Promise<OrderingContext> {
  const response = await call.get<FrappeResponse<OrderingContext>>(`${M}.get_ordering_context`, { _lang: activeLang(),
    device_id: deviceId,
    device_credential: deviceCredential,
  })
  storeContext(response.message)
  return response.message
}

export async function assignDeviceTable(
  deviceId: string,
  deviceCredential: string,
  staffPin: string,
  table: string,
): Promise<OrderingContext> {
  const response = await call.post<FrappeResponse<OrderingContext>>(`${M}.assign_device_table`, { _lang: activeLang(),
    device_id: deviceId,
    device_credential: deviceCredential,
    staff_pin: staffPin,
    table,
  })
  storeContext(response.message)
  return response.message
}

export async function getMenu(session: string): Promise<MenuResponse> {
  const response = await call.get<FrappeResponse<MenuResponse>>(`${M}.get_customer_menu`, { _lang: activeLang(), session })
  return response.message
}

export async function getCurrentOrder(session: string): Promise<CustomerOrder> {
  const response = await call.get<FrappeResponse<CustomerOrder>>(`${M}.get_customer_order`, { _lang: activeLang(), session })
  return response.message
}

export async function addItems(
  session: string,
  items: { item: string; qty: number; comment?: string }[],
): Promise<CustomerOrder> {
  const response = await call.post<FrappeResponse<CustomerOrder>>(`${M}.add_customer_items`, { _lang: activeLang(),
    session,
    items: JSON.stringify(items),
  })
  return response.message
}

export async function requestBill(session: string): Promise<{ status: string; request: string }> {
  const response = await call.post<FrappeResponse<{ status: string; request: string }>>(`${M}.request_bill`, { _lang: activeLang(), session })
  return response.message
}

// Patch 87 (ticket 139): erp_restaurant endpoints, not URY overrides.
const ERP = 'erp_restaurant.erp_restaurant.api.ury_compat'

export type CallReason = 'question' | 'order' | 'other'

/** A table order still waiting for the counter (request given), else the session's pickup order not started. */
export async function cancelOrder(session: string, request?: string): Promise<{ status: string }> {
  const response = await call.post<FrappeResponse<{ status: string }>>(`${ERP}.cancel_customer_order`, {
    _lang: activeLang(),
    session,
    request: request || '',
  })
  return response.message
}

export async function callWaiter(session: string, reason: CallReason): Promise<{ status: string }> {
  const response = await call.post<FrappeResponse<{ status: string }>>(`${ERP}.call_waiter`, { _lang: activeLang(), session, reason })
  return response.message
}

export async function getStatus(session: string): Promise<OrderStatus> {
  const response = await call.get<FrappeResponse<OrderStatus>>(`${M}.get_order_status`, { _lang: activeLang(), session })
  return response.message
}

export interface PaymentRequestResult {
  payment_request: string
  amount: number
  currency: string
  payment_url: string | null
  status: string
}

export interface PaymentStatusResult {
  status: string | null
  payment_request?: string
  amount?: number
}

export async function createPaymentRequest(session: string): Promise<PaymentRequestResult> {
  const response = await call.post<FrappeResponse<PaymentRequestResult>>(`${M}.create_payment_request`, { _lang: activeLang(), session })
  return response.message
}

export async function getPaymentStatus(session: string): Promise<PaymentStatusResult> {
  const response = await call.get<FrappeResponse<PaymentStatusResult>>(`${M}.get_payment_status`, { _lang: activeLang(), session })
  return response.message
}

export async function sharePaymentLink(
  session: string,
  recipient: string,
): Promise<{ status: string; payment_request: string }> {
  const response = await call.post<FrappeResponse<{ status: string; payment_request: string }>>(
    `${M}.share_payment_link`,
    { _lang: activeLang(), session, recipient },
  )
  return response.message
}

// Patch 89 (ticket 141): loyalty card from the QR menu (erp_restaurant qr_loyalty).
export interface LoyaltySignupResult {
  status: 'created' | 'exists' | 'ask_till' | 'invalid' | 'too_many' | 'unavailable'
  field?: 'full_name' | 'phone' | 'consent'
  full_name?: string
  qr?: string
  google_wallet?: string
  /** The open order: none yet (the card goes on the first one), taken, or not_taken (show the card at the till). */
  order?: LoyaltyOrderState
}

export type LoyaltyOrderState = 'none' | 'taken' | 'not_taken'

export interface LoyaltyLookupResult {
  status: 'attached' | 'not_found' | 'invalid' | 'too_many' | 'unavailable'
  order?: LoyaltyOrderState
}

export async function loyaltySignup(session: string, fullName: string, phone: string, consent: boolean) {
  const response = await call.post<FrappeResponse<LoyaltySignupResult>>(`${ERP}.qr_loyalty_signup`, {
    _lang: activeLang(),
    session,
    full_name: fullName,
    phone,
    consent: consent ? 1 : 0,
  })
  return response.message
}

export async function loyaltyLookup(session: string, phone: string) {
  const response = await call.post<FrappeResponse<LoyaltyLookupResult>>(`${ERP}.qr_loyalty_lookup`, {
    _lang: activeLang(),
    session,
    phone,
  })
  return response.message
}

export async function loyaltyDetach(session: string) {
  const response = await call.post<FrappeResponse<{ status: string }>>(`${ERP}.qr_loyalty_detach`, { _lang: activeLang(), session })
  return response.message
}
