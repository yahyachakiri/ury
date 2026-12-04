# PATCHES.md — What This Fork Changes, and Why

This repository is a fork of `https://github.com/ury-erp/ury`
(AGPL-3.0), maintained privately to carry a small, deliberately minimal
patch set on top of a pinned upstream commit. It exists only because URY
POS is a compiled React application with no runtime configuration point
for the things listed below — everything else about this project's
customizations lives in the separate `erp_restaurant` Frappe app instead,
as ordinary hooks, and does not touch this repo at all. See
`erp_restaurant`'s `URY_FORK_MAINTENANCE.md` for the full picture of how
the two repos relate.

If you're reading this because a merge conflict came up during an
upstream update, the goal of each patch below is described in plain terms
so you can resolve the conflict by intent, not by guessing at the diff.

## License

This fork is licensed AGPL-3.0, identical to upstream. All modifications
in this repository are covered by that license. The network-use
disclosure obligations that come with deploying a modified AGPL work have
been reviewed and the compliance approach is handled outside this
document.

## Base commit

- Upstream: `https://github.com/ury-erp/ury`, branch `develop`
- Pinned at: `71b59edac14ea4c7ce4a108b4ea1bdf714803fb5` (`71b59ed`),
  2026-09-08
- Do not advance this pin without following the update procedure in
  `erp_restaurant`'s `URY_FORK_MAINTENANCE.md`.

## Patch set

Each patch should exist as its own commit (or its own `git format-patch`
file under `patches/`, naming convention `NN-short-description.patch`),
kept as small as possible so it's easy to reapply and easy to reason
about in isolation.

Patches containing binary files (currently Patch 01) must be generated
with `git diff --binary`, not a plain `git diff`, otherwise the images
are not included. Use `make-patch.sh` for this.

### Patch 01 — Branding replacement

Files touched:
- `pos/public/ury.ico`
- `pos/public/ury_pos.png`
- `pos/index.html` (planned for the `<title>URY POS</title>` line; the title
  was never changed here, see Patch 52)
- `pos/src/components/HufLogo.tsx` (or its usage site)
- `pos/src/pages/Dashboard.tsx` (where `HufLogo` is rendered)
- `pos/src/components/Header.tsx` (the header logo image)
- `frontend/Public/URY-bg.png`
- `frontend/Public/photo_2026-08-19_13-24-09.jpg`
- `mosaic/src/assets/logos/mosaic.jpg`
- `frontend/src/pages/Dashboard/KPIGrid.tsx` (the `URY POS` and
  `URY MOSAIC` link card labels)

What it does: replaces the favicon and POS icon assets, the browser tab
title (not done; Patch 52), and removes or replaces the small branding SVG rendered on the
Dashboard page. It also replaces the logo images used by the management
frontend and the Mosaic app, and shortens the two dashboard link card
labels to `POS` and `MOSAIC`. The POS header no longer renders the logo
image and shows the plain text "POS" instead, still linking to
`/dashboard`.

Image files are replaced in place, keeping the same filename and path,
so no import or reference needs to change. This keeps the diff against
upstream small. The filenames still contain "ury", which is only visible
in the repo, not in the UI.

Why it can't be done upstream-agnostic: these are static assets and
hardcoded markup, not read from any Frappe setting or config file at
runtime.

Risk profile: low to medium. Most of these files change rarely upstream.
`pos/src/components/Header.tsx` is an actively edited component, so a
conflict there means reapplying the same replacement by hand (replace
the logo `img` with the text "POS"). A conflict elsewhere usually means
upstream changed their own branding, in which case just reapply the
same replacement logic against the new files. For a conflict on an
image file, keep this fork's version.

Rebuild note: `pos`, `frontend` and `mosaic` are built separately, so
rebuild each one after applying this patch, then clear cache and
hard-refresh the browser.

Superseded 2026-10-19 for logos and favicons by Patch 15 (desk logo at
runtime); the image replacements here are no longer referenced by those
screens.

KNOWN GAP, not yet verified: other places that may still show URY
branding, such as the management frontend tab title (done in Patch 52), favicon, PWA
manifest name, print formats, and locale strings containing "URY". Check
these before treating the logo removal as complete.

### Patch 02 — French and Arabic locale content

Files touched:
- `pos/src/i18n/locales/en.json`
- `pos/src/i18n/locales/fr.json`
- `pos/src/i18n/locales/ar.json`
- `pos/src/pages/Dashboard.tsx`
- `pos/src/components/POSOpeningProvider.tsx`
- `pos/src/pages/Orders.tsx`
- `pos/src/pages/POS.tsx`
- `pos/src/pages/Settings.tsx`
- `pos/src/pages/Table.tsx`
- `frontend/src/i18n.ts`
- `frontend/src/main.tsx`

2026-10-19 (ticket 15 test): `pos_opening.zero_balance_warning` shows
"0" instead of the rupee sign (en, fr, ar). Text only.
Since Patch 12 the warning is no longer shown.

### Patch 03 — Management frontend translation, dashboard loop fix

Files touched:
- `frontend/src/i18n.ts`
- `frontend/src/main.tsx`
- `frontend/src/App.tsx (SetupGuard component)`

What it does: routes Dashboard, management frontend, and POS page user-facing text, including
the previous-day session warning, through the existing translation function
and fills in missing or incorrect English, French, and Arabic translation
keys. Does **not** change `pos/src/i18n/index.ts`,
`loader.ts`, `config.ts`, or `resolve-language.ts` — the loading mechanism
itself is untouched, because it already works correctly: language is
resolved from `frappe.boot.lang`, loaded via dynamic import, and falls back
gracefully to English on a missing key.

Why it can't be done upstream-agnostic: locale JSON is loaded via a
relative dynamic `import()` at build time (see `pos/src/i18n/loader.ts`),
and Dashboard literals must be replaced in the compiled React source; there
is no external or runtime-fetchable locale source to point elsewhere.

Risk profile: medium. This is mostly content with a small Dashboard
rendering change. Every upstream update can add new keys to `en.json` or
new hardcoded Dashboard text. On every update, compare the catalogs and
audit Dashboard for new literals before rebuilding. Missing keys will not
break anything (they fall back to English), but untranslated user-facing
text should not silently accumulate.

### Patch 04 — Default customer from POS Profile

Files touched:
- `pos/src/store/pos-store.ts`
- `pos/src/components/OrderPanel.tsx`
- `pos/src/components/CustomerPicker.tsx`
- `pos/src/components/CustomerSelect.tsx`

What it does: initializes the POS customer state from
`posProfile.customer` when a new order starts, instead of leaving it
empty and blocking submission until the cashier manually picks one. The
cashier must still be able to override it. An explicitly selected
customer must never be silently replaced by the default. An order being
edited must preserve its existing customer, not reset to the default.
Aggregator orders must not receive the auto-selected default. When no
default customer is configured on the POS Profile, behavior falls back
to the current manual-selection flow unchanged.

Why it can't be done upstream-agnostic: this is client-side React state
initialization and validation logic, not configuration.

Risk profile: high. This is the one patch touching real application
logic in files that are part of URY's actively developed, pre-stable
core. Expect this patch to require manual reconciliation, not a clean
reapply, on a meaningful fraction of upstream updates. If `pos-store.ts`
or `OrderPanel.tsx` change substantially upstream, budget real review
time here, don't assume a clean `git apply` means the logic still behaves
correctly — retest the specific acceptance criteria above (default
applied, override respected, edit-preserves-customer, aggregator
excluded, no-default-configured fallback) after every reapply.

### Patch 05 — Hardcoded currency symbol replaced with Frappe currency label

Files touched:
- `frontend/src/pages/Dashboard/MenuPage.tsx`
- `frontend/src/pages/Dashboard/QuickActions.tsx`

What it does: replaces a hardcoded "₹" in two form labels (Standard
Rate and Price fields) with the site's actual configured currency,
read from `frappe.boot.sysdefaults.currency`, the same global already
used elsewhere in this fork for language detection.

Why it can't be done upstream-agnostic: the currency symbol was typed
directly into JSX label text, not read from any config at render time.

Commit: `dfd562a530af626ef65d3a99bbf3998f2e778bf5`

Risk profile: low, static label text, unlikely to conflict on future
upstream updates.

KNOWN GAP, not covered by this patch: `frontend/src/utils/format.ts`'s
`formatCurrency()` function still falls back to a hardcoded "₹" when
`storage.getItem('currencySymbol')` returns nothing, and nothing found
so far writes that key. This function is called from 18 files across
the reports pages and the Dashboard KPI grid, meaning every formatted
monetary amount in those views may still be showing the wrong currency
symbol regardless of this patch. The same function also hardcodes
`toLocaleString('en-IN')` number grouping. Needs its own patch, tracked
separately, before the currency ticket can be considered actually done
end to end, not just the two labels this commit addressed.

### Patch 06 — Carry the order's last modified time through draft tabs

Files touched:
- `pos/src/store/pos-store.ts` (`OrderTabState`, `openDraftOrderInNewTab`,
  `addTab`, `switchTab`, `closeTab`, `resetOrderState`)
- `pos/src/pages/Orders.tsx` (`handleEditOrder`)

What it does: an order reopened from the Orders page ("Edit") opens in a
draft tab, and that path never set `lastModifiedTime`, nor did tab
save/restore carry it. `OrderPanel.tsx` then sent the update without
`last_modified_time`, and `sync_order` in
`ury/ury/doctype/ury_order/ury_order.py` skipped its concurrency check
and fell into the "Table occupied: None is already occupied" branch for
any user without a billing role. The patch passes the POS Invoice's
`modified` value into the draft tab, stores it in each held tab, restores
it on tab switch/close, and clears it in the fresh-tab branches of
`resetOrderState` and `closeTab` (`addTab` already did). Previously
`resetOrderState` left the last submitted order's value in
place, which could make the next update fail with "Order has been
modified"). The field is optional on `OrderTabState` so tabs saved in
localStorage before this patch still load.

Why it can't be done in `erp_restaurant`: the value is missing from the
browser request. Relaxing the server check instead would remove the
concurrency protection, and `sync_order` is URY source.

Acceptance criteria (manual, on the server, as a cashier without a role
in the POS Profile's "Allowed roles for billing"):
1. Send a takeaway order, reopen it from Orders, add an item, send again:
   succeeds, and the new KOT holds only the added item.
2. Same for a dine-in order on a table.
3. With two draft tabs open, switch between them, then update each:
   both succeed.
4. A printed invoice still returns "Invoice Already Billed" for that
   cashier (intended lock, unchanged).
5. Patch 04 default customer still behaves as described above.
6. A second cashier still cannot overwrite a table occupied by another
   cashier's unpaid order (intended lock, unchanged).
7. Expected side effect: the draft path now runs the concurrency check
   for every user, billing users included. If the order changes
   elsewhere while its tab is held, the next send fails with "Order has
   been modified". Fix: close that tab and reopen the order from Orders.

Deploy note: draft tabs held in a browser before this patch have no
stored timestamp and will hit the old error once. After deploying, close
open draft tabs or log out (logout clears the saved tabs).

Commit: `5e0f06808b136f89933771de7555d40d7b6ff985`

Depends on Patch 04: the patch file's context lines include Patch 04's
`getDefaultCustomer` calls, so apply it after 04.

Risk profile: high. `pos-store.ts` is actively edited upstream; on a
conflict, re-add `lastModifiedTime` next to every `originalCartHash`
line in the tab save/restore blocks and to the draft object built in
`Orders.tsx`.

### Patch 07 — Payment dialog discount: send a percentage, add a fixed-amount mode

> Superseded in `PaymentDialog.tsx` by Patch 54 (dialog rewritten for touch, no text inputs). Do not reapply this patch's PaymentDialog changes; its maths is kept in Patch 54.

Bug fix plus feature (PRD 7.5, ticket 05): the fix is sending the percentage;
the amount field is the amount entry the PRD asks for.

Files touched:
- `pos/src/components/PaymentDialog.tsx`
- `pos/src/pages/Orders.tsx` (passes `allowDiscount={!isMergedBill(...)}`)
- `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (keys
  `payment.discount_amount_placeholder`, `errors.discount_exceeds_total`)

What it does: upstream, the dialog took a percentage, converted it to an
amount for display, and sent that amount as `additionalDiscount` to
`ury.ury.doctype.ury_order.ury_order.make_invoice`, which applies it as
`additional_discount_percentage`. Seen live on 2026-10-15: a 250 MAD pizza
with 10% was collected at 225, but the POS Invoice got 25% off (187.5). The
patch keeps the displayed amount and sends the percentage instead. It also
adds an amount field under the percentage field: the cashier types either a
percentage or a MAD amount (at most the order total), applying one fills the
other with the equivalent, and the dialog always sends the percentage
(amount / total x 100, full precision), so make_invoice stays unchanged.
The discount section is hidden on merged bills: make_invoice applies the
percentage to the primary invoice only, while the dialog's total is the
combined one (already wrong upstream in percentage mode). The legacy Vue
client (`urypos/src/stores/recentOrder.js`) also sends a percentage, which
confirms what make_invoice expects.

Why it can't be done in `erp_restaurant`: the wrong value is computed and sent
by the browser. The server cannot tell an amount from a percentage in that
parameter. The cashier discount cap is enforced server-side in
`erp_restaurant` (`pos_invoice_discount.py`, POS Profile field
`custom_max_cashier_discount`), not here.

Preconditions: POS Profile "Enable Discount" on and "Apply Additional
Discount On" = Grand Total (ERPNext default). With Net Total and exclusive
taxes, the saved discount_amount is the typed amount divided by (1 + tax).

Acceptance criteria:
1. 250 MAD order, 10%: dialog shows 225, POS Invoice has
   additional_discount_percentage 10 and grand total 225.
2. Same order, 5 in the amount field: the percentage field shows 2, dialog
   shows 245, POS Invoice grand total 245 (discount amount 5).
3. Amount above the order total is refused in the dialog
   ("Discount cannot exceed the order total").
4. Merged bill: no discount section in the dialog.
5. Non-whole total, 15% of 33 MAD: dialog asks 29 (it rounds up when a
   discount applies, upstream behavior); record rounded_total, paid_amount
   and change_amount (up to 1 MAD of change is expected).
6. French and Arabic placeholders show; the two rows are labelled "%" and
   the currency symbol.

Manual test (cashier login, then manager login, POS Profile cap from
`erp_restaurant` set to 10%):
1. Cashier: 250 MAD order, 10%, pay 225. Desk: POS Invoice fields
   additional_discount_percentage, discount_amount, grand_total,
   rounded_total, paid_amount, change_amount.
2. Cashier: 250 MAD order, 5 in the amount field, pay 245. Same fields.
3. Cashier: 250 MAD order, 15%: payment refused with "Discount limit".
4. Manager: same order, 15%: accepted, grand total 212.5.
5. Cashier: 33 MAD order, 15%: as in criterion 5.
6. Merged bill: open its payment dialog, no discount section.

Depends on `erp_restaurant` commit with `pos_invoice_discount.py` for the cap
(steps 3 and 4).

Commit: `ea5b7449be9331e02e8c139d2378f4b3a92f7d61`

Risk profile: medium. PaymentDialog.tsx is a self-contained component but
actively edited upstream. On a conflict, keep: the amount field and
`handleApplyDiscountAmount`, `appliedPercent`, and
`additionalDiscount: appliedPercent`.

### Patch 08 — Takeaway order opens in Orders, already selected

Feature (PRD 7.6, ticket 06).

Files touched:
- `pos/src/components/OrderPanel.tsx`

What it does: upstream, confirming an order on the POS page clears the cart
and stays there; to take payment the cashier opens Orders, finds the order,
prints it and opens Payment. After this patch, when the order type is
Take Away and `sync_order` succeeds (new order or update of an existing
takeaway draft), the POS clears the Orders search, switches the status tab
to Draft (newest first), selects the saved POS Invoice and navigates to
`/orders`. The cashier then prints and pays there as before. Dine In,
Delivery, Phone In and Aggregators are unchanged. No new strings.

Why it can't be done in `erp_restaurant`: it is what the POS React app does
after a click (route and selected order are browser state). There is no
server hook or POS Profile setting that changes it. `sync_order` already
returns the saved invoice, so no backend change is needed.

Acceptance criteria:
1. New Take Away order, confirm: the POS shows Orders, tab Draft, with the
   new order selected (its items and total on the right). No search, no click.
2. Print, then Payment, pay: invoice paid as before (Patch 07 discount still works).
3. Dine In order, confirm: stays on the POS page as before.
4. A search typed earlier in Orders does not hide the new order.
5. Reopen a takeaway draft from Orders, edit, confirm: back in Orders with it selected.
6. 10 takeaway orders in a row: confirm to Orders screen in under 2 seconds
   each (record the times).

Manual test (cashier login, POS shift open):
1. Take Away, 1 x Test Cheeseburger, confirm: Orders, Draft tab, order selected.
2. Print, Payment, pay: POS Invoice paid, Recently Paid shows it.
3. Dine In order on a free table, confirm: stays on POS. Cancel it after.
4. In Orders, type a search, go back to POS, new Take Away order: it is selected.
5. Reopen a takeaway draft, add an item, confirm: Orders with it selected.
6. Ten takeaway orders in a row, time each; cancel the test invoices after.
7. Same flow in French and Arabic (RTL), no new strings expected.

Commit: `d3640cb1f7c7ff67f478213ded27f302adfde24c`

Risk profile: medium. OrderPanel.tsx is a high-risk file (actively edited
upstream, also changed by Patch 04), but this patch only adds a block after
the success toast in `handleSubmit`, two imports and `useNavigate`. On a
conflict, keep that block as is.

### Patch 09 — Payment dialog rounding follows the POS Profile (0.5 up or exact)

Bug fix plus feature (ticket 05, owner decision 2026-10-15).

Files touched:
- `pos/src/components/PaymentDialog.tsx`

What it does: upstream, the dialog rounds the amount to collect up to the
next whole MAD when a discount applies and to the nearest MAD otherwise,
while ERPNext rounds the saved invoice its own way (halves to even). Live
2026-10-15: 212.5 collected as 213, invoice rounded total 212, change 1.00
recorded but never given (ACC-PSINV-2026-00042, -00048). After this patch
the dialog reads the POS Profile checkbox `custom_round_to_half` through
`erp_restaurant.erp_restaurant.pos_rounding.get_pos_rounding`: on, the total
rounds up to the next 0.5 (324.28 -> 324.5); off, the exact total is asked.
The server applies the same rule in the POS Invoice class
(`erp_restaurant` `pos_rounding.py`, `override_doctype_class`), so the
amount asked equals the saved rounded total. A percentage discount is
rounded to whole cents before it is subtracted, as ERPNext does. The Pay
button waits for the setting. Merged bills keep upstream rounding on both
sides (dialog and server).
No new strings (the "Ajustement" line already exists).

Why it can't be done in `erp_restaurant`: the amount to collect and the
autofilled cash amount are computed in the browser. The server side of the
rule lives in `erp_restaurant`.

Acceptance criteria:
1. Checkbox off: 330 MAD order with 5.5 MAD discount asks 324.5, no
   Ajustement line; invoice grand total and rounded total 324.5, change 0.
2. Checkbox on: same order asks 324.5; a 250 MAD order with 15% asks 212.5
   (no Ajustement); 30 MAD with 2 MAD off (28) asks 28; 324.28 asks 324.5
   with "Ajustement +0.22". Invoice rounded total equals the amount asked,
   change 0 when paying exactly.
3. No discount, checkbox off: exact total asked; 30 MAD with 4.7% (28.59)
   asks 28.59 and is accepted (not refused as partial payment).
4. Merged bill: unchanged from upstream.
5. Split bill with a non-whole total: each part pays its asked total.
6. Return of a rounded invoice: refund equals the original rounded total.

Depends on `erp_restaurant` `pos_rounding.py` and the POS Profile field
`custom_round_to_half` (migrate). Without them the setting reads as off.

Commit: `45aaa51fd06e4ad746d07f372279bd1628cd6807`

Risk profile: medium. Same self-contained dialog as Patch 07. It relies on
`make_invoice` (merged-bill payment split) and `ury_pos_invoice.py` (split
bill payments) reading `rounded_total` after ERPNext's totals, which the
`erp_restaurant` class override keeps consistent. On a conflict, keep
`roundToHalf`, the `finalTotal` rule, the cents rounding of the percentage
discount and the Pay button wait.

### Patch 10 — Kitchen tickets printed from the POS through QZ Tray, printer choice

Feature (PRD 7.4, ticket 04).

Files touched:
- `packages/core/src/print/qz.ts` (`printWithQz` takes an optional printer name)
- `pos/src/lib/print.ts` (bill uses `custom_bill_printer`; new `printKitchenTickets`)
- `pos/src/lib/pos-profile-api.ts` (types for the erp_restaurant fields)
- `pos/src/components/OrderPanel.tsx` (auto print after a successful `sync_order`)
- `pos/src/components/OrderActionsMenu.tsx`, `pos/src/pages/Orders.tsx`
  ("Reprint kitchen ticket" action; auto print after a successful
  `cancel_order`, ticket 37)
- `pos/src/components/SelfOrderListener.tsx` (after Valider on a QR table order) and
  `pos/src/components/PaymentDialog.tsx` (after paying a QR pickup order), `pos/src/pages/Orders.tsx`
  and `pos/src/lib/print.ts` (`printQrPickupKitchenTicket`, after printing a QR pickup order's
  bill): ticket 40, Patch 56
- `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (`kitchen.*` keys)

What it does: URY creates URY KOTs in `sync_order` (`kot_execute`: new
items, added items, cancelled items) and prints them only from the server
(`print_by_server`), which a cloud server cannot do for a printer in the
restaurant (and failures are swallowed by `except: pass`). After this patch,
when POS Profile "Auto-print Kitchen Ticket" is on and QZ Print is on, the
POS asks `erp_restaurant.erp_restaurant.api.kitchen_print.get_kitchen_tickets`
for the order's unprinted KOTs rendered with the "Kitchen Ticket" format,
prints each through QZ Tray on "Kitchen Printer" (empty = the PC's default),
then calls `mark_kitchen_tickets_printed`. It runs in the background: the
cashier is not blocked, a failure shows a toast and leaves the KOT unprinted.
Orders gets "Reprint kitchen ticket" (all KOTs of the order, marked REPRINT on
paper). Cancelling a whole order from Orders (ticket 37): `cancel_order`
creates a "Cancelled" KOT (URY `cancel_kot`) that nothing printed; with
auto-print on, the POS now prints it the same way, in the background, right
after the cancel succeeds. A cancel ticket also prints for an order whose
earlier tickets never printed (accepted). Bills printed through QZ now go to
"Bill Printer" (empty = default).
`printWithQz` without a printer name behaves as upstream. The `qz.ts` change
lives in `@ury/core`, so it also reaches the management frontend (same
behavior there; rebuild both apps). `loadQzPrinter` now shares one pending
connect, because the background kitchen print and a bill print can start
together and QZ refuses a second connect while one is pending. A printer name
matches the first installed printer whose name contains it: enter the full
name.

Known gap: the captain (waiter) app (`pos/src/captain/pages/CaptainOrder.tsx`)
also calls `sync_order` and does not auto-print. Its KOTs stay unprinted and
print, late and labelled by their type, on the next cashier send of the same
order, or from Reprint. Fine for counter-only fast food; revisit if a client
uses waiter tablets. Closed 2026-11-17 by Patch 69 (ticket 93).

Why it can't be done in `erp_restaurant`: only the browser on the cashier PC
can reach QZ Tray and the local printers. The fields, the print format, the
rendering and the printed state are in `erp_restaurant` (custom fields on POS
Profile and `URY KOT.custom_kitchen_printed_on`).

Preconditions: QZ Print and QZ Host set on the POS Profile, QZ Tray running
and trusting the site certificate on the cashier PC, URY KOT naming series and
a URY Production Unit configured (URY requires them to create KOTs), no
printer rows with "KOT print" on the Production Unit, Room or POS Profile
(URY would still try `print_by_server` and could print twice), and
`erp_restaurant` migrated (fields and "Kitchen Ticket" format). Every edit to
`kitchen_ticket.json` must bump its `modified` date, or migrate skips it.

Acceptance criteria:
1. Takeaway order with a note on one line, confirm: a kitchen ticket prints
   within a few seconds with order number, "Take Away", items, quantities,
   the note and the time.
2. Add an item to the order and confirm: one ticket "ADDED ITEMS" with only
   the new item.
3. Remove an item (as a user allowed to): a "CANCELLED" ticket for it.
4. Orders, Reprint kitchen ticket: every ticket of the order prints again,
   marked REPRINT.
5. Printer off or wrong name: a "Kitchen ticket not printed" toast, the order
   is still saved, Reprint prints it once the printer is back.
6. Auto-print off: nothing prints automatically; Reprint still works.
7. Bill print goes to "Bill Printer" when set.
8. French and Arabic: menu label and toasts; Arabic ticket right to left.
9. Bill print and kitchen auto print right after each other (takeaway: confirm,
   then Print at once in Orders): both print, no QZ connection error.
10. Cancel a whole order (draft or paid) from Orders with auto-print on: a
    "CANCELLED" ticket with every item as -qty prints; auto-print off: nothing
    prints; printer off: order still cancelled, print error toast (ticket 37).

Commit: `a8489c4fcb58d1002a139de3e1496fd50f6ad8f8`, `b3022ee2` (cancel ticket, ticket 37;
its Orders.tsx diff is appended to the patch file)

Risk profile: medium. Small additions in OrderPanel.tsx (high-risk file,
also changed by Patches 04 and 08) and Orders.tsx; the shared `qz.ts`
change is backward compatible. On a conflict, keep the Patch 10 block after
the Patch 08 `savedName` line, `printKitchenTickets` and the `printerName`
argument. In `handleCancelOrder` (Orders.tsx) keep `invoiceId` captured before
`clearSelectedOrder()` and the print block after the success toast.

### Patch 11 — Close Shift accepts an all-zero shift with no activity

Bug fix (ticket 15, bug 3).

Files touched:
- `pos/src/components/POSClosingDialog.tsx`

What it does: upstream, the Close Shift dialog refuses any close whose
counted total is 0 ("Total closing amount can't be zero"), so a shift with
no opening cash and no sales can never be closed from the POS. The open
shift then blocks stock counts on its warehouse (`erp_restaurant`
stock_adjustments rule). After this patch the all-zero block applies only
when a row has an opening amount or expected sales; with every opening and
expected amount at 0, counting 0 everywhere is accepted. Every row must
still be entered (unchanged), and the confirmation step is unchanged.
No new strings.

Why it can't be done in `erp_restaurant`: the check exists only in the
browser dialog; the server already accepts an all-zero POS Closing Entry
(closing from the desk works). No server hook can lift a browser check.

Acceptance criteria:
1. Open a shift with 0 opening cash, make no sale, Close Shift, enter 0 in
   every row: the closing is created and submitted, no error.
2. Shift opened with 20 MAD and no sales, all rows 0: still refused with
   "Total closing amount can't be zero". Same for a shift with sales.
3. Normal close with amounts: unchanged.
4. A row left untouched: still refused (missing rows message).
5. French and Arabic: dialog unchanged, no new text.

Known limit: the dialog's expected amounts can show 0 when the device clock
is not on Casablanca time (see docs/feature-status.md); such a shift with
no opening cash could then be closed at 0. The server recomputes expected
amounts on save (`erp_restaurant` pos_closing_hooks), so the difference
still shows in the closing and the Daily Closing when there were sales.
Second case: the dialog reads opening amounts from the POS Opening Entry
(`balance_details`); a closing was once seen with opening 0 although the
opening had 20 (docs/feature-status.md). If the dialog ever reads 0 opening
cash for a shift with no sales, it now accepts a 0 close with no warning,
and the server does not recompute anything when there are no invoices.

Commit: `85f565f130f2a7932249274da98af7e199230164`

Risk profile: low. Two lines in the dialog validation memo. On a conflict,
keep the `hasActivity` condition on the all-zero block.

### Patch 12 — Open Shift with 0 opening cash on the first click

Change (ticket 15, owner request 2026-10-19).

Files touched:
- `pos/src/components/POSOpeningScreen.tsx`

What it does: upstream, opening a shift with 0 on every payment mode shows
a warning ("You're opening with 0 across all payment modes") and needs a
second tap on "Confirm & Open". Small fast-food shifts often start with no
cash float, so the warning is removed: the shift opens on the first tap.
The warning text and the alternative button label stay in the locales and
in the component (now never shown), so the diff stays small.
No new strings.

Why it can't be done in `erp_restaurant`: the warning is a browser-only
step in the opening screen; the server accepts a 0 opening.

Acceptance criteria:
1. Open Shift with 0 on every mode: the shift opens on the first tap, no
   warning.
2. Open Shift with an amount: unchanged.
3. French and Arabic: screen unchanged.

Commit: `c87750920be2ed13b4fb1b3d29519fdce21a8515`

Risk profile: low. One removed early return in `handleSubmit`. On a
conflict, drop upstream's zero-balance early return again.

### Patch 13 — Cleaner error toasts (no side notices, no URY wrapper duplicate)

Bug fix (owner request 2026-10-19, out-of-stock order).

Files touched:
- `packages/core/src/frappe/errors.ts` (`parseFrappeError`)

What it does: the POS toast joins every server message of a failed call.
Adding a meal whose ingredients are short showed three: an "Item Price
added" alert from ERPNext (rolled back anyway), ERPNext's stock error, and
URY's copy of it ("Error while updating order: <same error>", from
`sync_order`; `make_invoice` does the same with "Error while settling
order:"). After this patch the parser skips alert messages, strips those two
URY prefixes, and drops a message identical to one already kept. With
`erp_restaurant` `pos_stock_message.py` (short translated stock message),
the toast is one line: "Stock insuffisant pour Salad (manque Tomato,
Avocado). Modifiez la commande ou mettez à jour le stock."
Shared code, but only the POS calls `parseFrappeError` (OrderPanel,
PaymentDialog, Orders, POSOpeningScreen, POSOpeningProvider); the
management frontend does not. Rebuild pos. No new strings.

Why it can't be done in `erp_restaurant`: the messages are joined in the
browser. The backend alternative was wrapping URY's `sync_order` and
`make_invoice` endpoints to rewrite the message log, a larger and riskier
override of the two busiest POS calls. The message text itself is in
`erp_restaurant`.

Acceptance criteria:
Setup: POS Profile "Validate Stock on Save" on, a Test meal whose recipe
has an ingredient with 0 stock. The server text follows the cashier's User
language, not the POS language toggle.

1. Add that meal and send the order: one toast line naming the meal and the
   missing ingredients; no "Error while updating order", no "Item Price
   added".
2. Same order paid with "Validate Stock on Save" off: the payment is refused
   with the same one-line toast.
3. Another error (e.g. "Order has been modified" from a stale tab): its
   message shows once, without URY's prefix or side notices.
4. Cashier user in French, then Arabic: same single line, translated;
   Arabic right to left.

Commit: `fd1b039a610603cd64e45f18525f5f0044f5bfe4`

Risk profile: low. A few lines in the parser. Messages are deduplicated on
their text without the title (localized titles such as "رسالة" are not
filtered). On a conflict, keep the alert
skip, the prefix strip and the duplicate check.

### Patch 14 — Null check before the legacy POS quantity observer

Bug fix (ticket 15, bug 2; PRD known bug 2).

Files touched:
- `ury/public/js/restrict_qty_edit_pos.js`

What it does: URY loads this script on every desk page
(`app_include_js`). On POS Invoice onload, with POS Profile "Remove Items"
off, it attaches a MutationObserver to `.item-details-container`, which
exists only on the legacy point-of-sale page. On the desk POS Invoice form
the element is missing and `observe(null)` throws a TypeError in the
console. After this patch the script stops when the element is missing; the
legacy POS page behaves as before. Cosmetic, unrelated to save errors.

Why it can't be done in `erp_restaurant`: the script is URY's own desk
include; another app cannot remove or wrap it.

Acceptance criteria:
1. POS Profile "Remove Items" off: open a POS Invoice in the desk; no
   "parameter 1 is not of type 'Node'" error in the browser console.
2. Legacy point-of-sale page, if used: qty, UOM and warehouse locks on a
   printed table order behave as before.

Commit: `83acdddeeb5ed4db1aee8891b50054f07d16ae39`

Risk profile: low. Static desk JS served from the app's public folder; no
build step, clear-cache and a hard refresh. On a conflict, keep the null
check.

### Patch 15 — Desk logo everywhere (favicon and in-app logos)

Feature (backlog B3, owner request 2026-10-19). Replaces the image-file
approach of Patch 01 for logos and favicons.

Files touched:
- `pos/index.html`, `frontend/index.html`, `mosaic/index.html` (favicon and
  `window.app_logo_url`, both rendered by Jinja on the server),
  `self-order/index.html` (favicon only; customer QR ordering at /order)
- `ury/hooks.py` (`add_to_apps_screen` logo: the /apps tile and desk app
  switcher, via `erp_restaurant` `branding.desk_logo`, a redirect to the desk
  logo; backend change, restart)
- `pos/src/components/Header.tsx` (header logo, text "POS" when none; an
  addition at the owner's request: upstream at 71b59ed already showed the
  text "POS" with no image)
- `pos/src/pages/Dashboard.tsx` (desk logo instead of the HUF mark in
  "Shift brief"; `HufLogo.tsx` is now unused but kept)
- `frontend/src/components/layout/Header.tsx`,
  `frontend/src/components/setup/WizardLayout.tsx`,
  `frontend/src/pages/Dashboard/KPIGrid.tsx` (management app logos)
- `mosaic/src/components/Header.vue` (kitchen screen logo)

What it does: the site's desk logo (Website Settings "App Logo", else Navbar
Settings "Application Logo", else the app_logo_url hooks, Frappe's logo on
this site) becomes the favicon and the logo of the POS,
the management app (/ury) and the kitchen screen (/mosaic). The HTML entry
files are Frappe www templates: `{{ favicon }}` and `{{ app_logo_url }}` come
from `erp_restaurant` `branding.py` (`update_website_context` hook), which
also sets the desk splash image. Changing the desk logo changes every page;
no image file is edited. Vite keeps the Jinja tags unchanged in the build.
The images replaced by Patch 01 (`ury_pos.png`, `photo_2026-08-19_...jpg`,
`mosaic.jpg`, `URY-bg.png`) are no longer referenced by these screens.
No new strings.

Why it can't be done in `erp_restaurant`: the favicons are hardcoded in the
URY HTML entries and the logos are imported image files in the React and
Vue sources. The logo value itself comes from `erp_restaurant`.

Depends on `erp_restaurant` `branding.py` and its hook. Without it,
`{{ favicon }}` falls back to Frappe's icon or Website Settings, and
`window.app_logo_url` is empty (POS header shows "POS", other logos empty).

Acceptance criteria:
1. Desk logo set (Navbar Settings or Website Settings, public file): the
   desk tab icon, the desk loading splash, /login, /pos, /ury, /mosaic and
   /admin tab icons show the desk logo.
2. /pos header and dashboard "Shift brief" show the desk logo; no HUF mark.
3. /ury header, setup wizard header and the POS / MOSAIC link cards show the
   desk logo.
4. /mosaic header shows the desk logo.
5. Change the desk logo, clear cache, hard-refresh: every page follows.
6. Arabic: POS header logo in place in right-to-left.
7. /apps (and the desk app switcher): the URY tile shows the desk logo.
8. /order (if used): tab icon is the desk logo.
Manual test steps: `../tasks/backlog-replace-logo.md`.

Not covered (text, not logos): tab titles "URY POS" (pos) and "URY"
(frontend) (done in Patch 52), the /apps tile title "URY" and `app_icon_title`, the legacy
/urypos page favicon (legacy app, not built here), print formats and locale
strings containing "URY".

Build: pos, frontend, mosaic and self-order must each be rebuilt (`yarn
build` at the repo root builds all). `ury/www/mosaic.html` and
`ury/www/order.html` are generated by those builds, so /mosaic and /order
change only once rebuilt. The server deploy rebuilds what `POS_BUILD_CMD`
in deploy.conf runs (Unknown whether it includes frontend, mosaic and
self-order). Mosaic and self-order were not built locally (no
node_modules). /mosaic has no page module, so Frappe may cache its HTML:
clear-cache after a logo change.

Commit: `4e385ef00929c9d2cddb83f0a00e11c6d126f5a5`

Risk profile: low to medium. `pos/src/components/Header.tsx` is a
conflict-prone file; on a conflict, keep the conditional logo block. HTML
entry conflicts: keep the two Jinja lines.

### Patch 16 — Money icon and site currency instead of the rupee

Bug fix (backlog B4, owner request 2026-10-19). Completes Patch 05.

Files touched:
- 13 management report pages under `frontend/src/pages/Reports/` and
  `frontend/src/pages/Reports/reportsRegistry.ts` (lucide `IndianRupee` ->
  `Banknote`)
- `frontend/src/utils/format.ts`, `packages/core/src/format.ts`
  (`formatCurrency`, `formatCompactCurrency`)
- `ury/ury/doctype/ury_order/ury_order.js` (desk URY Order menu card)

What it does: the report stat cards and the "Daily P&L" menu entry show a
banknote icon instead of the rupee icon. The currency formatters fell back
to "₹" when the browser had no cached `currencySymbol` (the POS caches it;
the management app at /ury often opens without it); they now fall back to
the site's default currency (`frappe.boot.sysdefaults.currency`, e.g. MAD),
or nothing. Amounts no longer use Indian digit grouping (`en-IN`,
1,00,000) but the browser's locale. The desk URY Order item cards show the
site currency instead of "₹". No new strings.

Why it can't be done in `erp_restaurant`: icons and the fallback symbol are
hardcoded in the URY frontend sources and a URY doctype script.

Acceptance criteria:
1. /ury Reports: no rupee icon on any report card or in the reports menu;
   a banknote icon instead.
2. /ury in a fresh browser (no POS opened): amounts show the site currency
   (MAD), not "₹", with normal grouping (100,000 or 100 000).
3. /pos amounts unchanged (currency from the POS store).
4. Desk URY Order form item cards: "MAD <rate>".

Not covered: `formatCompactCurrency` still uses Indian units (L for lakh,
Cr for crore) on chart axes; a code comment in
`ury/ury/report_api/sales.py` mentions ₹ (not shown).

Build: frontend and pos (shared format.ts). The server deploy builds pos
only; run `yarn build` in apps/ury for frontend. The desk JS needs no build
(restart / clear-cache).

Commit: `1194e3d5c2a62c5f6c42c0f80855378f38f6da9a`

Risk profile: low. Identifier swap and fallback values. On a conflict, keep
`Banknote` and the `sysdefaults.currency` fallback.

### Patch 17 — No hardcoded English in the POS and waiter screens

Bug fix (backlog B1, owner request 2026-10-19).

Files touched:
- `pos/src/captain/components/CaptainActionsMenu.tsx`, `CaptainMenu.tsx`,
  `CaptainOrderLine.tsx`, `CaptainRouteGuard.tsx`,
  `pos/src/captain/pages/CaptainOrder.tsx`, `CaptainTables.tsx` (waiter app)
- `pos/src/components/AuthGuard.tsx`, `LayoutView.tsx`, `OrderTabs.tsx`,
  `pos/src/pages/Dashboard.tsx`, `Orders.tsx`, `Table.tsx`
- `pos/src/lib/customer-api.ts`, `invoice-api.ts`, `print.ts` (error texts
  shown in toasts)
- `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (58 new keys in
  `common`, `captain`, `errors`, `tables`, `auth`, `orders`, `kitchen`;
  existing keys reused where the text already existed; French calls the
  waiter "capitaine", as the existing keys do)

What it does: about 85 user-facing texts were written in English in the
source (toasts, titles, tooltips, empty states, error messages from the API
helpers), so they stayed English in French and Arabic. They now go through
`t()` with en/fr/ar entries (including loading spinners, empty states,
"Refresh", "Back to tables"). Developer-only messages (socket setup) stay
English. The audit found no missing keys in the existing locale files.
Known remainder: English fallback error strings in `pos/src/store/pos-store.ts`
and `store/slices/orders-slice.ts` (shown only when the server sends no
message), left to keep this patch out of those high-risk files.

Why it can't be done in `erp_restaurant`: the texts are compiled into the
POS bundle; there is no runtime override point for them.

Acceptance criteria:
1. POS in French and in Arabic: Tables page print toasts, order tabs and zoom
   tooltips, Orders action labels, access/permission screens show the
   language, no English.
2. Waiter app (/pos captain screens) in French and Arabic: titles, toasts,
   "Pax", "Total", search placeholder, empty states translated.
3. English unchanged.

Commit: `bc2e2888d1f798acfdb0b7d125b16fbe3342ebba`

Risk profile: medium. Many small edits across files that upstream edits
(CaptainOrder, Orders); on a conflict, keep the `t('...')` calls and the
keys. JSON files keep their indentation (2 spaces en/fr, 4 spaces ar).

### Patch 18 — URY server messages translatable

Bug fix (backlog B1, owner request 2026-10-19).

Files touched: 20 backend files under `ury/` (`ury_pos/api.py`,
`ury/doctype/ury_order/ury_order.py`, `ury/hooks/*`, `ury/api/*`,
`ury/report_api/*`, `ury/doctype/sub_pos_closing`, `ury_daily_p_and_l`);
`setup/demo.py` and tests untouched.

What it does: 69 `frappe.throw` / `frappe.msgprint` messages (plus two
`title=` values and the "Removed items / Modified quantities" details of the
printed-invoice check) were plain or
f-strings, so Frappe could not translate them. They are wrapped in `_()`:
`f"Table {x} is occupied"` becomes `_("Table {0} is occupied").format(x)`,
`"..." % x` and `"..." + x` likewise; `from frappe import _` added where
missing. Done by an AST rewrite, every file compiled. The two wrappers
"Error while updating order: {e}" and "Error while settling order: {e}" stay
English on purpose: Patch 13 strips exactly that prefix in the POS toast.
URY ships no translations; the fr/ar texts for all 179 URY server messages
(these and the ones already wrapped) live in `erp_restaurant`
`translations/fr.csv` and `ar.csv` (Frappe merges every app's translations),
so this patch must be deployed with that erp_restaurant commit. Frappe's
`_()` strips the message before the lookup, so csv keys are stored stripped.
Side effect: generic texts there ("Not permitted", "Setup failed"...) also
replace ERPNext's own fr/ar wording for the same English text.

Why it can't be done in `erp_restaurant`: a message not passed through `_()`
cannot be translated by any app; the translations themselves are in
`erp_restaurant`.

Acceptance criteria:
1. Cashier user in French: a dine-in order on a table that already has an
   unpaid order -> "La table X a déjà une facture en cours"; paying a table
   order before printing -> "L'impression de l'addition est obligatoire...".
2. Same in Arabic.
3. "Error while updating order:" prefix still removed by the POS toast.

Commit: `da8ff0faa344323c4d919524599c32b4348334d8`

Risk profile: medium. One-line changes spread over ury_order.py and api.py,
which upstream edits often; on a conflict, re-wrap the message in `_()`.
Backend only: restart, no build; translations need a clear-cache.

### Patch 19 — Payment amount replaced on typing, no unfinished Shift Brief

> Superseded in `PaymentDialog.tsx` by Patch 54 (dialog rewritten for touch, no text inputs). Do not reapply this patch's PaymentDialog changes; its maths is kept in Patch 54.

Bug fix (browser audit 2026-10-19, findings 6, 16 and 30).

Files touched:
- `pos/src/components/PaymentDialog.tsx`
- `pos/src/pages/Dashboard.tsx`

What it does: clicking an empty payment field prefills the remaining amount
(upstream); the cursor sat after it, so typing the tendered cash 100 gave
68100 and a change of 68 032. The prefilled amount is now selected, so typing
replaces it. The success toast shows the order total instead of the cash
tendered. The POS dashboard no longer shows the "Shift Brief" panel ("AI-written
shift summaries are not yet connected... HUF's shift observations"), an
unfinished upstream feature naming another product; the desk logo Patch 15
put in that panel goes with it. No new strings.

Why it can't be done in `erp_restaurant`: input behaviour and the panel are
in the POS bundle.

Acceptance criteria:
1. Payment of a 68 order: click Cash, type 100: field shows 100, change 32.
2. Toast after payment shows 68, not 100.
3. POS dashboard: no Shift Brief panel; notifications panel unchanged.

Risk profile: low. On a conflict in Dashboard.tsx keep the panel removed; in
PaymentDialog.tsx keep the `select()` in the payment input's onFocus.

### Patch 20 — /ury translations on whole words only

Bug fix (browser audit 2026-10-19, finding 11).

Files touched: `frontend/src/i18n.ts`

What it does: the management app (/ury) translates the page text with a
dictionary. When a text was not a key, every key found anywhere inside it was
replaced, inside words too: "Total" became "Autal" (To -> Au), "Cancelled"
became "Annulerled", "Tables" became "الطاولةS". Keys are now replaced only as
whole words (Unicode letters and digits around them block a match), with one
precompiled pattern per language. Added fr/ar for the labels the audit found
in English (dashboard cards, Live POS Transactions, statuses, report columns,
Users form). Many report labels remain English (not in the dictionary): they
stay English rather than half-translated.

Why it can't be done in `erp_restaurant`: the dictionary and the translation
code are compiled into the /ury bundle.

Acceptance criteria:
1. /ury in French: "Total général", "Total des factures", "Annulée par",
   "Exporter en CSV"; no "Autal", "Autes", "Annulerled", "Exporterer".
2. /ury in Arabic: no Latin letters glued to Arabic words ("الطاولةS").
3. English unchanged.

Build: frontend only. The server deploy does not build it: run
`cd apps/ury/frontend && yarn build` on the server after pulling.

Risk profile: low. On a conflict keep `phrasePattern` and the whole-word
replace; new upstream keys go in the same maps.

### Patch 21 — Bill printed in the cashier's language

Bug fix (browser retest 2026-10-20, finding F9).

Files touched: `pos/src/lib/print.ts`

What it does: the browser print of a bill (no QZ, no network printer) opened
`/printview?...&format=${format}&_lang=en`: always English, and `format=null`
(ERPNext's generic POS Invoice form) when the POS Profile had no print format.
The URL is now built with `URLSearchParams`, `_lang` is the POS language
(`getActiveLanguage()`), and `format` is sent only when the profile has one.

Why it can't be done in `erp_restaurant`: the URL is built in the POS bundle.

Acceptance criteria:
1. Cashier in French: Print bill opens the profile's format ("Restaurant
   Receipt") in French; in Arabic, in Arabic.
2. A profile without print format opens ERPNext's default format, without
   "format=null" in the URL.

Risk profile: low. On a conflict keep the `URLSearchParams` block.

### Patch 22 — Fresh POS Profile on load, waiter app and closing texts translated

Bug fix (browser retest 2026-10-20, findings R3 and R5).

Files touched:
- `pos/src/components/AuthGuard.tsx`
- `pos/src/captain/pages/CaptainOrder.tsx`, `captain/components/CaptainActionsMenu.tsx`,
  `CaptainMenu.tsx`, `CaptainTableCard.tsx`
- `pos/src/components/ClosingPaymentTable.tsx`, `TableCard.tsx`, `pos/src/pages/Orders.tsx`
- `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (27 new keys in `captain`,
  `pos_closing`, `tables`, `orders`; existing keys reused: `common.all`,
  `tables.transfer_table`, `tables.occupied`, `order.print`, `order_types.take_away`)

What it does: the POS kept the POS Profile in the tab's sessionStorage and read
it from there even after a reload, so an open till printed with an old print
format (no format = ERPNext's generic form). The profile is now fetched from the
server on every page load (the copy still serves the rest of the session). The
waiter app texts Patch 17 missed (toasts "Order sent to kitchen.", "New order",
"Send Order", "Already Ordered", "New / Changed", table status "Mine / Free /
Billed", actions menu, "All") and the POS texts "Qty:", closing table headers
and table card "Take away / Preview / Print" go through `t()`.

Why it can't be done in `erp_restaurant`: POS bundle code and texts.

Acceptance criteria:
1. Change the POS Profile print format, reload the open POS tab: Print uses the new format.
2. Waiter app in French and Arabic: no English in the order screen, table cards
   and toasts.
3. Close Shift table headers and table cards in French and Arabic.

Not covered: dates in the POS use the browser's English format ("Oct 20, 1:04 PM").

Risk profile: low to medium (CaptainOrder.tsx is edited upstream). On a conflict
keep the `t('...')` calls and `fetchPosProfile(true)`.

### Patch 23 — Cash amount replaced on the first keystroke, waiter no-shift message, wide waiter layout

> Superseded in `PaymentDialog.tsx` by Patch 54 (dialog rewritten for touch, no text inputs). Do not reapply this patch's PaymentDialog changes; its maths is kept in Patch 54.

Bug fix (browser retest 3, 2026-10-20, findings N1 and N3) and owner layout change.

Files touched:
- `pos/src/components/PaymentDialog.tsx`
- `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (`pos_opening.no_permission` reworded)
- `pos/src/captain/pages/CaptainOrder.tsx` (owner change)

What it does:
- Patch 19 selected the prefilled payment amount one frame after focus; typing at
  once still appended (38 + "50" = 3850). The field now remembers that it was
  prefilled and the first typed character replaces the amount (a delete clears
  it), whatever the selection timing. The selection is kept for the visual cue.
- A waiter opening the POS with no open shift saw "You don't have permission to
  open a session": the text now says no shift is open and asks the cashier or
  manager to open the till (same key for any user who cannot open a shift).
- Waiter order screen on wide screens (lg): the total and Send/Update Order bar
  stays at the bottom (sticky) instead of scrolling away, on a white card with a
  top border (owner change).

Why it can't be done in `erp_restaurant`: POS bundle code and texts.

Acceptance criteria:
1. Payment of 38: tap Espèces and type 50 at once: 50, change 12. Same for 100 on 68.
2. Waiter, no shift open: the French message asks the cashier to open the till.
3. Waiter order screen at 1024 px and wider: total and Send Order always visible.

Risk profile: low. On a conflict keep `prefilledId` and `handlePaymentInputChange`.

### Patch 24 — Customer self-ordering app in French and Arabic

Feature (owner request 2026-10-20). URY's customer app (`/order`, QR at the
table, pickup, kiosk, table tablet) had every text hardcoded in English and no
translation support.

Files touched:
- `self-order/src/i18n.tsx` (new: en/fr/ar texts, language provider, FR / ع / EN switch)
- `self-order/src/main.tsx`, `App.tsx`, `hooks/useOrderingSession.ts`,
  `hooks/useDeviceBootstrap.ts`, `lib/api.ts`
- `self-order/src/layouts/MobileQRLayout.tsx`, `TabletLayout.tsx`,
  `LandscapeKioskLayout.tsx`, `PortraitKioskLayout.tsx`,
  `PortableTabletAssignment.tsx`, `shared/CartPanel.tsx`, `shared/MenuGrid.tsx`
- `ury/www/order.py` (boot `restaurant_lang`)

What it does: about 55 texts go through `t()` (en, fr, ar). Language: the
customer's choice (localStorage `ury_order_lang`), else the restaurant's
default language (System Settings, sent in the page boot as `restaurant_lang`
by `www/order.py`), else English. A FR / ع / EN switch sits in each header;
Arabic sets `dir="rtl"` (left/right classes changed to start/end). Every API
call sends `_lang`, so server messages (already translated in erp_restaurant's
fr/ar csv) come in the page's language. Order lines and totals now use the
currency formatter like the cart.

Why it can't be done in `erp_restaurant`: the texts are compiled into the
self-order bundle; the page boot is built by URY's `www/order.py`.

Acceptance criteria:
1. Restaurant default language French, phone never used the page: a scanned
   table code opens the menu in French ("Commander", "Votre commande", "Total").
2. Switch to ع: right to left, Arabic texts; the choice stays after a reload.
3. A refused action (for example ordering disabled) shows the server message
   in the page's language.

Build: self-order only, not built by the deploy: `cd apps/ury/self-order && yarn build`
on the server; `www/order.py` needs the normal restart.

Risk profile: medium on update (texts spread over the layouts upstream edits).
On a conflict keep the `t('...')` calls; new upstream texts need keys in `i18n.tsx`.

### Patch 25 — Sold-out meals greyed in the POS and the waiter app

Since Patch 84 (ticket 119) a sold-out card can be tapped again: a window names the missing ingredients and the staff may order it anyway.

Feature (owner request 2026-10-20).

Files touched:
- `pos/src/store/pos-store.ts` (menu rows keep `portions_left` / `sold_out`; `fetchMenuItems(silent)`)
- `pos/src/hooks/useMenuStockRefresh.ts` (new: background menu refresh every 45 s and on focus)
- `pos/src/components/MenuCard.tsx`, `MenuList.tsx`, `captain/components/CaptainMenu.tsx`
- `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (`menu.sold_out`, `menu.portions_left`,
  `captain.browse_only`)

What it does: erp_restaurant adds `custom_portions_left` and `custom_sold_out` to
every row of URY's `getRestaurantMenu` (stock of the recipe ingredients minus the
shift's unclosed sales, `menu_availability.py`). The POS and the waiter app grey
out a sold-out meal (not tappable, red "Épuisé" badge) and show "Plus que N" at 3
portions or fewer. The menu reloads silently every 45 s and when the window gets
focus, so a meal that runs out during the shift greys out without a reload. The
payment check stays as the last guard. Also translated the waiter app's "browse
only" notice (English left by Patch 17).

Why it can't be done in `erp_restaurant`: the menu cards and the refresh are in
the POS bundle; the availability itself is computed in `erp_restaurant`.

Acceptance criteria:
1. A meal whose ingredient is at 0 (after the shift's sales) is greyed with "Épuisé"
   in the POS and the waiter app and cannot be added.
2. With 2 portions left: "Plus que 2"; after selling them the card greys out within
   about 45 s without reloading.
3. A delivery recorded in /admin makes the meal available again on the next refresh.

Commit: `ebe131d444aa3ffd9d86f1c7a9aa0befed59b278` (with erp_restaurant 47b1f9d). Owner test passed 2026-10-20.

Risk profile: medium (pos-store.ts is high-risk). On a conflict keep the two
mapped fields, the `silent` parameter and the MenuCard props.

Fix 2026-10-22 (e2e test): the background refresh skips aggregator orders; it replaced
the platform's menu and prices with the restaurant menu after the first item was added.

### Patch 26 — Kitchen screen (Mosaic) in the restaurant's language, "Kitchen" title

Feature (owner request 2026-10-20).

Files touched:
- `mosaic/src/i18n.js` (new: en/fr/ar texts, `t()`, KOT type labels, document lang/dir)
- `mosaic/src/main.js` (`$t`, `$kotType` on every template)
- `mosaic/src/components/Header.vue`, `kot.vue`, `production/ProductionCard.vue`,
  `production/ProductionDashboard.vue`, `mosaic/src/views/Login.vue`
- `mosaic/index.html` (`window.restaurant_lang`)

What it does: Mosaic had every text in English. All texts (header menu,
dashboard, production unit cards, order cards, Serve / Confirm, cancelled
types, delayed-order banner, online / offline messages, login) now come from
`i18n.js` in English, French or Arabic, in the restaurant's default language
(System Settings), which erp_restaurant's `update_website_context`
(branding.py) puts on the page as `restaurant_lang`. Arabic sets `dir="rtl"`.
The header's logo link (Patch 15's desk logo, too big there) is replaced by the
word "Kitchen" / "Cuisine" / "المطبخ". URY's stored values ("Takeaway",
"Cancelled") are unchanged; only their display is translated.

Why it can't be done in `erp_restaurant`: the texts are compiled into the Mosaic
bundle; the language itself comes from `erp_restaurant`.

Acceptance criteria:
1. Restaurant default language French: /mosaic shows "Cuisine", the unit cards
   ("Poste de production", "En cours", "Servies"), order cards ("Table", "À
   emporter", "Commande", "Servir") in French.
2. Arabic default language: right to left, Arabic texts.
3. Serving and confirming an order still work.

Build: Mosaic is not built by the deploy and its build reads the bench's
`sites/common_site_config.json` (server only): on the server run
`cd apps/ury/mosaic && yarn install && yarn build`. Checked locally by compiling
every component with `@vue/compiler-sfc` (the full build needs the bench file).

Risk profile: low to medium (kot.vue is long and edited upstream). On a conflict
keep the `$t(...)` calls; stored values must stay English.

### Patch 27 — Close Shift expected cash includes the opening float

Bug fix (owner report 2026-10-20).

Files touched: `pos/src/components/POSClosingDialog.tsx` (`buildRows`)

What it does: URY's Close Shift table showed "Expected" as the shift's takings
only, without the opening amount: a shift opened with 10, no sale, counted 10,
showed a +10 difference (and was saved that way, since the erp_restaurant
closing hook only recomputed when there were invoices). Expected is now opening
amount + takings per payment method, as ERPNext computes it and as the
erp_restaurant hook saves it (pos_closing_hooks.py now also recomputes a shift
with no sale).

Why it can't be done in `erp_restaurant`: the dialog's figures are computed in
the POS bundle (the saved closing is fixed in erp_restaurant).

Acceptance criteria:
1. Open with 10, no sale, close counting 10: Expected 10, difference 0, in the
   dialog and in /admin Clôture du jour.
2. Open with 10, cash sales 400: Expected 410; counting 410 gives 0.

Risk profile: low. On a conflict keep the opening amount in `expected_amount`.

### Patch 28 — New aggregator orders get their branch before the price list lookup

Bug fix (owner report 2026-10-21, ticket 23d: "Price list for customer Glovo in branch None not found in Aggregator Settings").

Files touched: `ury/ury/doctype/ury_order/ury_order.py` (`_resolve_or_create_pos_invoice`)

What it does: for an order without a table (Take Away, Aggregators...), URY builds
a new POS Invoice, computes the user's branch, but leaves `invoice.branch` empty
(it is only filled from the POS Profile at validate, `fetch_if_empty`). `sync_order` then looks up the aggregator's price list with
`parent = invoice.branch`, i.e. `None`, and refuses every new aggregator order.
The patch sets `invoice.branch` to that same branch when it is empty. Existing
orders and table orders are unchanged. Side effects (review 2026-10-21): new
non-table orders now get `custom_course` on their lines from the first send
(the branch menu lookup used to find nothing until a later edit), and URY's
multiple-cashier lookup gets a real branch (no effect while multiple cashier
is off). The branch now comes from the user's URY User branch (`getBranch()`)
instead of the POS Profile's; staff_access keeps them aligned.

Why it can't be done in `erp_restaurant`: the invoice is a local object inside
URY's `sync_order`, and the refusal happens before any document event
(before_insert, validate) that erp_restaurant could hook; the only other ways
are overriding all of `sync_order` or monkeypatching URY.

Acceptance criteria:
1. New Aggregators order for a platform set up on the branch (Glovo): saved,
   with the platform price list, no error.
2. New Take Away order: unchanged.
3. Customer QR (self-ordering) pickup order: unchanged (its branch comes from `override_branch`).
4. Emergency till /caisse sync and a Delivery order: unchanged.

Risk profile: low. On a conflict keep `invoice.branch = branch` right after the
branch is computed in the non-table path.

### Patch 29 — Order types in the order Dine In, Take Away, Aggregators, then the rest

Feature (owner request 2026-10-21).

Files touched: `pos/src/data/order-types.ts` (`ORDER_TYPES` order only)

What it does: the order type buttons on the POS page show Dine In, Take Away,
Aggregators, Delivery, Phone In (upstream: Aggregators last). Values and
labels unchanged; only the order of the array.

Why it can't be done in `erp_restaurant`: the list is a constant in the POS bundle.

Acceptance criteria:
1. POS page: the order type buttons read Sur place, À emporter, Agrégateurs, then Livraison, Commande par téléphone (French), same order in Arabic (right to left).
2. Each type still selects as before (default Take Away).

Risk profile: low. On a conflict keep upstream entries and move Aggregators third.

### Patch 30 — Aggregator order opens in Orders, already selected (like Take Away)

Feature (owner request 2026-10-21). Extends Patch 08.

Files touched: `pos/src/components/OrderPanel.tsx` (Patch 08 condition only)

What it does: after a successful `sync_order`, an Aggregators order goes to
Orders, tab Draft, with the saved order selected, exactly like Take Away
(Patch 08): the cashier prints and pays with the platform's method there.

Why it can't be done in `erp_restaurant`: route and selected order are POS browser state.

Acceptance criteria:
1. New Aggregators order (Glovo), confirm: Orders, tab Draft, the order selected.
2. Print, Payment: the platform's payment method is offered; paying works.
3. Take Away still goes to Orders; Dine In, Delivery, Phone In stay on the POS page.

Risk profile: medium (high-risk file). On a conflict keep Patch 08's block and
add `|| selectedOrderType === 'Aggregators'` to its condition.

### Patch 31 — Aggregator order "Handed to the courier" instead of a counter payment

Feature (owner request 2026-10-21, ticket 23e). In Morocco the courier takes the
order without paying; the platform pays the restaurant later (weekly or monthly).

Files touched: `pos/src/pages/Orders.tsx` (payment button of the selected order),
`pos/src/i18n/locales/{en,fr,ar}.json` (4 keys under `payment`)

What it does: for a selected Aggregators order, the Payment button becomes
"Remis au livreur" (second tap to confirm, print still required first). It reads
the platform's payment method for the branch (URY `ury_pos.api.getAggregatorMOP`)
and calls URY `make_invoice` with that method for the order total: no cash
dialog, no change. The amount lands on the platform's "owes us" account set up
by erp_restaurant (api/owner_aggregators.py), and the platform statements in the
owner app list the order. Other order types keep the payment dialog. Upstream,
the payment dialog offered only the till's methods, so an aggregator order was
recorded as cash or card.

Why it can't be done in `erp_restaurant`: the button and what it sends are POS bundle code.

Acceptance criteria:
1. Aggregators order (Glovo), printed, "Remis au livreur", tap again: paid, leaves the Draft list; payment method Glovo, amount = order total.
2. Not printed: "please print first", nothing paid.
3. A platform without a payment method on the branch: clear error, nothing paid.
4. Take Away and Dine In: payment dialog as before.
5. French and Arabic texts.
6. A discount already on the order is kept; a merged bill keeps the payment dialog;
   a first tap on one order never confirms another (confirm resets when the
   selected order changes).
7. The cashier's closing shows no shortfall for the platform method
   (erp_restaurant pos_closing_hooks counts it as expected).

Risk profile: low to medium. On a conflict keep the upstream Payment button for
other order types and the Patch 31 branch for `order_type === 'Aggregators'`.

### Patch 32 — Close Shift: delivery platform rows paid later, read-only

Bug fix (owner report 2026-10-21: a shift with 0 opening cash and only Glovo
orders could not be closed with 0 counted). Extends Patches 11 and 27.

Files touched: `pos/src/components/POSClosingDialog.tsx` (load, validation),
`pos/src/components/ClosingPaymentTable.tsx` (read-only platform row),
`pos/src/i18n/locales/{en,fr,ar}.json` (`pos_closing.platform_paid_later`)

What it does: the dialog reads the branch's delivery platforms and their
payment methods (URY `getAggregator`, `getAggregatorMOP`). A platform method's
row is pre-filled with counted = expected, marked as reviewed and shown as
"Payé plus tard par la plateforme" (no input, difference 0). The all-zero rule
(Patch 11) now looks only at rows with something to count, so a shift whose
sales all went to platforms closes with 0 cash and 0 card. erp_restaurant
pos_closing_hooks saves the platform row the same way.

Why it can't be done in `erp_restaurant`: the refusal is the dialog's own
validation; the saved closing is already fixed server side.

Acceptance criteria:
1. Opening 0, only Glovo orders, cash and card 0: Close Shift accepted; the Glovo
   row shows "Payée plus tard", difference 0.
2. Opening 0, a cash sale of 40 and Glovo orders, cash counted 0: blocked
   (all zero with activity), as before.
3. No platform set up: dialog as before (Patches 11, 27).
4. French and Arabic.

Each platform needs its own Mode of Payment (owner app creates one per
platform): a platform pointed at a shared method such as Cash would make that
row read-only.

Manual test: as the main cashier (and as a sub-cashier if multiple cashier is
used), open with 0, one Glovo order handed to the courier (Patch 31), close with
cash and card 0: accepted; the saved POS Closing Entry (or Sub POS Closing) has
the Glovo row with difference 0; fr and ar. Known gap: with multiple cashier
on, URY's POS Closing Entry validate (ury_pos_closing_entry.calculate_closing_amount)
rewrites every row's closing amount after erp_restaurant's hook (not checked).

Risk profile: low. If the platform calls fail the dialog behaves as before.


### Patch 33 — Aggregator order "Paid now" at the counter

Feature (owner QA 2026-10-21, decision B). Some platform orders are paid at
once at the counter (by the customer or the courier), at full price or minus
the platform's commission. Extends Patch 31.

Files touched: `pos/src/pages/Orders.tsx` (button, dialog, Patch 31 payment
code moved into a shared `settleAggregatorOrder`), `pos/src/i18n/locales/{en,fr,ar}.json`
(8 keys under `payment`, `paid_now*`)

What it does: next to "Remis au livreur", an aggregator order gets "Payé sur
place" (print still required first). The dialog takes the amount received
(prefilled with the order total, any amount above 0 up to the total) and a
till payment method. URY `make_invoice` is called with two payment rows: the
amount received on the chosen method, and the rest of the total on the
platform's payment method (`getAggregatorMOP`). ERPNext refuses a POS payment
below the total, so the rest is recorded as owed by the platform; the owner
settles it as commission in the platform statement (erp_restaurant
owner_aggregators.record_payout with received 0 books it to "Delivery platform
commissions"). Full amount received: one payment row, nothing owed.

Why it can't be done in `erp_restaurant`: the button, the dialog and the
payments sent are POS bundle code.

Risk profile: medium. Orders.tsx is a busy upstream file (Patches 08, 10, 30, 31).
If getAggregatorMOP fails, nothing is paid. The received amount is rounded to 2
decimals once and the platform row is total minus it, so the rows sum to the total.

Acceptance criteria:
1. Glovo order of 80, printed, "Payé sur place", 80 in Cash: paid, one Cash row
   of 80; the order is not in the Glovo statement.
2. Same with 68 in Cash: rows Cash 68 and Glovo 12; Glovo statement lists the
   order at 12; a payout with received 0 books 12 as commission.
3. 0, empty or above the total: refused in the dialog, nothing paid; 3 decimals
   (10.125) are rounded (10.13) and the rows still sum to the total. Glovo is
   not offered as the method received.
4. Not printed: "please print first". Platform without a method: clear error.
5. Close Shift: cash expected includes the 68; the Glovo row is paid later
   (Patch 32), no difference.
6. "Remis au livreur" works as before (Patch 31). French and Arabic texts.

### Patch 34 — Reload the POS after opening a shift

Fix (end-to-end test 2026-10-22). A cashier who works in two branches opened a
shift on her home till, but the POS kept the POS Profile, menu and rooms it had
loaded before the shift existed (sessionStorage), so it sold the other branch's
menu and showed every meal sold out from that branch's empty warehouse.

Files touched: `pos/src/components/POSOpeningScreen.tsx` (handleSubmit success)

What it does: after a successful opening, the tab cache (sessionStorage) is
cleared and the page reloads. The server answers with the shift's branch
(erp_restaurant shift_branch.py replaces URY's getBranch / getBranchRoom /
getRoom with the open shift's branch).

Why it can't be done in `erp_restaurant`: the stale data is in the POS bundle's
browser storage; the server cannot clear it, and the opening success handler is
POS code.

Risk profile: low. One extra page load after opening; held order tabs are in
localStorage and are kept. Single-branch staff see the same POS after the reload.

Acceptance criteria:
1. Cashier in branches A and B opens a shift on A's till: after the automatic
   reload the POS shows A's menu (not sold out), A's tables and A's payment methods.
2. Same cashier, shift on B's till: B's menu and tables.
3. Single-branch cashier: opening works as before (one reload).

Patch file: `patches/34-reload-after-opening.patch`.

### Patch 35 — A delivery-platform order always shows the platform's menu

Fix (end-to-end test 2026-10-22). A tab restored after a page reload, or reached
by switching tabs, kept the platform selected (Agrégateurs + Glovo) but showed
the restaurant menu and prices: the cashier could add items at the wrong price.

Files touched: `pos/src/store/pos-store.ts` (fetchMenuItems)

What it does: when the current order type is Aggregators and a platform is
chosen, fetchMenuItems loads that platform's menu (fetchAggregatorMenu) instead
of the restaurant menu; a silent background refresh (Patch 25) does nothing.
Callers: start-up, table change and order sent (as before); switchTab and the
active-tab branch of closeTab now call it when the order type, platform or room
differs from the previous tab (menuKey); setSelectedOrderType calls it when
coming back to Aggregators with a platform still chosen.

Known gap (unchanged): a platform draft opened from Orders gets no platform
(openDraftOrderInNewTab sets selectedAggregator to null).

Why it can't be done in `erp_restaurant`: which menu the POS shows is decided by
the POS store in the browser.

Risk profile: medium (pos-store.ts is a high-risk file, next to Patch 25's code).
An early return at the top of fetchMenuItems plus three call sites; other order
types are unchanged.

Acceptance criteria:
1. Glovo order with one item, reload the page: the restored tab shows Glovo's
   menu and prices.
2. Two tabs, one Glovo, one takeaway: switching between them, and closing the
   active one, shows each tab's menu.
2b. Agrégateurs + Glovo, then À emporter, then Agrégateurs again: Glovo's prices.
3. Takeaway and dine-in orders: restaurant menu as before; sold-out refresh still works.

Patch file: `patches/35-platform-menu-on-restore.patch`.

### Patch 36 — Extras and sizes not on the menu are not offered

Fix (ticket 28, 2026-10-28). The meal dialog reads a meal's extras and sizes
from its Item (custom_pos_add_on_items / custom_pos_item_variants) and prices
them from the loaded menu. Upstream showed an extra or size missing from that
menu at price 0 under its item code: such an extra could be added for free (its
recipe still deducted at closing); such a size was a dead button priced 0
(handleVariantClick already ignores sizes missing from the menu). It happens when the extra or size is
switched off on the menu (getRestaurantMenu leaves disabled rows out), deleted
from it in the desk, or on another branch's menu only (the Item is shared).

Files touched: `pos/src/components/ProductDialog.tsx` (addonDetails, variantDetails)

What it does: an extra or size not found in the loaded menu maps to null and is
dropped by the existing `.filter(Boolean)`; found ones are unchanged.

Why it can't be done in `erp_restaurant`: the POS reads the extras straight from
the Item document and builds the price-0 fallback in the browser; no server
hook filters that read. erp_restaurant already keeps the links clean on delete
and refuses switched-off meals as new extras (owner_menu.py, ticket 28).

Risk profile: low. Two ternaries in one component; the selected-item and
cart logic are untouched.

Acceptance criteria:
1. Classic Burger with extras Supplément fromage (5) and Supplément sauce (3):
   the dialog lists both with their prices.
2. Switch Supplément sauce off in /admin/menu, reload the POS: the dialog lists
   only Supplément fromage; no 0-price line can be added.
3. A meal whose only extras are all off the menu shows no extras section.
4. Sizes: the same with Tacos Poulet L / XL.
5. The same in the waiter app (CaptainOrder uses the same dialog).

Patch file: `patches/36-options-not-on-menu.patch`.

### Patch 37 — Sizes and extras grouped under their meal

Since Patch 84 (ticket 119) the size dialog marks sold-out sizes and asks the customer before switching to one.

Owner request (ticket 28, 2026-10-28). Sizes ("Tacos Poulet XL") and extras
("Supplément fromage") are ordinary menu meals, so each was its own card on the
grid: a crowded grid, and a single tap on the base meal added it without asking
the size.

Files touched: `pos/src/store/pos-store.ts` (MenuItem, fetchMenuItems mapping),
`pos/src/components/MenuList.tsx` (filter), `pos/src/pages/POS.tsx`
(handleItemClick), `pos/src/captain/components/CaptainMenu.tsx` (filter, tap,
dialog)

What it does: erp_restaurant's getRestaurantMenu wrapper flags each row
(custom_is_option, custom_has_sizes, custom_has_extras; owner_menu.annotate_options).
The store keeps them as is_option / has_sizes / has_extras. Both grids leave out
option meals (they stay in menuItems, so the meal's dialog still prices them,
Patch 36). POS: a single tap on a meal with sizes opens its dialog instead of
adding it; a double tap still opens it for extras. Waiter app (no double tap): a
tap on a meal with sizes or extras opens the same dialog. Platform menus
(fetchAggregatorMenu) carry no flags and are unchanged.

Why it can't be done in `erp_restaurant`: the grid and the tap behaviour are in
the browser; erp_restaurant only supplies the flags.

Risk profile: medium (pos-store.ts is a high-risk file; the change there is two
interface fields and three mapped fields). Without the erp_restaurant flags
every flag is false and the POS behaves as before.

Acceptance criteria:
1. Demo seed (Classic Burger with extras, Tacos Poulet with sizes L / XL; a
   size of Classic Burger is added in the ticket 28 manual test): the POS and
   waiter grids show neither the extras nor the sizes.
2. POS: one tap on Tacos Poulet opens its dialog with the sizes; one tap on a
   meal without sizes (Cheese Burger) adds it at once; a double tap on Classic
   Burger opens the dialog with its extras.
3. Waiter app: one tap on Classic Burger or Tacos Poulet opens the dialog; one
   tap on Cheese Burger adds it.
4. A size or extra chosen in the dialog is billed at its own price (as Patch 36).
5. Platform order (Agrégateurs + a platform): menu unchanged.

Patch file: `patches/37-group-sizes-and-extras.patch`.

### Patch 38 — Extras written into their meal's note

Owner request (ticket 28, 2026-10-28). An extra is its own cart and invoice line
with no link to the meal it was chosen for, and the cart merges identical items:
"burger with sauce algérienne + plain tacos + plain burger" became Classic
Burger x2, Sauce algérienne x1, Tacos x1, and the kitchen could not tell which
meal gets the sauce.

Files touched: `pos/src/components/ProductDialog.tsx` (handleAddToOrder)

What it does: when extras are chosen in a meal's dialog, the meal line's note
gets "+ <extra>, <extra>" (after the cashier's own note, joined by " · "). The
note is part of the cart line identity, so a burger with sauce algérienne and a
burger with sauce biggie stay two lines, and the kitchen ticket (erp_restaurant
"Kitchen Ticket" format, item comments) and the receipt print it under the meal.
The extra lines are unchanged (billed and deducted as before).

The note field holds 140 characters (POS Invoice Item comment, URY KOT Items
comments): the cashier's text is shortened to make room, the "+ …" part is kept.

Companion fix in erp_restaurant (kot_diff.py): URY's kitchen ticket difference
for an order already sent matched lines by item only, so a meal added with a
different note was missed or cancelled; erp_restaurant replaces
compare_two_array / get_removed_items to compare by item and note.

Known limits: deleting an extra line afterwards leaves the "+ …" note on the
meal (edit the note by hand); when a meal line is edited, the "+ …" text stays
in the note field; choosing the same extra again adds it a second time (as
upstream, where the extra line also doubles).

Why it can't be done in `erp_restaurant`: the cart and its lines are built in the
browser; the server only receives independent lines.

Risk profile: low. One component, two lines; no change for a meal added without
extras.

Acceptance criteria:
1. POS: Classic Burger with Sauce algérienne, then a plain Classic Burger: two
   burger lines, the first with the note "+ Sauce algérienne", plus the sauce
   line.
2. A note typed by the cashier ("sans oignon") and an extra give "sans oignon ·
   + Sauce algérienne".
3. The kitchen ticket (print preview of the KOT) shows the note under the burger.
4. Waiter app: the same.
5. Dine-in order sent with 1 Classic Burger, then 1 Classic Burger + Sauce
   algérienne added: the ADDED ITEMS ticket shows 1 Classic Burger » + Sauce
   algérienne and 1 Sauce algérienne, no CANCELLED ticket (needs erp_restaurant
   kot_diff.py).

Patch file: `patches/38-extras-in-meal-note.patch`.

### Patch 39 — Extras of the previous size are dropped

Fix (owner report, ticket 28, 2026-10-28). In a meal's dialog, choosing a size
switches the dialog to the size's own item (handleVariantClick), but the extras
ticked before stayed selected, even when the size does not offer them: they
were added as lines, counted in the dialog total and, with Patch 38, written
into the size's note ("Classic Burger XL » + Sauce algérienne" with a sauce the
XL does not have). The hidden line and price are upstream behaviour.

Files touched: `pos/src/components/ProductDialog.tsx` (offeredAddons: total,
note, extra lines)

What it does: only the ticked extras the item now shown offers (addonDetails)
count; an extra also offered by the size stays ticked.

Why it can't be done in `erp_restaurant`: the dialog state is in the browser.

Risk profile: low. One component, one derived list.

Acceptance criteria:
1. Classic Burger: tick Sauce algérienne, then choose Classic Burger XL (no
   extras): total 35, adding gives one line Classic Burger XL without a note
   and no sauce line.
2. A size that offers the same extra keeps it: line note and extra line as
   Patch 38.

Patch file: `patches/39-drop-extras-on-size-switch.patch`.

### Patch 40 — Choice groups of a menu (drink, sauce)

Owner request (ticket 32, 2026-10-28). A menu ("Menu Burger") must ask which
drink and which sauce, among options the owner set up in the owner app
(erp_restaurant Item.custom_meal_choices, child table Meal Choice: group, item,
extra_price).

Files touched: `pos/src/components/ProductDialog.tsx` (choiceGroups,
selectedChoices, total, note, option lines, render, add button),
`pos/src/store/pos-store.ts` (has_choices), `pos/src/pages/POS.tsx` (tap),
`pos/src/captain/components/CaptainMenu.tsx` (tap), `pos/src/i18n/locales/*.json`
(product_dialog.choose_one)

What it does: the dialog shows one single-select section per group; "Ajouter"
stays disabled until every group has an option. Adding gives the menu line (its
note lists the choices first, then the extras, Patch 38) and one line per chosen
option at its extra price with the note "↳ <menu item code>". That note keeps a
chosen Fanta apart from a Fanta sold alone (cart line identity), survives an
order being reloaded, and is what erp_restaurant combo_pricing.py reads to bill
the line at its extra price on the server (URY re-prices every line). One tap on
a menu with choices opens its dialog in the POS and the waiter app
(custom_has_choices from erp_restaurant owner_menu.annotate_options).

A menu with choices cannot be added before its own Item has loaded (a fast tap,
or a size switch, would otherwise add it without choices). Sold-out options are
greyed. Editing a menu line in the cart removes the option lines named in its
note (by its quantity) and starts from the cashier's own note, so the choices
are asked again and replace the old ones.

Known limits: the cart +/- on a menu line does not move its option lines, and
editing an option line's note removes its "↳" mark (the server then bills it
at its normal price): change a menu through its dialog. The offline till
(/caisse) and the customer QR app do not ask choices. Supplements are fixed
amounts (a platform price list's markup does not apply to them).

Why it can't be done in `erp_restaurant`: the dialog, the cart lines and the tap
are in the browser; erp_restaurant supplies the choices, the flags and the
server prices.

Risk profile: medium (pos-store.ts high-risk file: one field and one mapping;
the dialog's add path changes for menus with choices only).

Acceptance criteria:
1. Menu Burger with groups Boisson (Coca-Cola, Fanta, Eau at 0, Jus d'orange
   pressé +5) and Sauce: one tap opens the dialog; Ajouter disabled until a
   drink and a sauce are chosen.
2. Fanta + Sauce algérienne: lines Menu Burger 55 (note "+ Fanta 33 cl, Sauce
   algérienne"), Fanta 33 cl 0 (note "↳ Menu Burger"), Sauce algérienne 0.
5. Edit the menu line and choose Coca-Cola: the Fanta line goes, a Coca-Cola
   line at 0 comes, the note reads "+ Coca-Cola 33 cl, Sauce algérienne".
3. Jus d'orange: total 60. A Fanta sold alone on the same order stays 8 and is
   its own line.
4. Waiter app: the same.

Patch file: `patches/40-menu-choices.patch`.

### Patch 41 — QZ Tray certificate and signatures from the server

Fix (ticket 04, 2026-11-02, signed 2026-11-04). Printing through QZ Tray could not
work: the POS passed an empty signing key (`initPrinting({ signKey: '' })` in
`pos/src/main.tsx`), so `printWithQz` threw before reaching QZ Tray, and the
certificate it fetched (`/assets/ury/files/cert.pem`) was never shipped. Upstream
also expected the private key inside the browser bundle, where anyone opening the
POS could read it. A first version sent requests unsigned; owner test 2026-11-04 on
a Windows till: QZ Tray asked "Allow" on every print, so auto print could not work.

Files touched: `packages/core/src/print/qz.ts` (security setup only)

What it does: the certificate comes from erp_restaurant
`api.kitchen_print.qz_certificate` and each QZ request is signed by
`api.kitchen_print.qz_sign` (SHA512 with RSA, base64). erp_restaurant creates one
key and self-signed certificate for the whole bench on the first migrate and keeps
them in `common_site_config.json` (owner choice 2026-11-04: one certificate for
every client; a site's own site_config value overrides it). Only till users (users
of an enabled POS Profile with QZ printing on, or System Managers) get signatures,
rate limited. The owner downloads the certificate from Settings > Tills
(`qz_certificate_file`, saved as `override.crt`) and puts it in the QZ Tray folder
of the till PC, then restarts QZ Tray: a self-signed certificate is not trusted
otherwise. `initPrinting` stays as a no-op for the apps that call it at startup.
Upstream `packages/core/AGENTS.MD` (initPrinting with a sign key) is outdated
after this patch.

Why it can't be done in `erp_restaurant`: the certificate and signature callbacks
run inside the POS bundle (`@ury/core` QZ transport); erp_restaurant supplies the
key, the certificate and the signatures.

Risk profile: medium. Security path: anyone holding the shared key can sign for
every client's tills, and replacing it means a new `override.crt` on every till. The key is in
`common_site_config.json`, which site backups do not include: keep a copy, or a
lost server means a new `override.crt` on every till.
Needs the key (migrate), and shared `@ury/core` now names an erp_restaurant
method. The print calls (Patch 10) are unchanged. If the endpoints fail, QZ Tray
refuses the request and the POS shows its existing print error.

Acceptance criteria:
1. Till PC with QZ Tray, the certificate from Settings > Tills installed as
   `override.crt`, QZ Tray restarted, POS Profile with QZ printing on and the
   cashier listed: two orders in a row print with no QZ Tray dialog.
2. Without `override.crt`, QZ Tray shows its untrusted-site dialog; no private key
   is in the POS bundle (`grep -r "PRIVATE KEY" ury/public/pos` finds nothing).
3. A desk user who is on no till (e.g. Accounts User only) calling
   `/api/method/erp_restaurant.erp_restaurant.api.kitchen_print.qz_sign` gets
   "Not allowed to print from the POS."
4. Two sites of the same bench serve the same certificate.

Patch file: `patches/41-qz-signing-from-server.patch`.

### Patch 42 — Bills print in French instead of Arabic

Owner choice (ticket 04, 2026-11-02): no Arabic printing for now. Extends Patch 21.

Files touched: `pos/src/lib/invoice-api.ts` (getInvoicePrintHtml `_lang`, new
`printLanguage()`), `pos/src/lib/print.ts` (printview `_lang`)

What it does: a bill is rendered in the cashier's language, French when the POS is in
Arabic, on both paths: QZ Tray (`getInvoicePrintHtml`, upstream always asked for
English) and the browser print view (Patch 21 used the cashier's language, Arabic
included). Kitchen tickets do the same on the server (erp_restaurant
`kitchen_print._render`).

Why it can't be done in `erp_restaurant`: the print language is a parameter the POS
bundle sends with each print request.

Risk profile: low. Only the `_lang` of the two bill print calls changes.

Acceptance criteria:
1. POS in Arabic: the bill prints in French (labels "Total", "Merci de votre visite").
2. POS in French or English: the bill prints in that language (QZ Tray path no longer
   always English).

Patch file: `patches/42-print-french-not-arabic.patch`.

### Patch 43 — Till alert for a QR order and a bill request

Ticket 18, open item 2 (2026-11-03). Works with erp_restaurant `self_order_alerts.py`.

Files touched: `pos/src/components/SelfOrderListener.tsx` (new), `pos/src/App.tsx`
(mounted next to `KotAlertListener`), `pos/src/i18n/locales/{en,fr,ar}.json`
(`self_order.*`)

What it does: listens on the realtime event `erp_self_order_<branch>` that
erp_restaurant publishes after a customer QR order (or addition) is saved and after a
new "request the bill". Shows a toast that stays until closed ("Commande QR : Table 4
(n° 12), 2 article(s)", "Commande QR à emporter …", "Table 4 demande l'addition"),
plays two short tones (one WebAudio context unlocked by the first tap, so iPad Safari
plays it; no file) and reloads the Orders list when it is on screen, keeping its page.
One toast per order and kind (an addition replaces it); text in the POS direction (RTL
in Arabic). Same app for the waiter screens (/pos/order).

Why it can't be done in `erp_restaurant`: the server can publish the event, but only
the POS bundle can show a toast, play a sound or reload its order list.

Risk profile: low. New component on the shared socket of `lib/realtime.ts`; no store
or order-flow change (calls the existing `fetchOrders`).

Acceptance criteria:
1. Till open on /pos and waiter app on /pos/order: a QR table order shows the toast
   with table, order number and item count, with a sound; with Orders open, the order
   is listed without a manual refresh.
2. Pickup code order: "Commande QR à emporter" toast.
3. "Demander l'addition" in the QR app: "<table> demande l'addition" toast, once (a
   second tap does not alert again).
4. Texts in fr, ar (RTL) and en.
5. iPad till: after one tap anywhere, the sound plays on the next alert.

Patch file: `patches/43-self-order-alerts.patch`.

### Patch 44 — Orders footer wraps on a narrow screen

Owner report (2026-11-03): on a platform order (Glovo, …) the total was not visible.
Applies on top of Patches 31 and 33.

Files touched: `pos/src/pages/Orders.tsx` (sticky footer of the selected order)

What it does: the footer row (print, "Remis au livreur", "Payé sur place", total) wraps
onto a second line when it does not fit, instead of pushing the total out of view. The
two platform buttons grow from their text width (`flex-auto`) so the row can break; the
total keeps `ms-auto` and sits at the end of its line. Other orders (one Payment
button, `flex-1`) are unchanged.

Why it can't be done in `erp_restaurant`: layout of the POS bundle's Orders screen.

Risk profile: low logic risk (three Tailwind classes, no logic); medium conflict risk
(Orders.tsx is a busy upstream file, as in Patch 33).

Acceptance criteria:
1. Platform order on a narrow till (iPad portrait, small window): the total is visible,
   on a second line when needed; wide screen: one row as before.
2. Dine-in / takeaway order: footer unchanged (print, Payment, total).
3. Arabic: same, mirrored (total at the left end).

Patch file: `patches/44-orders-footer-wrap.patch`.

### Patch 45 — Company account method hidden for a walk-in customer

Owner request (2026-11-04, ticket 33 follow-up): the payment dialog showed "En compte
société" for every order; for "Client comptoir" or any customer without an active
company account the server refused it only on confirm.

Files touched: `pos/src/components/PaymentDialog.tsx` (list of payment rows)

What it does: when the dialog opens it asks erp_restaurant
`pos_invoice_company_account.hidden_payment_modes(customer)` and leaves those methods
out of the rows and of the payments sent. The server returns the company account
method(s) unless the customer's account is Active, the same rule as its POS Invoice
guard. The filtered list is memoized (the cash autofill effect depends on it). If the
call fails every row stays visible and the server guard still refuses the payment.

Why it can't be done in `erp_restaurant`: the POS loads the till's methods once per
session (`getModeOfPayment`, cached in sessionStorage), not per customer; only the
dialog knows the order's customer.

Risk profile: low. One extra GET when the dialog opens; the row may show for a moment
before the answer, and an amount typed in it then is dropped when it hides. Payment
logic unchanged. Known gaps: the Patch 33 "Payé sur place" dialog (Orders.tsx) still
offers the method for platform orders (the server refuses it); a merged bill decides
with the primary order's customer only. The endpoint tells any logged-in user whether
a customer has an active company account (accepted: a yes / no, no amounts).

Acceptance criteria:
1. Order for "Client comptoir": no "En compte société" row; cash and card as before.
2. Order for a company with an Active account: the row is there and the payment goes
   through on account.
3. Company turned Off: no row.
4. Arabic: same rows, right to left.
5. Call blocked (e.g. offline devtools rule on the endpoint): every row shows, and paying
   a walk-in order on account is still refused by the server.

Patch file: `patches/45-hide-company-account-for-walk-in.patch`.

### Patch 46 — Till error messages translated and actionable

Owner request (2026-11-04): a deadlock while sending an order showed the raw database error;
every till error should be translated and tell the cashier what to do.

Files touched: `packages/core/src/frappe/errors.ts`, `packages/core/src/index.ts`,
`pos/src/main.tsx`, `pos/src/store/pos-store.ts`, `pos/src/store/slices/orders-slice.ts`,
`pos/src/store/slices/config-slice.ts`, `pos/src/lib/invoice-api.ts`,
`pos/src/captain/hooks/useCaptainContext.ts`, `pos/src/captain/hooks/useTableOrderContext.ts`,
`pos/src/captain/pages/CaptainOrder.tsx`, `pos/src/captain/pages/CaptainTables.tsx`,
`pos/src/components/` (BillMergeDialog, BillSplitDialog, CaptainTransferDialog,
ChecklistGateDialog, CustomerPicker, KotAlertListener, POSClosingDialog, POSOpeningProvider,
ProductDialog, TableSelectionDialog, TableTransferDialog), `pos/src/pages/Table.tsx`, locales.

What it does:
1. `parseFrappeError` recognises technical failures before reading server messages: no
   response (httpStatus 0, offline or server unreachable), MariaDB deadlock / lock timeout
   (QueryDeadlockError, QueryTimeoutError, "Deadlock found", "Lock wait timeout"), expired
   session (CSRFTokenError, SessionExpired, AuthenticationError), gateway 502 / 503 / 504. Each
   gets one short message. A bare Python error ("TypeError: ...") and a JavaScript runtime
   error (TypeError, ReferenceError, RangeError, SyntaxError) give the caller's fallback, never
   their text; the "exc_type spelled out" strategy is gone. `setErrorMessages` lets an app pass
   its translations; the POS does it in `main.tsx` after `initI18n` (keys `errors.network`,
   `busy`, `session_expired`, `server_unavailable`, `unexpected`).
2. Dialogs and pages that showed `err instanceof Error ? err.message : t(...)` use
   `parseFrappeError(err, t(...))`: server validation messages now reach the cashier (they were
   replaced by the generic text, frappe-js-sdk errors are not Error instances) and raw JS errors
   no longer do. The closing and checklist dialogs' local parsers delegate to it.
3. Hardcoded English errors moved to `t()` with en / fr / ar keys: store errors shown in the
   menu panel (load app / profile / menu / categories / platform menu / table order, cart),
   orders list, product dialog, waiter app contexts, table taken by another waiter, bill merge,
   app access. The waiter app's send error uses `parseFrappeError` instead of its own first
   message only parser.
4. The kitchen-ticket alert (KotAlertListener) said "An unknown KOT error occurred" in English:
   URY's payload has no message, it means the scheduler created a kitchen ticket the order was
   missing. It now says so with the order number.

Why it can't be done in `erp_restaurant`: these texts are built in the browser (no server
response at all when offline; fallbacks and store errors are in the bundle). Server messages
are handled in erp_restaurant: `api/ury_compat.sync_order` / `make_invoice` turn a deadlock or
a Python error inside URY's "Error while updating / settling order: {e}" into a translated
message, and the fr / ar CSVs cover URY's and erp_restaurant's `_()` messages.

Risk profile: low to medium. The parser is in `packages/core` but only `pos/src` calls it today
(`frontend`, `self-order` and `mosaic` do not); an app that does without `setErrorMessages`
gets the English defaults. `pos-store.ts` (high-conflict file) changes only string literals to
`t()` plus one import. Server messages that used to be replaced by the caller's generic text
are now shown, so a Frappe core message without fr / ar stays English. A deliberately thrown
`new Error(...)` keeps its text. Known gaps: kitchen print failures keep QZ Tray's reason in
the translated sentence (useful for setup); ERPNext / Frappe core messages rely on their own
fr / ar translations.

Acceptance criteria:
1. Devtools offline, send an order: "Pas de connexion au serveur..." (fr) / Arabic RTL, no
   "Network Error".
2. Server message still shown: order a sold-out meal, the stock message appears as before.
3. Edit an order modified elsewhere: "Order has been modified" text unchanged.
4. Log out in another tab, then send an order: the server's "Not permitted" text (a Guest
   request is a PermissionError, not a session error; the session message is for a CSRF or
   expired-session answer, which cannot be produced by hand reliably).
5. Waiter app: tap a table of another waiter: "Cette table est servie par <name>."
6. Kitchen-ticket alert: leave a draft order without a kitchen ticket 1 to 5 minutes (scheduler
   kotValidationThread): "Le ticket cuisine de la facture ... manquait et vient d'être créé."
7. Arabic: every message above right to left.
8. Not testable by hand: the deadlock ("Réessayez") and Python-error paths; they were checked
   locally with a stub only.

Patch file: `patches/46-till-error-messages.patch`.

### Patch 47 — Loyalty card scan at the till, points used in the payment dialog

Owner decision (2026-11-04, ticket 39): a returning customer shows a QR code; the cashier
scans it with a USB scanner and that customer is set on the current order only; points
earned on paid orders can be used as money off.

Files touched: `pos/src/components/LoyaltyScanListener.tsx` (new), `pos/src/App.tsx`
(mounts it next to SelfOrderListener), `pos/src/components/PaymentDialog.tsx`,
`pos/src/components/LoyaltyCardDialog.tsx` (new), `pos/src/components/CustomerPicker.tsx`,
`pos/src/lib/customer-api.ts`, locales (`loyalty.*`).

What it does:
1. LoyaltyScanListener listens to keydown on the document (capture phase), reading keys
   by physical position (`e.code`, so the iPad's layout, Arabic included, does not matter:
   the code's letters avoid the keys that move between QWERTY and AZERTY). A burst typed
   fast (60 ms or less between keys) that ends with `LOY` + 12 letters and then Enter is a
   loyalty card: the Enter is stopped and the scanned characters are removed from the field
   they were typed into. On the cashier's order screen (`/pos/pos`) only, for a new order
   (not `isUpdatingOrder`, the same lock as the customer picker) that is not a platform
   order, erp_restaurant `loyalty.resolve_loyalty_code` returns the customer and
   `setSelectedCustomer` puts it on the order with a toast (name, points). Elsewhere
   (Orders, the payment dialog, the waiter app) or on a sent order it only shows a message
   saying to scan on the order screen before sending: the order being paid takes its
   customer from the saved order, so points would otherwise go to the wrong order. An
   unknown or turned-off card shows the server's translated message and keeps the
   customer. Any other typing or scan is left alone.
2. PaymentDialog asks erp_restaurant `loyalty.get_customer_loyalty(customer)` (not on merged
   bills). With points, a "Points fidélité" block shows the balance, a points field capped
   at the balance and at the order total, and "Tout utiliser". The summary shows the total,
   the points used and what is left to pay; payment rows, the cash prefill, the shortfall
   and the change use what is left to pay. make_invoice gets `redeem_points`; an order paid
   entirely with points sends one payment row at 0 on the cash method (else the first
   method), as ERPNext requires one. The maximum is capped at the order total rounded by
   Patch 09; ERPNext v15 `validate_loyalty_points` compares with `rounded_total`, which
   erp_restaurant pos_rounding sets to the same value (checked in the version-15 source).
3. After a payment that used points, on a till that prints through QZ Tray
   (`print_type` qz), PaymentDialog prints the receipt with the till's `printOrder` and the
   POS Profile's print format (owner, 2026-11-05): erp_restaurant's
   "Restaurant Receipt" shows the points used among the payments, the points earned and the
   new balance (`loyalty.receipt_points`). Not awaited: a failed print shows a message to
   reprint from Recently Paid and the payment stays. No print when no points were used
   (URY prints nothing after payment). Not on network or browser printing: network printing
   returns its failures without an error, and a print view opened after the payment's await
   is outside the tap and would be blocked as a popup on the iPad; there the cashier reprints
   from Recently Paid.
4. The "New customer" form (CustomerPicker) has a "loyalty card" box, which is also the
   customer's consent (owner, 2026-11-05: cashiers enroll at the till). The box shows only
   while the restaurant's loyalty program is on (erp_restaurant `loyalty.till_loyalty_on`,
   owner app Settings > Fidélité on / off); off, the server also gives no points, refuses
   cards ("Le programme de fidélité est désactivé") and refuses enrollment. It sends
   `loyalty_card`, `consent` and the till's `pos_profile` to `ury.ury_pos.api.create_customer`,
   which erp_restaurant replaces (`api/ury_compat.create_customer`: the site's customer group
   and territory instead of URY's "Individual" / "India", which made every creation fail, and
   the enrollment). `addCustomer` keeps the answer's `name` (a homonym gets a suffix) and
   `loyalty_code`; with a code, LoyaltyCardDialog opens: the QR drawn by erp_restaurant
   (`loyalty.get_card`), "Imprimer" (print format "Loyalty Card" on the bill printer through QZ
   Tray, else the browser's print view opened in the tap), "Télécharger" and "Partager" (a PNG
   card laid out like the owner app's, built when the card loads so the tap calls the Web
   Share API without waiting, which Safari requires; a refused share downloads the card).

Why it can't be done in `erp_restaurant`: the scan is keyboard input in the till's page,
and the order's customer and the payment rows live in the POS React state and dialog.
Everything else is in erp_restaurant: the code check, points earned (POS Invoice
before_validate sets the loyalty program), the redemption (`api/ury_compat.make_invoice`
passes the points to `loyalty.set_order_loyalty`, ERPNext checks the balance and the total
and counts the amount as paid), the daily closing line, the points lines on the receipt, the
customer creation and enrollment, the QR and the card's print format, the on / off flag read by
`loyalty.till_loyalty_on`; the till only adds the form's box, the card window and the print
triggers.

Risk profile: medium. PaymentDialog.tsx is also changed by Patches 07, 09, 19/23 and 45,
and this patch changes payment amounts when points are used. CustomerPicker.tsx is also
changed by Patch 46 (git log since the pin), was refactored upstream shortly before the pin, and is used
by the order panel, BillSplitDialog and the waiter app (CustomerSelect), so the loyalty box
and the card window appear in all three. A document keydown listener
could swallow an Enter: it only does for a `LOY...` burst typed at scanner speed. The next
order goes back to the counter customer through the existing reset (Patch 04 default
customer). Entering points overwrites cash already typed (as a discount already does).
Known gaps: no scan in the waiter (captain) app (a scan there only shows the message), the
emergency till (/caisse) or the customer QR app; a waiter may create a card (box and card
window), where "Imprimer" uses the till's QZ host and likely fails on a phone with the
"Carte non imprimée" message, while Télécharger and Partager work; the box with a phone that
belongs to an existing individual customer enrolls that customer and renames it to the name
typed (as the owner app does); the cashier can also pick the customer by
name or phone with the existing customer search. Unknown until the scanner test: whether
iPadOS sends key presses to the page when nothing is focused, and whether a connected
scanner hides the on-screen keyboard cashiers use for amounts.

Acceptance criteria:
1. With the cursor in the menu search or nowhere, scanning a member's QR sets that customer
   on the current order within a second, the search box keeps no scanned text, a toast
   shows the name and points.
2. After paying (or a new order), the customer is the counter customer again.
3. A turned-off or reissued (old) card: "Carte fidélité inconnue ou désactivée", customer
   unchanged. Typing "LOY" by hand in the search box does nothing special.
4. Payment for a member with points: block shown, "Tout utiliser" caps at the balance and
   the total, left to pay and the cash prefill drop by the points' value, paying succeeds;
   the POS Invoice has redeem_loyalty_points, loyalty_points and loyalty_amount set.
5. Points covering the whole order: left to pay 0, paying sends one row at 0 on cash and
   succeeds.
6. Counter customer, a company, a merged bill: no loyalty block.
7. Arabic: block and toasts right to left.
8. An item barcode scanned into the search box still finds the item.
9. A scan on Orders, with the payment dialog open, and in the waiter app: message, the order
   being paid keeps its customer.
10. A scan while editing a sent order: message, customer unchanged.
11. Discount then points: the points apply to the discounted total.
12. Cash tendered above what is left to pay: correct change.
13. Rounding to 0.5 on, factor 0.5, a total with cents, "Tout utiliser": accepted.
14. iPad hardware keyboard set to Arabic: the scan still works. English pass.
15. Till with print_type qz and print format "Restaurant Receipt": paying with points prints
    the receipt once on the bill printer (points used, earned, new balance); paying without
    points prints nothing; with QZ Tray closed, the "Receipt not printed" message and the
    order is paid.
16. New customer without the box: created (no "Échec de la création du client") in the site's
    group and territory, set on the order, no card window. A phone already on a customer: the
    message names that customer.
17. New customer with the box: card window with the QR, the order has that customer; scanning
    the QR on a new order sets the customer.
18. "Imprimer" on a QZ till prints the card on the bill printer (restaurant, name, QR, code);
    the printed QR scans. "Télécharger" saves the PNG; "Partager" on the iPad opens the share
    sheet (WhatsApp).
19. Box ticked without a loyalty program set up: the server's message, no customer created.
20. Program turned off in the owner app: no box in the New customer form (after reopening
    it), no points block in the payment dialog, a scan shows "Le programme de fidélité est
    désactivé" and keeps the customer; turned on again: all back.

Patch file: `patches/47-loyalty-scan-and-points.patch`. Commits: 92ea2b5d; receipt print after payment: 5d126d89; card from the till: a0e548a9; box hidden when the program is off: a96bfdd7.

### Patch 48 — QZ Tray prints on 80 mm paper, laid out for the SPRT driver

Replaced by Patch 50 (2026-11-05): its code is gone from `qz.ts`, but apply its patch file
before 50's (50 is a diff on top of 48).

Fix (ticket 04, owner printer tests 2026-11-05, SPRT POS8811 80 mm, printable 72 mm, 203 dpi).
QZ Tray got no paper settings from the POS, so they came from the driver or Java:
- Windows: paper 80 mm (227 pt) but the driver reports 600 dpi, about 3x the head's 203 dpi,
  so the bill printed about 3x zoomed and cut (QZ log: "Print resolution = 600dpi").
- macOS (CUPS): Java ignored the CUPS default (80 x 210 mm) and used A4 (595 pt): a blank
  short ticket.
Tried: 96 mm (0f65e85b, still zoomed), 250 mm (15d93fd5, correct on Windows), then the real
80 mm with `density: 8` (e4e9ce5c): both drivers kept their resolution (QZ applies no
density to HTML, "Zooming in by x1.0"), so Windows printed 3x zoomed again and macOS stayed
blank. Back to 250 mm, keeping the 80 mm paper size.

Files touched: `packages/core/src/print/qz.ts` (`printWithQz` config and data options only)

What it does: every QZ Tray print (bill and kitchen tickets, Patch 10) asks for 80 x 297 mm
paper (`size`, units mm) and lays the HTML out 250 mm wide (`pageWidth: 250`), scaled to the
paper: that cancels the Windows driver's 600 dpi for a 203 dpi head (measured on paper). erp_restaurant's "Restaurant
Receipt" and "Kitchen Ticket" are 68 mm wide, 5 mm from the left (erp_restaurant 1393382),
inside the 72 mm the head prints.

Why it can't be done in `erp_restaurant`: the QZ Tray page settings are built in the
browser by the shared `@ury/core` print transport; erp_restaurant only supplies the HTML,
and QZ's HTML renderer ignores CSS `@page`.

Risk profile: medium. Every QZ print in pos changes (frontend does not print). Calibrated on the SPRT Windows
driver: a driver reporting its real resolution would print about a third of the size.
macOS: still a blank short ticket with correct 80 mm paper in the QZ log; Unknown whether
the macOS SPRT driver prints at all (check with TextEdit). Re-test any other model or driver.

Acceptance criteria:
1. Windows, SPRT 80 mm: a bill prints at real size, whole width ("18.00 DH" and
   the full IF number), centered, logo above the name.
2. Auto-printed and reprinted kitchen tickets: same.
3. The ticket is cut after its content, not after 29.7 cm of blank paper.

Manual test (test-dev, on each computer with QZ Tray and the SPRT printer):
1. Hard-refresh /pos so the new bundle loads.
2. Take a takeaway order with one `Test ...` item; the kitchen ticket auto-prints.
3. In Orders, print the bill.
4. Check criteria 1 to 3; photo and the QZ log lines "Print resolution" and "Page layout"
   if anything is off.
5. Reprint the kitchen ticket from Orders; cancel the test order.

Patch file: `patches/48-qz-page-width.patch`. Commits: 0f65e85b, 15d93fd5, e4e9ce5c, c257f989.

### Patch 49 — One tap back to the default customer

Owner request (2026-11-05, ticket 39): after a loyalty scan (Patch 47), or any customer picked
by mistake, going back to the counter customer meant "Modifier" then typing "Client" in the
search, which opens the on-screen keyboard on the touch-screen tills.

Files touched: `pos/src/components/CustomerPicker.tsx` (customer card only), locales
(`customer.back_to_default`).

What it does: the customer card shows a second button, a circular arrow with the default
customer's name, next to "Modifier", when the POS Profile has a default customer (Patch 04,
`posProfile.customer`) and the order's customer is another one. One tap sets that default
customer, built the same way as Patch 04's `getDefaultCustomer` (id and name = the POS
Profile's customer). Same `disabled` lock as "Modifier": a sent order keeps its customer.
Delivery-platform orders show the platform picker instead of the card (CustomerSelect), so
the button never appears there.

Why it can't be done in `erp_restaurant`: the customer card and the order's customer are in
the POS React state; there is no server or configuration point.

Risk profile: low. A few lines in the card's markup (and `min-w-0` on the name, so a long
name wraps instead of squeezing the buttons); CustomerPicker.tsx is also changed by Patches
46 and 47 (git log since the pin). The card is also used by BillSplitDialog and the
waiter app, where the button behaves the same.

Acceptance criteria:
1. Loyalty customer set by a scan: the button "Client comptoir" (the till's default customer)
   is next to "Modifier"; one tap sets Client comptoir, with no keyboard.
2. Customer already the default: no button.
3. Order already sent to the kitchen (customer locked): the button is disabled like "Modifier".
4. Arabic: arrow mirrored, label read right to left; English and French labels.
5. Touch screen: the button is easy to hit (40 px high).

Manual test (test-dev, touch-screen till):
1. Hard-refresh /pos. New takeaway order: the card shows Client comptoir and no extra button.
2. Scan a loyalty card (or pick a customer): the button appears; tap it: Client comptoir is
   back, no keyboard opens.
3. Pick the customer again, add an item, send the order, reopen it from Orders: both buttons
   disabled.
4. Arabic once; the waiter app and the bill-split window once (same button).

Patch file: `patches/49-back-to-default-customer.patch`. Commit: 885d0054.

### Patch 50 — QZ Tray prints ESC/POS raster images drawn by the browser

Fix (ticket 04, owner printer tests 2026-11-05). Patch 48's 250 mm layout was right on one
Windows PC (driver at 600 dpi) and printed the whole bill 3x smaller on a second one (same
SPRT printer over Ethernet, driver at 203 dpi, QZ log "Print resolution = 203dpi",
"Paper area 0,0:226,841"). QZ's HTML print is sized by each PC's driver, so no fixed value
fits every till.

Files touched: `packages/core/src/print/qz.ts` (`printWithQz` data and config; new
helpers `htmlToEscPos`, `drawTicket`, `toBits`, `inlineImages`),
`packages/core/src/frappe/errors.ts` (`printDraw` message, `errorMessage` getter, on top of
Patch 46), `pos/src/main.tsx` (passes it translated), locales (`errors.print_draw` en/fr/ar)

What it does: every QZ Tray print (bill, kitchen tickets Patch 10, loyalty card Patch 47)
is drawn by the browser and sent as raw bytes, so no driver or Windows setting resizes it:
1. The HTML is laid out 80 mm wide in an SVG `foreignObject` and drawn on a canvas at
   8 dots per mm (203 dpi); pictures (logo, QR) are fetched and inlined as data URLs
   first (a picture that cannot be fetched is left out, the ticket still prints).
2. The printable 72 mm in the middle (576 dots) is kept, as a driver would; dots darker
   than luminance 160 print black; blank rows after the content are dropped (up to 60 cm
   drawn).
3. Sent as ESC/POS: `ESC @`, `GS v 0` raster bands of 256 rows, then `GS V 66 0` (feed
   and cut). QZ `type: 'raw', format: 'command', flavor: 'base64'`.
erp_restaurant's formats are unchanged (68 mm wide, 5 mm from the left of the 80 mm paper,
so 1 mm from the printable edge).

Why it can't be done in `erp_restaurant`: the bytes sent to QZ Tray are built in the
browser by the shared `@ury/core` print transport; erp_restaurant only supplies the HTML.

Risk profile: medium. Every QZ print in pos changes (frontend does not print). `qz.ts` is
also changed by Patches 10 and 41 (other functions). Depends on:
the printer understanding ESC/POS `GS v 0` and `GS V` (SPRT POS8811: Assumption, standard
for the model class); the Windows queue passing raw bytes (QZ raw); printable width 576
dots (SPRT self-test). The driver's paper size, resolution and Windows display scaling no
longer matter. If the queue drops raw jobs, QZ can print to the printer's IP on port 9100
(config change, not built). Paper cut now comes from the ticket, not the driver. A control
character in a note (invalid XML) would make the whole print fail with `errors.print_draw`;
a ticket longer than 60 cm is printed only up to 60 cm, without an error. Layout direction is
the format's: the formats set no `dir`, so an Arabic bill keeps the item left and the amount
right, as with Patch 48.
Checked locally (Chrome, test-dev origin, 2026-11-05): the bill HTML from the QZ log and an
Arabic sample draw to a 576-dot 1-bit image, logo inlined, canvas not tainted. Not run on
a printer.
Owner test 2026-11-05 (dev bench, a40851a1): prints correctly on both Windows PCs and on a
Mac (Patch 48's blank macOS ticket gone); cancelled ticket band and paper cut checked.
Known gap (same as Patch 48): with the printer off, Windows accepts the job and the POS
shows success, nothing prints. Arabic text not checked on paper yet.

Acceptance criteria:
1. On both Windows PCs, without changing their driver settings: a bill prints at real
   size, whole width ("18.00 DH" and the full IF number), logo sharp above the name.
2. Auto-printed and reprinted kitchen tickets: same; a cancelled ticket's black title
   band prints black with white text.
3. Each ticket is cut right after its content.
4. Arabic text in a ticket (for example an Arabic line note) reads right to left with joined
   letters. Bills themselves print in French when the POS is in Arabic (Patch 42).

Manual test (test-dev, on each PC with QZ Tray and the SPRT printer):
1. Hard-refresh /pos so the new bundle loads.
2. Take a takeaway order with one `Test ...` item; the kitchen ticket auto-prints.
3. Add an Arabic note on the line (for example بدون بصل) before sending, then print the bill.
4. Reprint the kitchen ticket, then cancel the order (cancelled ticket prints).
5. Check criteria 1 to 4; if nothing prints, send the QZ log of that print.

Patch file: `patches/50-qz-escpos-raster.patch`. Commit: eaca4c77.

### Patch 51 — Network printers by IP address, error when the printer is off

Fix (ticket 04, owner test 2026-11-05): with the printer off, the POS said "printed" and
nothing came out. QZ hands the job to the computer's print queue, which accepts it whatever
the printer's state, so QZ reports success (the job may print later, when the printer is
back on).

Files touched: `packages/core/src/print/qz.ts` (`printWithQz` queue, printer choice and
error in `printOne`), `packages/core/src/frappe/errors.ts` (`printerUnreachable`, on top of
Patches 46 and 50), `pos/src/main.tsx`, `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json`
(`errors.printer_unreachable`)

What it does: when the POS Profile's Kitchen Printer or Bill Printer
(`custom_kitchen_printer`, `custom_bill_printer`, erp_restaurant) is an IPv4 address, with an
optional port (`192.168.1.50`, `192.168.1.50:9100`), QZ opens a socket to the printer and
sends Patch 50's ESC/POS bytes directly (port 9100 unless given): no driver and no print
queue. Host names (`printer.local`) are not network printers: they are looked up as
installed printer names. If the socket fails (error text matching ConnectException / refused /
timed out / unreachable / no route to host / host is down; QZ Tray's own websocket errors such
as "Connection closed" are not mapped), the cashier gets the translated "The printer does not
answer" message through the existing print-failed messages. Prints from one POS tab run one at
a time (a kitchen ticket and a bill started together on the same printer IP would otherwise
compete for its single connection). A printer name or an empty field works as
before (queue, success even when the printer is off). erp_restaurant e1d6f53 describes the IP option
in the owner app placeholder and the desk field descriptions.

Why it can't be done in `erp_restaurant`: the QZ printer config is built in the browser by
the shared `@ury/core` print transport.

Risk profile: low to medium. Only tills whose printer field holds an IP address change.
Unknown: QZ's exact socket error text (unmatched errors are shown as QZ sends them; record it
from test step 4) and how long Windows or macOS waits before giving up on a printer that is
off (measure in step 4). Two POS tabs or PCs printing to the same IP at the same instant are
not queued together (Unknown whether the SPRT accepts a second connection). The printer needs a fixed IP address (set on the printer or reserved in the router).
iPads still need a PC with QZ Tray.

Acceptance criteria:
1. With the till's Kitchen and Bill Printer set to the printer's IP, kitchen tickets and
   bills print as with Patch 50.
2. Printer off: the POS shows "L'imprimante ne répond pas…" instead of success, and nothing
   prints later when the printer is turned back on.
3. Printer back on: printing works again without reloading /pos.
4. A till with a printer name still prints through the queue as before.

Manual test (test-dev, on a PC with QZ Tray):
1. Print the SPRT self-test page to read its IP address (or find it in the router).
2. /admin > Settings > Tills: set Kitchen and Bill Printer to that IP; open /pos in a new tab.
3. Take a takeaway order with a `Test ...` item and print its bill: criteria 1.
4. Turn the printer off, print the bill again: criterion 2; note how many seconds the error
   takes. Turn it on and wait: nothing should come out.
5. Print again: criterion 3.
6. With auto kitchen print on, send an order and print its bill straight away: both print.
   Cancel the test orders.

Owner test 2026-11-05 (test-dev): printing to the printer's IP works and the printer-off error
shows. Not recorded: QZ's exact error text and how long the error takes.

Patch file: `patches/51-network-printer-ip.patch`. Commit: f9b05da1.

### Patch 52 — Reflowgo in the tab titles

Feature (owner request 2026-11-05). Closes the "tab titles" item that Patch 15 left out:
the browser tabs said "URY POS" (/pos) and "URY" (/ury).

Files touched: `pos/index.html`, `frontend/index.html`, `self-order/index.html`,
`mosaic/index.html` (`<title>`), `mosaic/src/i18n.js` (`applyDocumentLanguage`, Patch 26)

What it does: the tabs read "Reflowgo - <screen>" in the user's language:

| Page | en | fr | ar |
|---|---|---|---|
| /pos (till, waiter app) | Reflowgo - POS | Reflowgo - Caisse | Reflowgo - نقطة البيع |
| /ury (management app) | Reflowgo - Management | Reflowgo - Gestion | Reflowgo - الإدارة |
| /order (customer QR app) | Reflowgo - Order | Reflowgo - Commande | Reflowgo - الطلب |
| /mosaic (kitchen screen) | Reflowgo - Kitchen | Reflowgo - Cuisine | Reflowgo - المطبخ |

/pos, /ury and /order: the title is a Jinja `{{ _("...") }}` rendered by Frappe in the
request's language (`frappe.lang`; a guest on /order gets the browser's language if the
site has it, else the site default), translated by the fr / ar rows in `erp_restaurant`
`translations/fr.csv` and `ar.csv`. Whole-title source strings so no desk word ("POS",
"Order") gets a new translation. /mosaic: "Reflowgo" in the HTML, then Patch 26 sets
"Reflowgo - " + its own "kitchen" text in the restaurant's default language.

Why it can't be done in `erp_restaurant`: the titles are text in the URY HTML entries;
`erp_restaurant` can only feed them values (Patch 15 pattern) or rewrite every response.

Not covered: the /apps tile and desk app switcher title "URY" (`ury/hooks.py`
`add_to_apps_screen`, `app_title`), the desk workspace "URY", the legacy /urypos page
(not built), print formats.

Risk profile: low. Applies after Patches 15 and 26: the patch file's context lines are
Patch 15's favicon / `app_logo_url` lines in the four HTML entries and Patch 26's
`restaurant_lang` line and `applyDocumentLanguage` in mosaic, so a conflict usually comes
from those lines, not upstream. On a conflict in an HTML entry, keep the Jinja title line.

Build: pos, frontend and self-order checked locally with Vite into a scratch folder: the
Jinja title is kept in the built HTML. Mosaic does not build locally (its Vite config needs
the bench's `sites/common_site_config.json`, also before this patch); `i18n.js` passes a
syntax check. The server deploy builds pos only (`POS_BUILD_CMD="cd pos && yarn build"`):
/ury, /order and /mosaic keep their old title until `yarn build` is run by hand in
`frontend`, `self-order` and `mosaic` (then clear-cache). erp_restaurant needs no migrate
for the translations; clear-cache.

Server check 2026-11-05 (test-dev, after deploy): /pos title "Reflowgo - Caisse" (fr),
"Reflowgo - نقطة البيع" with dir=rtl (`?_lang=ar`), "Reflowgo - POS" (`?_lang=en`).
/ury, /order, /mosaic still "URY", "Order", "Mosaic" (not rebuilt).

Acceptance criteria:
1. /pos, /ury, /order, /mosaic: no tab title contains "URY" or "Mosaic".
2. User language French: "Reflowgo - Caisse" (/pos), "Reflowgo - Gestion" (/ury).
3. User language Arabic: "Reflowgo - نقطة البيع" (/pos), "Reflowgo - الإدارة" (/ury). Check
   the words, not their order: the browser may show the mixed title as "نقطة البيع - Reflowgo".
4. /mosaic (site default French): "Reflowgo - Cuisine".
5. /order from a QR code: "Reflowgo - Commande", "Reflowgo - Order" or "Reflowgo - الطلب".
   Accepted: the title follows the phone's language (cookie, then Accept-Language, then the
   site default), not the QR app's own language switch (Patch 24), so an English phone on
   a French site shows "Reflowgo - Order" over a French app.

Manual test (test-dev): after deploy and clear-cache, open each page in a new tab as a
French user and read the tab title; switch the user's language to Arabic (and English),
reload /pos and /ury; open /order from the "Commande par QR" page in a private window.

Patch file: `patches/52-reflowgo-tab-titles.patch`. Commit: b55edd89.

### Patch 53 — Payment allowed after a failed bill print

Fix (owner request 2026-11-05): with the bill printer off (Patch 51 error) or QZ Tray not
running, the cashier could not take the payment. Payment needs `invoice_printed = 1`, which
`printOrder` only sets after a successful QZ print.

Files touched: `pos/src/pages/Orders.tsx` (`handlePrintOrder`), `pos/src/pages/Table.tsx`
(table print), `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json`
(`errors.print_failed_pay_anyway`)

What it does: the cashier still has to tap Print first (since Patch 83, Payment prints first on its own). When the bill print from Orders or
from the Tables page fails, the page calls URY's `qz_print_update` (`updatePrintStatus`, the
call a successful print makes: order marked printed, table freed) and shows "Addition non
imprimée : … Vous pouvez quand même encaisser."; Orders unlocks Payment as after a print
(Unbilled moves to Draft), Tables reloads so the table shows billed. If that call fails too
(server unreachable), the old print error shows and Payment stays blocked. `printOrder` is
unchanged, so the waiter app's bill print and the receipt printed after a payment keep
upstream behavior. Network-type tills (`print_type = network`) already allowed it upstream:
URY's server returns "Failed to …" text with success, and the POS marks the order printed.

Why it can't be done in `erp_restaurant`: the print happens in the browser and the Payment
button checks `invoice_printed` in the POS; the server never hears about a failed print.

Risk profile: low to medium (Orders.tsx and Table.tsx are busy upstream files). Accepted: a
failed print counts as printed, so the order is locked for non-billing users and an unpaid
table is freed, exactly as after a real print. Inherited from upstream: `qz_print_update` can
answer `{"status": "Failure"}` without an error, which is not checked (same as a successful
print).

Acceptance criteria:
1. Printer off: Print shows the "you can still take the payment" error, then Payment opens
   the payment dialog and the payment goes through.
2. QZ Tray closed (the iPad case): same as 1.
3. Without tapping Print, Payment still says "Veuillez imprimer la facture…".
4. Printer on: Print and Payment work as before (success message, no error).
5. A dine-in order printed from the Tables page with the printer off shows the table as
   billed and can be paid from Orders.
6. Waiter app: a failed bill print still shows its print error and does not lock the order.
7. French, Arabic (RTL) and English messages.

Manual test (test-dev, PC with QZ Tray, Bill Printer set to the printer's IP):
1. Turn the printer off. Take a takeaway order with a `Test ...` item, open it in Orders,
   tap Payment: criterion 3. Tap Print: criterion 1 message; tap Payment and pay cash.
2. Close QZ Tray, new order, Print then Payment: criterion 2. Reopen QZ Tray.
3. Turn the printer on, new order, Print and Payment: criterion 4.
4. Printer off, dine-in order on a table, print it from the Tables page: criterion 5.
5. Printer off, waiter account, print a table bill from the waiter app, then add an item:
   criterion 6.
6. Repeat step 1's message check in Arabic and English. Cancel or refund the test orders.

Browser check 2026-11-05 (test-dev, Claude): criterion 3 passed (INV-00049). Owner test
2026-11-05 (test-dev): criterion 1 passed (print fails, then Payment opens). Not checked yet:
criteria 2, 4 to 7. Known gap: a QZ print that never ends (waiting on QZ Tray's Allow prompt)
keeps Payment blocked; Patch 53 only acts once the print fails.

Patch file: `patches/53-pay-after-failed-print.patch`. Commit: 58994fbd.

### Patch 54 — Touch payment dialog: bill buttons, keypad, remise

Owner request 2026-11-06 (design handoff `docs/design/payment-prototype/HANDOFF.md` in the
workspace, written as "Patch 41" before that number was taken). The till is a touchscreen with
no keyboard: every number input in the payment dialog opened the system keyboard.

Files touched: `pos/src/components/PaymentDialog.tsx` (rewritten layout and input handling),
`pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (`payment.*` keys for the new controls,
`loyalty.points_exceed_max`, `loyalty.remove_points`; `payment.discount_placeholder`,
`discount_amount_placeholder`, `amount_placeholder` removed, nothing else used them);
erp_restaurant `pos_invoice_company_account.cash_payment_modes` (which methods are cash)

What it does: no field in the dialog is a text input, so the system keyboard never opens.
- Left column: cash row (amount button, `Exact`, clear), then either a 2×2 grid of bills
  (`BILLS = [20, 50, 100, 200]`, a constant at the top of the file, coloured after the notes)
  with `Autre montant`, or an on-screen keypad (`7 8 9 / 4 5 6 / 1 2 3 / . 0 ⌫` + tall
  `Valider`); then one row per other payment method (amount button, `Reste`, clear).
- Cash starts prefilled with what is left to pay (grey, "Montant exact") and follows the total,
  the remise, points and other methods while prefilled. The first bill tap replaces it (68
  order, tap 20 = 20), later taps add (white `× n` badge on the bill; no breakdown text in the cash field, so a
  long tally never hides the amount, owner 2026-11-06). "Montant exact" shows whenever cash equals what the other
  methods leave, prefilled or reached with bills (70 order, 20 + 50). A
  validated cash amount or a bill tap ends the prefill: the amount is never overwritten again
  (the old autofill effect overwrote it when the total changed). Prefilled cash is now derived
  in render, not written by an effect. A second tap on the same bill within 150 ms is ignored
  (double-firing touch panels).
- `Reste` gives a method what the others leave (prefilled cash counts as 0 and becomes 0).
- Remise (same condition as before: `enable_discount` and not a merged bill): one row button
  opens the keypad with a `%` / currency switch (last unit kept while the dialog is open);
  `> 100 %` or more than the base total shows the error in red in the keypad, which stays
  open; empty or 0 removes the remise; an X removes it. Same maths as Patches 07 and 09:
  `make_invoice` gets a percentage, a fixed amount converts with `value / baseTotal * 100`,
  whole-cent discount, round-to-half total and the Ajustement line.
- Loyalty points (Patch 47) use the same keypad (integers only, error above the maximum) with
  `Tout utiliser` and an X; behaviour and payload unchanged.
- Right column: Sous-total, remise, points, Total, Reçu, then a change panel: `À rendre` (green),
  `Manque` (amber, Pay disabled) or `Compte juste` (grey); Pay reads `Payer {left to pay}`
  (was the amount received, `Payer 100` on a 68 order).
- Supersedes the select-on-focus / `prefilledId` typing logic of Patches 19 and 23 and the
  two discount inputs of Patch 07. Patch 45 (hidden methods) and 47 (points, receipt print)
  keep their behaviour. The payload to `make_invoice` is unchanged: cash sent is what was
  tendered, as before.
- The cash method (bills, prefill, `Exact`) is found by type: erp_restaurant
  `cash_payment_modes` returns the enabled Mode of Payment of type Cash, never a platform or
  company-account method; the name "Cash" (URY's `DEFAULT_PAYMENT_MODE`) stays as fallback.
  Found on test-dev 2026-11-06: sites made by `new_site.py` call it "Espèces", so the first
  deploy showed no bills and no prefill (the old dialog's prefill had the same blind spot).
- Pay is disabled while the keypad is open, so a typed but not validated amount (remise, cash,
  points) is never dropped silently: the cashier taps Valider or closes the keypad first.
- Behaviour change: amounts can no longer be typed on a physical keyboard (Windows tills), only
  tapped on the keypad. Keyboard input on the keypad would be a separate owner decision.
- Keys left unused by the rewrite are kept in the locales (`payment.apply_discount`,
  `payment_methods`, `total_entered`, `short_by`, `change_due`, `errors.invalid_discount`,
  `loyalty.title`): harmless, and `common.apply` is shared.
- Layout targets 1024×768 landscape (976×720 dialog); below 1024 px wide the two columns stack
  and the dialog scrolls. The keypad stays left-to-right in Arabic.

Why it can't be done in `erp_restaurant`: the dialog is rendered by the POS React app; no
hook, field or API changes how it takes input. Only the cash-method lookup is in erp_restaurant.

Risk profile: medium. PaymentDialog.tsx is fully rewritten (upstream changes to it will not
merge; reapply by intent). Payment payload and server rules unchanged.

Acceptance criteria (68 MAD order):
1. Open: cash 68 grey "Montant exact", Pay enabled, "Compte juste".
2. Tap 20: cash 20, Manque 48, Pay disabled.
3. Tap 20, 20, 50: cash 90, badges `× 2` on 20 and `× 1` on 50, À rendre 22.
4. Tap 100, remise 10 %: total 61.20 (61.50 with round-to-half), cash still 100, change updates.
5. Remise 5 in amount: total 63, `make_invoice` gets about 7.35 %.
6. Remise 150 %: error, keypad stays open, nothing applied.
7. Tap 50 then `Reste` on card: card 18, Compte juste.
8. `Exact` after bills: back to 68 prefilled, badges cleared.
9. No action in the dialog opens the system keyboard (touch device).
10. Merged bill: no remise row.
11. Customer with points: points via the keypad and `Tout utiliser`, receipt as Patch 47.
12. Keypad open (remise typed, not validated): Pay disabled.
13. French, Arabic (RTL), English.

Manual test (test-dev, touch device or iPad, a `Test ...` item at 68 or any price):
run criteria 1 to 8 on one order (Exact and the clear X between steps), pay it cash and check
the POS Invoice payment rows (cash = tendered, change = À rendre). Pay one order split cash +
card. Pay one with remise 10 % and check the invoice's discount percentage. Type a remise without Valider: criterion 12. Open a merged
bill: criterion 10. If a draft can carry a discount saved on the invoice, remove it with the X
and pay: the POS Invoice total must match the dialog (not checked whether ERPNext keeps the
saved discount_amount when the percentage is 0). Scan a loyalty card on an order: criterion 11. Repeat 1 to 3 in Arabic and
English. Cancel or refund the test orders.

Local checks 2026-11-06 (Claude): eslint clean on the file, `tsc` no new errors (3 earlier ones
in ProductDialog, TableMergeDialog, Table), `yarn build` OK. Rendered in a throwaway local page
at 1024×768 with mocked data (no server): criteria 1 to 4, 6, 7 and Arabic seen as expected.
Not run: payment on a server, criterion 5 payload, 9 to 12, English, round-to-half.
fork-patch-guardian review 2026-11-06: Pay-with-keypad-open bug fixed, superseded notes added
to Patches 07, 19 and 23.
Browser check 2026-11-06 (test-dev, Claude in Chrome, desktop browser at about 1568×741, French,
till cash method "Espèces"; first deploy showed no bills, fixed by the cash-method lookup):
criteria 1, 2, 3, 4 (10 %: total 61.2, cash still 100, À rendre 38.8), 6, 7, 8 and 12 passed.
Paid INV-00052: POS Invoice saved with additional_discount_percentage 10, discount 6.8, grand
total 61.2, payment Espèces 100, change 38.8 (the dialog's figures); refunded from /admin as
INV-00053. INV-00051 (first deploy) cancelled. Second browser check 2026-11-06 (test-dev, after commit 8eb9f426): 50 order INV-00055, prefilled
50 with "Montant exact"; one 50 bill also shows "Montant exact"; 420 in bills shows the full
amount with no breakdown, counts on the badges. Order cancelled. Not checked: 5 (amount remise), 9 (touch device,
system keyboard), 10 (merged bill), 11 (loyalty), Arabic and English on the server (Arabic seen
only in the local render), round-to-half till.

Patch file: `patches/54-touch-payment-dialog.patch`. Commits: e1e1fd92, cash method by type: 50d83ec9, cash field without bill breakdown: 8eb9f426.

### Patch 55 — QZ Tray not running: translated message

Fix (owner report 2026-11-06): with QZ Tray closed, the bill print toast read "Addition non
imprimée : Unable to establish connection with QZ Tray. Vous pouvez quand même encaisser."
(QZ Tray's own English text inside Patch 53's message).

Files touched: `packages/core/src/print/qz.ts` (`qzError`, used by `loadQzPrinter` and
`printOne`), `packages/core/src/frappe/errors.ts` (`qzNotRunning`, on top of Patches 46, 50,
51), `pos/src/main.tsx`, `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json`
(`errors.qz_not_running`)

What it does: QZ Tray's errors "Unable to establish connection with QZ Tray", "A connection to
QZ Tray has not been established yet" and "Connection closed before response received" (QZ
Tray quit during a print) become "QZ Tray n'est pas lancé sur cet appareil, démarrez-le puis
réimprimez" in the till's language, in every message that shows a print failure (bill,
kitchen ticket, receipt, loyalty card). No final period: the text sits inside other messages.
Other QZ errors still show as QZ sends them (e.g. "Connection attempt denied by Local Network
Access restrictions", a Chrome permission).

Why it can't be done in `erp_restaurant`: the error comes from the QZ Tray websocket in the
browser (`@ury/core` print transport); the server never sees it.

Risk profile: low. Message mapping only; print and payment flow unchanged.

Acceptance criteria:
1. QZ Tray closed, Print on an order in Orders: "Addition non imprimée : QZ Tray n'est pas
   lancé sur cet appareil, démarrez-le puis réimprimez. Vous pouvez quand même encaisser."
2. Same in Arabic (RTL) and English.
3. QZ Tray running: prints as before.

Manual test (test-dev, PC or Mac with QZ Tray): close QZ Tray, open /pos in a new tab, take a
takeaway order with a `Test ...` item, Print in Orders: criterion 1. Switch the user to Arabic
and English and repeat: criterion 2. Start QZ Tray, Print again: criterion 3. Cancel the test
orders.

Build: `tsc --noEmit` and `vite build` (scratch folder) passed locally.

Browser check 2026-11-06 (test-dev, Claude, desktop without QZ Tray): cancelling an order showed
"Ticket cuisine non imprimé : QZ Tray n'est pas lancé sur cet appareil, démarrez-le puis
réimprimez…" in French. Not checked: other messages, Arabic, English.

Patch file: `patches/55-qz-not-running-message.patch`. Commit: 12b0a084.

### Patch 56 — QR orders validated at the counter before the kitchen

Ticket 40 (owner request 2026-11-06, choice B). Works with erp_restaurant `qr_validation.py`
(QR Order Request DocType, `custom_kitchen_on_payment`). Extends Patches 10, 24 and 43.

Files touched: `pos/src/components/SelfOrderListener.tsx` (Patch 43),
`pos/src/components/PaymentDialog.tsx` (on top of Patches 07, 09, 45, 47, 54),
`pos/src/pages/Orders.tsx` (`handlePrintOrder`, on top of Patches 10, 53), `pos/src/lib/print.ts`
(Patch 10), `pos/src/App.tsx` (`OpenOrderBridge` inside the Router),
`pos/src/i18n/locales/{en,fr,ar}.json` (`self_order.*`), `self-order/src/lib/api.ts`,
`self-order/src/hooks/useOrderingSession.ts`, `self-order/src/layouts/MobileQRLayout.tsx`,
`self-order/src/i18n.tsx` (Patch 24)

What it does:
1. Till (/pos): a customer QR table order no longer reaches the kitchen by itself. Its toast
   lists the lines with Valider / Refuser; Refuser asks a reason for the customer. Valider
   calls erp_restaurant `accept_qr_order` (URY's own add: lines on the table's order and the
   kitchen ticket) and prints the new kitchen ticket when auto print is on (Patch 10).
   Requests still waiting are loaded when the till starts, after a socket reconnect and after
   one is handled (`get_pending_qr_orders`; at most 5 toasts at once); a request handled on one
   till disappears from the others (`request_done` event). On the till the request toast has no
   close button (it is the only place the request shows). The waiter app (/pos/order and
   /pos/order/table/...; not /pos/orders) shows it without buttons, and the server refuses
   Valider / Refuser without a cashier or manager role.
2. A QR pickup order's toast says "touchez pour l'ouvrir, l'impression du ticket l'envoie en cuisine" (waiter
   app: "à encaisser avant la cuisine"). On the till, tapping a QR order toast (kind `order`;
   not the bill-request toast) opens Orders with that order selected (`OpenOrderBridge`, the
   listener sits outside the Router; same steps as Patch 08). While a dialog is open (payment,
   cancel...) a tap does nothing and the toast stays, so an open payment never switches order.
   An order beyond the Draft list's first page opens Orders with nothing selected (accepted). The print button next to Payment prints the bill, then calls erp_restaurant
   `release_held_kitchen_ticket` (owner 2026-11-06): the held kitchen ticket is created and,
   auto print on, every kitchen ticket of that QR pickup order not printed yet is printed. A
   failed kitchen print says "Appuyez à nouveau sur Imprimer avant d'encaisser": the next Print prints the bill
   and the still unprinted kitchen ticket (no "Réimprimer le ticket cuisine" needed). Other
   orders: one server read, nothing more prints. One kitchen print per order at a time (a
   double tap on Print prints it once). At payment the server re-reads the hold under a row
   lock, so paying right after Print never makes a second ticket. A server error (network, or
   erp_restaurant not deployed yet) shows one translated line. QR table orders are unchanged
   (Valider prints).
   Fallback, an order paid without printing it in Orders: the kitchen ticket is made by the
   payment; when `make_invoice` answers `kitchen_tickets`, the payment dialog prints it (auto
   print on). If the server could not create it (`kitchen_ticket_failed`; the payment is
   saved), the cashier sees "Paiement enregistré, mais le ticket cuisine n'a pas pu être créé.
   Prévenez la cuisine". Other orders: `make_invoice` answers nothing, nothing more prints.
3. Customer app (/order, mobile layout): the latest three requests with "En attente de
   validation au comptoir", "Validée par le comptoir" or "Refusée par le comptoir : <raison>";
   checks for the answer every 8 s while one waits. Pickup: "Payez au comptoir pour lancer la
   préparation." under the pickup code. Polling stops while the page is hidden and after
   20 minutes. Kiosk and tablet layouts unchanged (not used).

Why it can't be done in `erp_restaurant`: holding the order, accepting and the kitchen ticket
at payment are server side there; only the POS bundle can show buttons on the till and print
through QZ Tray after a payment, and only the customer app can show the waiting status (without
it a customer would see the order vanish and send it again).

Risk profile: medium. The payment dialog reads `make_invoice`'s answer (was ignored); the
listener calls three new erp_restaurant methods; every bill print in Orders makes one more
server call (after the print, not blocking it). No store change (the bridge uses the existing
`setSelectedStatus` / `selectOrder`). Conflicts on a URY bump: `Orders.tsx` `handlePrintOrder`
(on top of Patches 10 and 53) and the route list in `App.tsx` (often edited upstream). Deploy
erp_restaurant before the POS build (the Print call needs `release_held_kitchen_ticket`).

Acceptance criteria: ticket 40 (tasks/40-qr-orders-validated-at-counter.md), criteria 1 to 8.

Manual test: ticket 40, "Manual test" steps 1 to 10 (test-dev, till with QZ Tray and kitchen
printer, a phone for /order).

Build: `self-order` is not built by the deploy script: `cd apps/ury/self-order && yarn build`
on the server after this patch (as Patch 24).

Patch file: `patches/56-qr-orders-validated-at-counter.patch`. Commits: e167b246, 84234195 (toast opens the order, Print sends the pickup kitchen ticket).

Browser check 2026-11-06, follow-up (test-dev, Administrator, French, no QZ Tray; erp_restaurant faf1066,
ury 53c11e01): tapping the pickup toast opens Orders with that order selected; Print creates the
kitchen ticket at that moment (one KOT, hold cleared) and shows "Appuyez à nouveau sur Imprimer avant
d'encaisser" when the kitchen print fails; a second Print retries the kitchen print, still one KOT;
payment adds no second KOT; a toast tapped while the payment dialog is open does nothing and stays;
waiter app shows "à encaisser avant la cuisine" and a tap only closes the toast. Not checked: real
kitchen printer, double tap during a QZ print, Arabic / English, cart kept after a tap from /pos.

Browser check 2026-11-06 (test-dev, Administrator, Chrome without QZ Tray, French; erp_restaurant ea1725d):
table QR order shows the till toast with Valider / Refuser and no close button, nothing on the table or in
the kitchen until Valider; Valider adds the lines and creates one "New Order" kitchen ticket with only the
new lines (addition to a running table: no cancel ticket); a second Valider is refused; Refuser asks for a
reason, adds nothing; a pending request comes back after a reload and on /pos/orders with its buttons; Valider
on one till removes the toast on the other; the cashier stays logged in after Valider / Refuser. Pickup: toast
"à encaisser avant la cuisine", order held with no kitchen ticket, payment creates one ticket with both meals
and clears the hold; the same customer ordering again after paying is held again; cancelling it unpaid makes
no CANCELLED ticket. Kitchen printing only reached the "QZ Tray n'est pas lancé" message (no QZ here). Not
checked: Arabic / English (the till follows the user's language), waiter app, real printer, the new customer
app (/order not rebuilt), shift closing.

### Patch 57 — "Switch to Dashboard" translated in the till's user menu

Found in the e2e run of 2026-11-06 on test-dev2 (manual-tests/e2e-test-dev2-2026-11-06.md, finding 9).

Files touched: `pos/src/components/Header.tsx` (user menu entry that opens `/ury/dashboard`),
`pos/src/i18n/locales/{en,fr,ar}.json` (`header.switch_to_dashboard`: "Switch to Dashboard",
"Ouvrir la gestion", "الانتقال إلى لوحة الإدارة").

What it does: the menu entry was hardcoded in English; it now goes through `t()` like its
neighbours (`header.close_shift`, `header.switch_to_desk`).

Why it can't be done in `erp_restaurant`: the text is rendered by the POS bundle; erp_restaurant
server translations do not reach a hardcoded JSX string.

Risk profile: low. One string in Header.tsx, a high-churn upstream file also touched by Patches 01 and 15
(keep the conditional logo block); on a conflict, wrap the label in `t('header.switch_to_dashboard')` again.
Locale keys only otherwise.

Acceptance criteria: the till's user menu shows "Ouvrir la gestion" in French,
"الانتقال إلى لوحة الإدارة" in Arabic (right to left), "Switch to Dashboard" in English; the entry
still opens /ury/dashboard.

Patch file: `patches/57-switch-to-dashboard-translated.patch`. Commit: 2b20f509.

Browser check 2026-11-06 (test-dev2, Claude in Chrome, salma.demo, French): the user menu shows "Ouvrir la
gestion" (passed). Arabic and English not checked.

### Patch 58 — Table start time without zero padding

Found in the e2e run of 2026-11-06 on test-dev2 (finding 10): a busy table's card showed
"Démarré à : 19:00:3.152595".

Files touched: `packages/core/src/format.ts` (`formatInvoiceTime`).

What it does: Frappe sent the URY Table `latest_invoice_time` as "19:00:3.152595" (seconds not
zero padded). `new Date()` rejects it and the time-only pattern required two digits, so the raw
value was shown. The pattern now accepts one or two digits for minutes and seconds, and the card
shows "19:00".

Why it can't be done in `erp_restaurant`: the value is URY's own field, set by URY's POS Invoice
hooks and formatted in the POS bundle; reshaping it on the server would mean rewriting URY Table on
every order for a display problem.

Risk profile: low. Shared `@ury/core` helper used by the POS (TableCard, LayoutView) and the
management frontend (TableLayoutView): rebuild pos and frontend (`/ury` is not built by the deploy).
`format.ts` is also changed by Patch 16 (`formatCurrency`, `formatCompactCurrency`): on a conflict keep
both changes. The pattern only accepts more inputs; everything that matched before gives the same result.

Acceptance criteria: a table with an open order shows "Démarré à : HH:MM" on the Tables page and
in the layout view's side panel; an empty table still shows "—". The bug only shows when the order
started at seconds 0 to 9: check in the desk that the URY Table's Latest Invoice Time has seconds below
10 (else open another order) before reading the card.

Not covered: the waiter app's elapsed time (`pos/src/captain/components/CaptainTableCard.tsx`
`elapsedLabel`) passes the same time-only value to `new Date()` and gets nothing, padded or not
(upstream behaviour, unchanged).

Patch file: `patches/58-table-time-unpadded.patch`. Commit: 6c71435c.

Browser check 2026-11-06 (test-dev2): T1 card "Démarré à : 20:15" (start second 52, the unpadded case not hit
live); the deployed POS bundle carries the new pattern and not the old one. A table started at seconds 0-9:
not checked.

### Patch 60 — Currency symbol after the amount ("30 DH"), refreshed at each POS load

Ticket 54 (owner 2026-11-09). Patch 59 is reserved for ticket 50.

Files touched: `packages/core/src/format.ts` (`formatCurrency`, `formatCompactCurrency`, new exported
`withSymbol`), `packages/core/src/index.ts` (export), `frontend/src/utils/format.ts` (`formatCurrency`),
`pos/src/store/pos-store.ts` (`fetchPosProfile`, `fetchCurrencySymbol`), `pos/src/lib/pos-profile-api.ts`
(`Currency.symbol_on_right`).

What it does: erp_restaurant sets Currency MAD to symbol "DH" with "Show Currency Symbol on Right Side"
(`setup/currency.py`, after_migrate and new sites). The POS stores `symbol_on_right` next to the cached
symbol (localStorage `currencySymbolOnRight`) and `withSymbol` writes "30 DH" when it is on, wrapped in a
left-to-right isolate (U+2066 / U+2069) so an Arabic till still reads "30 DH"; off, it keeps "DH 30". The
symbol is refreshed at every POS load (in the background when one is cached): before, it was fetched only
when nothing was cached, so a changed Currency never reached an existing till. A failed refresh keeps the
cached symbol and side.

Why it can't be done in `erp_restaurant`: every amount in the till, the waiter app and /ury goes through
URY's formatter, which hard-codes `${symbol} ${value}`, and the cache lives in the browser; there is no
runtime configuration point for the side, and erp_restaurant cannot inject code into `/pos`.

Risk profile: medium. `pos-store.ts` is a high-risk file (small hunks in `fetchPosProfile` and
`fetchCurrencySymbol` only). `format.ts` is also changed by Patch 16 (symbol fallback lines) and Patch 58
(`formatInvoiceTime`, separate hunk): on a conflict keep Patch 16's fallback and Patch 60's side handling.
Shared `@ury/core`: rebuild pos and frontend (/ury is not built by the deploy). One extra Currency request
per POS tab load.

Not covered: /ury on a browser that never opened /pos (no cached side: "MAD 30"); the QR customer app
(customer phones have no cached keys); column labels using the currency code ("Prix (MAD)"); chart units
L / Cr.

Acceptance criteria:
1. After migrate, an existing till tab that still had "د.م." cached shows "30 DH" after one reload, without
   clearing storage: menu cards, order panel, payment dialog, Orders, Close Shift dialog.
2. The waiter app shows "30 DH".
3. /ury on the same browser shows amounts "1 234 DH" and chart axes "6.5k DH".
4. A Currency with symbol_on_right = 0 still shows "DH 30".
5. With the Currency request failing (DevTools, block the request), the cached "DH" and side are kept.
6. Arabic till: amounts read "30 DH" (left-to-right isolate).
7. No new strings (no en / fr / ar keys).

Patch file: `patches/60-currency-symbol-on-right.patch`. Commit: 7d464d58.

### Patch 61 — Till texts from the cashier course: language of dates and numbers, busy table opens its order

Ticket 55 batch 1 (owner 2026-11-10). Patch 59 was reserved for ticket 50, which needed no fork patch (unused).

Files touched: `packages/core/src/format.ts` (new exported `uiLocale`, `formatCurrency`, `formatInvoiceTime`),
`packages/core/src/index.ts` (export), `packages/ui/src/components/dialog.tsx` (hidden "Close" label),
`frontend/src/utils/format.ts` (`formatCurrency`), `pos/src/pages/Orders.tsx` (`formatDateTime`),
`pos/src/components/POSOpeningScreen.tsx` (`sessionStart`), `pos/src/components/TableCard.tsx` (card click),
`pos/src/components/OrderTabs.tsx` (tab label), `pos/src/components/Header.tsx` (shortcut hint),
`pos/src/i18n/locales/{en,fr,ar}.json`.

What it does:
1. Dates and amounts in the till's language (the `<html lang>` the POS and /ury already set), not the
   browser's: `uiLocale()` maps fr / ar / en to fr-MA / ar-MA / en-GB (the owner app's mapping). A French till
   in an English browser writes "26,5 DH" and "9 nov., 15:01" (Orders), the opening dialog's time, table
   start times; the Orders list uses a 12-hour clock only in English ("9 Nov, 3:01 pm"), table start times
   stay 24-hour. The QR customer app (/order) uses the same `formatCurrency`: its next manual build formats
   amounts in the customer app's language too.
2. A tap anywhere on a busy table opens its order (was: only the eye button), like a free table. The actions
   menu is wrapped so its clicks do not open the order; the eye and print buttons
   already stop their clicks, and the card footer stops any click on them (also a disabled print button
   on an iPad). A tap on the card while its menu is open still opens the order (the menu closes first).
   Restricted users (no dine-in) still cannot open it. A busy card keeps role="group" (its buttons stay
   separate for screen readers).
3. Close Shift texts with their accents (cloture, etre, ecriture, irreversible, deja ete, controle) and
   "pour ce service" in the opening help; "Agrégateurs" renamed "Plateformes" / "Platforms" / "منصات" and
   its "select a platform" message (owner decision 2026-11-09); QR toasts "articles : 2" instead of
   "2 article(s)".
4. Cart tabs shown as "Commande 1" / "Order 1" / "الطلب 1" (the stored name stays "Tab 1", so saved tabs and
   the store are unchanged); the "⌘ K" hint only on devices with a mouse (not on an iPad); the hidden "Close"
   label of every dialog's × in the screen's language (fr / ar, else English).

Why it can't be done in `erp_restaurant`: all of these are rendered by URY's React apps from their own code
and locale files; there is no runtime configuration point for the formatting locale, the table click or
these labels.

Risk profile: low to medium. Shared `@ury/core` and `@ury/ui` (rebuild pos and frontend; /ury and /order by
hand). `format.ts` is also changed by Patches 16, 58 and 60 (separate lines). `pos/src/components/Header.tsx`
is a high-conflict file (third patch on it, see the actively edited list): one hunk, the shortcut hint's class.
`TableCard.tsx`: check the merge / transfer menu and the footer after an upstream change there.

Acceptance criteria:
1. French till in an English browser: Orders "9 nov., 15:01", a Glovo price "26,5 DH", the opening dialog
   date in French; Arabic till: dates in Arabic with Latin digits; English: Orders "9 Nov, 3:01 pm".
2. Tables: a tap on a busy table opens its order in the cart; the actions menu (merge, transfer) still opens
   and acts without opening the order; a free table still opens a new order.
3. Close Shift dialog and its confirmation with accents; order type "Plateformes"; QR toast "articles : 2".
4. Cart tab "Commande 1"; no "⌘ K" on an iPad; screen reader reads "Fermer" on the ×.

Patch file: `patches/61-till-texts-and-busy-table.patch`. Commit: 6a998f34.

Browser check 2026-11-10 (test-dev, Administrator, French, Chrome on a laptop): Orders "6 nov., 17:25" and "61,2 DH" — passed; busy table T5: ⋮ menu opens without leaving the page — passed; a tap on T5's body opens its existing order (table T5, Cheese Burger 30 DH, "Mettre à jour la commande", no new order) — passed; cart tab "Commande 1" — passed; order type "Plateforme…" (cut off at the edge: ticket 55 item 11). Not checked: Close Shift texts on screen, ⌘ K on an iPad, Arabic and English, a restricted user, merge / transfer dialogs.

### Patch 62 — QR app prices like the till ("30 DH"), till numbers as in the owner app

Ticket 55 batch 2 (owner 2026-11-10).

Files touched: `self-order/src/lib/api.ts` (`OrderingContext`, `storeContext`), `packages/core/src/format.ts`
(new exported `numberLocale`, used by `formatCurrency`), `packages/core/src/index.ts` (export),
`frontend/src/utils/format.ts` (`formatCurrency`).

What it does:
1. QR customer app: erp_restaurant's `get_ordering_context` wrapper now returns the site currency's
   `currency_symbol` and `symbol_on_right`; the app stores them under the keys `@ury/core` formatCurrency
   reads (Patch 60), so a customer's phone shows "30 DH" (before: "DH 30" or no symbol, nothing cached).
2. Numbers in the till, the waiter app, /ury and the QR app use the owner app's format: space thousands,
   comma decimals, Western digits ("1 234,5"), also on an Arabic screen (`numberLocale`: fr and ar
   fr-FR, en en-GB). Patch 61's `uiLocale` keeps the dates in the screen's language (fr-FR / ar-MA / en-GB;
   fr-FR instead of fr-MA, same French dates).

Why it can't be done in `erp_restaurant`: the QR app formats prices in the browser from local storage only;
the server can send the symbol (erp_restaurant does) but only the app can store it. Number formatting is
in URY's shared formatter.

Risk profile: low. `self-order/src/lib/api.ts`: one helper and an optional field. Shared core: rebuild pos
and frontend; /ury and /order by hand on the server. /order and /pos share the same localStorage keys: on a
site whose till uses another currency than the site default, an open till tab shows the QR app's symbol
until its next reload (Patch 60 refreshes it on load); not the case on a MAD site. A QR session stored
before the deploy keeps no symbol until the customer scans again.

Acceptance criteria:
1. A phone that never opened the till, scanning a QR code: menu prices "30 DH", cart total "45 DH".
2. Till in French or Arabic: "1 234,5 DH" for a large amount, "26,5 DH" for a half dirham.
3. No new strings.

Manual test: (1) a phone or private window that never opened /pos scans a table QR code: menu "30 DH",
cart total "… DH"; (2) till in French: a large amount "1 234,5 DH"; in Arabic: "1 234,5 DH" with Western
digits; in English: "1,234.5 DH"; (3) /ury after its manual build: same formats.

Patch file: `patches/62-qr-currency-and-number-format.patch`. Commit: 13aa0fd5.

Browser check 2026-11-10: not checked in the QR app (needs the manual self-order build on the dev bench); the server sends currency_symbol / symbol_on_right (erp_restaurant 9c9f05d). Till numbers: not re-checked after the number-format change.

### Patch 63 — Till layout and small fixes from the cashier course, reason for removed items (ticket 55 batch 3)

Ticket 55 (owner "fix all", 2026-11-10).

Files touched: `pos/src/components/OrderTypeSelect.tsx` (order types wrap), `pos/src/components/PaymentDialog.tsx`
(loyalty label on two lines; refused discount put back), `pos/src/components/OrderPanel.tsx` (cart height in dvh,
footer shadow; removal reason: `handleSubmit(removalReason)`, the RemovalReasonRequired check, a second comment
window), `pos/src/components/ProductDialog.tsx` (10rem photo on a phone), `pos/src/components/POSClosingDialog.tsx`
and `pos/src/lib/pos-closing-api.ts` (loyalty points under the total), `pos/src/components/POSOpeningScreen.tsx`
("Réessayer" only after an error), `pos/src/store/pos-store.ts` (`resetOrderState`: covers back to 1),
`pos/src/captain/pages/CaptainTables.tsx` (waiter language switch), `pos/src/captain/pages/CaptainOrder.tsx`
(the same removal reason prompt in the waiter app), `pos/src/components/CommentDialog.tsx` and
`pos/src/lib/order-api.ts` (removal reason), `pos/src/i18n/locales/{en,fr,ar}.json`.

What it does:
1. Order types wrap on a second line instead of scrolling, so "Plateformes" is never cut.
2. Payment window: the loyalty button's label wraps on two lines ("166 points disponibles (83 DH)") instead of
   "166 points disponibles (…". A discount refused by the server (erp_restaurant `DiscountLimitError`, above the
   cashier's limit) puts the order's own discount back, so the summary no longer shows the refused remise, total
   and change; other errors leave the discount as typed.
3. Cart: the panel uses the visible height (`100dvh` where the browser supports it, through Tailwind's
   `supports-[height:100dvh]:` variant; `100vh` otherwise), so on an iPad the
   last lines and "Vider le panier" are not under the browser's bars; the Total footer has a shadow that shows
   the list scrolls behind it. The note placeholder is a short example ("Ex. : sans oignons, bien cuit").
4. Dish window: on a phone (waiter app) the photo is 10rem high, so a menu's options are not squeezed below it.
5. Close Shift: the part paid with loyalty points shows under "Total général" ("dont 38 DH en points
   fidélité"): points are not a payment method, so the rows below never added up to the total.
6. Opening window: "Réessayer" only after a failed load.
7. After an order is sent, the next cart starts at 1 cover (was the previous table's covers).
8. Waiter app: FR / ع / EN switch on the Tables screen; it sets the waiter's own language through
   erp_restaurant `owner_app.set_language` (the logged-in user only) and reloads.
9. Reason for items taken off after the kitchen ticket (ticket 55 item 8, owner 2026-11-10: allowed with a
   reason). With the till's "remove items" option on, erp_restaurant's sync_order wrapper refuses an update
   that reduces a sent item without `removal_reason` (`RemovalReasonRequired`, removal_reason.py); the cart
   then opens the comment window as "Motif du retrait" (required, 140 characters) and sends the order again
   with the reason, which erp_restaurant writes on the "Partially cancelled" kitchen tickets and the daily
   closing shows. `CommentDialog` gets optional title / label / placeholder / button text and a required mode.

Why it can't be done in `erp_restaurant`: all of it is the React till's own layout, state and labels; the
server only gets the distinct DiscountLimitError type (erp_restaurant pos_invoice_discount.py). For item 9 the
rule, the stored reason (URY KOT.custom_removal_reason) and the closing are in erp_restaurant
(removal_reason.py, sync_order wrapper); the fork only renders the prompt and resends.

Risk profile: medium. `pos-store.ts` is high-risk (two one-line hunks in `resetOrderState`); `OrderPanel.tsx` is
high-conflict (two class changes plus logic in `handleSubmit` and a second `CommentDialog` in the JSX).
The waiter app asks for the reason the same way (owner 2026-11-10). A stale tab that sends no
invoice for an occupied table is not checked (URY then picks the table's draft itself). Check the cart height on an iPad and a laptop after an upstream change there.

Acceptance criteria and manual test:
1. Till order panel: "Sur place", "À emporter", "Plateformes" all visible; payment window with a loyalty member:
   the label on two lines, not cut.
2. As a cashier capped at 10 %, a 20 % discount: the refusal message, then the summary shows no remise.
3. iPad: five lines in the cart: scroll to "Vider le panier"; the footer shadow is visible.
4. Waiter app on a phone: a menu with choices: the photo is small and the options are readable.
5. Close Shift on a day with a payment in points: "dont … en points fidélité" under the total.
6. Opening window: no "Réessayer" on a fresh dialog.
7. Till only (the waiter app never calls resetOrderState): a table order for 2 covers sent, then a new
   order: covers 1. Known gap, not a regression: a held tab updating a table order comes back with 1 cover
   (tabs do not store covers).
9. A dish's note field shows "Ex. : sans oignons, bien cuit".
10. A payment refused for another reason (e.g. stock) keeps the typed discount.
8. Waiter app: tap ع: the app reloads in Arabic; tap FR: back to French.
11. Till option "remove items" on (owner app Paramètres > Caisses): a table order with 3 burgers sent, change to
    1, send: the "Motif du retrait" window; empty reason: the button stays off; "erreur de saisie": the order is
    updated, the kitchen gets its cancel ticket, /admin closing shows "Motif : erreur de saisie" under the
    removed burgers; the "New Order" ticket of items added in the same send has no reason. Option off: URY's
    refusal as before. Waiter app with the option on: reducing a sent item opens the same reason window, then
    the order is updated.

Patch file: `patches/63-till-layout-and-small-fixes.patch`. Commit: 38f123d4.

### Patch 64 — French: "Adresse" instead of "Succursale"

Ticket 61 (owner 2026-11-11: the product says "Adresse" / "Adresses" for a branch in French, like the owner app).

Files touched: `pos/src/i18n/locales/fr.json` (4 values), `frontend/src/i18n.ts` (13 values). Text only, no
key and no code changes; English and Arabic unchanged.

What it does: every French "succursale(s)" in the till, the waiter app and /ury reads "adresse(s)" ("Adresse",
"Aucune adresse sur le profil PDV", "Sélectionner l’adresse active", "Nom de l’adresse"...). In /ury the
branch form's postal address field becomes "Adresse postale", so the form does not show two "Adresse" fields.
/ury values in single quotes use the typographic apostrophe (’), as the file already does elsewhere.

Why it can't be done in `erp_restaurant`: these texts are compiled into the till and /ury bundles from the
fork's locale files; erp_restaurant's Frappe translations only reach server messages and the desk. The
owner app and the server messages are renamed in erp_restaurant (frontend/src/locales/fr.ts, translations/fr.csv).

Risk profile: low. Locale values only; an upstream change to those keys shows as a conflict in the same lines.

Acceptance criteria and manual test:
1. Till in French: the opening window's branch line reads "Adresse"; the messages "Aucune adresse sur le profil
   PDV", "Aucun profil PDV … à cette adresse" and the platform payment message ("… à cette adresse") say
   "adresse".
2. /ury in French (after its manual `yarn build` in apps/ury/frontend): branch selector and branch form read
   "Adresse", "Nom de l’adresse", "Adresse postale".
3. Waiter app in French (shares fr.json): no "succursale".
4. English and Arabic unchanged.

Patch file: `patches/64-french-adresse-instead-of-succursale.patch`. Commit: 64bf1178.

Browser check 2026-11-11 (test-dev, after the dev deploy, ury 98869fd8): the till's French chunk contains "Aucune
adresse sur le profil PDV" and no "succursale" (bundle read, the till screens themselves not opened). Not
checked: the opening window and the waiter app on screen, /ury (needs its manual `yarn build` on the server),
English and Arabic.

### Patch 65 — Orders goes back to the till after a payment

Owner request 2026-11-11: once a payment is confirmed on /pos/orders, the cashier lands on /pos for the next order.

Files touched: `pos/src/components/PaymentDialog.tsx` (optional `onPaid` prop, called after a successful
`make_invoice` instead of reloading the order list), `pos/src/pages/Orders.tsx` (passes `onPaid={() => navigate('/pos')}`).

What it does: after the success toast, the receipt print (Patch 47) and the QR pickup kitchen ticket print
(Patch 10) have started, the dialog closes and the till opens /pos. A failed payment keeps the dialog open with its
error, as before. Prints already started keep running (they are not tied to the Orders page).

Why it can't be done in `erp_restaurant`: page navigation inside the POS React app after a payment; no server
response or configuration point controls it.

Risk profile: low. One optional prop; Orders is the only caller of PaymentDialog.

Acceptance criteria and manual test:
1. Orders, select a printed order, Payment, confirm: success toast, the till's order screen opens (URL /pos/pos)
   with an empty cart. An order also open as a held tab stays held (as before).
2. Payment refused (e.g. discount above the cashier's limit): dialog stays open with the error, still on Orders.
3. Payment with loyalty points on a QZ till: receipt still prints after the redirect.
4. Back to Orders: the paid order is under Recently Paid.

Patch file: `patches/65-orders-back-to-till-after-payment.patch`. Commit: 879bcaa2.

Browser check 2026-11-11 (test-dev, after the dev deploy, ury e5cc58f8, French): takeaway order INV-00078 (Coca-Cola
8 DH) confirmed, Orders opened on it, printed, paid in cash: toast "Paiement réussi : 8 DH reçu" and the till opened
/pos/pos with an empty cart (step 1 passed); back in Orders, INV-00078 under "Payé récemment" (step 4 passed). Refunded
from /admin/pos afterwards (INV-00079). Not checked: a refused payment (step 2), a points payment with the receipt on a
QZ till (step 3), Arabic and English (no new text), iPad.

### Patch 66 — Inside the Reflowgo app, tickets print through the app instead of QZ Tray

Ticket 89 (owner request 2026-11-17; decisions 2026-11-02 and 2026-11-12): the iPad till runs in the Reflowgo
app (a web view around the site). No QZ Tray exists on iPad; the app prints raw bytes itself to a LAN printer
on port 9100.

Files touched: `packages/core/src/print/qz.ts` (`reflowgoApp`, `printInApp`, first lines of `printOne`),
`packages/core/src/frappe/errors.ts` (`appPrinterNeedsIp`, on top of Patches 46, 50, 51 and 55),
`pos/src/main.tsx`, `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json` (`errors.app_printer_needs_ip`)

What it does: the app sets `window.ReflowgoApp` (`print(host, data)`) before the page's scripts. When it is
there, `printOne` skips QZ Tray entirely (no certificate call, no websocket): the ticket is drawn as in
Patch 50 and its base64 ESC/POS bytes go to the app with the printer's IP address (the Kitchen / Bill Printer
of the POS Profile, as in Patch 51). The app answers ok or an error code: `no_answer`, `send_failed` and
`bad_address` (and no answer within 30 s) become Patch 51's "The printer does not answer"; `too_large` and
`bad_request` become Patch 50's "could not be prepared". A printer set by name, an empty printer or a port
other than 9100 gives the new message "In the Reflowgo app, the printer must be set by its IP address".
Any other code from the app (`busy`: too many tickets waiting; `not_allowed`: the person at the iPad refused
printing to that address when the app asked, once per new address) also shows "The printer does not
answer". Patch 51's one-job-at-a-time queue is kept. In a normal browser nothing changes
(`window.ReflowgoApp` is absent). Every caller of `printWithQz` (bill, kitchen tickets, loyalty card, receipt
after a points payment) goes through it. The till still needs "QZ printing" on and a QZ host set: the callers
refuse an empty host before reaching `printWithQz` (erp_restaurant `setup/qz_host.py` defaults it to
"localhost"); the app never connects to it. The waiter app still prints nothing (existing gap).

Why it can't be done in `erp_restaurant`: the ticket is drawn in the browser and handed to QZ Tray by the
shared `@ury/core` print transport inside the POS bundle; nothing on the server can redirect that call to
the app.

Risk profile: low for browsers (one `window` lookup before the unchanged QZ path); the app path is new.
`qz.ts` is shared with Patches 10, 41, 50, 51 and 55. Patch 50 draws the ticket through an SVG
`foreignObject` on a canvas and reads it back; the app's web view is WebKit, the only engine where that read
could be refused. Checked 2026-11-17 on the iPad simulator (iOS 27.2) with a small HTML sample: drawn and
read back. A real ticket on a real iPad is still to check.

Acceptance criteria and manual test (iPad simulator or iPad with the Reflowgo app, test-dev):
1. Till printers set to an IP address: Print on an order sends the bill to that address (ESC @, GS v 0
   bands, cut) and the till says printed; kitchen tickets too.
2. Nothing answers at the address: "L'imprimante ne répond pas…", never success.
3. A printer set by name: "Dans l'application Reflowgo, l'imprimante doit être réglée par son adresse IP…".
4. In Chrome on a PC with QZ Tray: prints as before.
5. An empty printer and `192.168.1.50:9101` give the message of step 3; check it in Arabic (RTL) and English.
6. Loyalty card print and the receipt after a points payment print through the app too.

Patch file: `patches/66-print-through-reflowgo-app.patch`. Commit: a87002dc.

### Patch 67 — The till's categories column can be closed

Ticket 90 (owner request 2026-11-17): on an iPad the categories column (256 px) and the order panel (384 px)
leave too little width for the dishes on /pos/pos.

Files touched: `pos/src/pages/POS.tsx` (`categoriesOpen`, `toggleCategories`, `chipClass`, the button and the
category chips in the filter row, a wrapper around `<Sidebar>`), `pos/src/i18n/locales/en.json`,
`fr.json`, `ar.json` (`pos_sidebar.hide_categories`, `pos_sidebar.show_categories`)

What it does: a round button at the start of the filter row closes and reopens the categories column. Closed, the
column is hidden with CSS (a wrapper `div`, `contents` when open) and the categories show as chips after the "All" / "Special" filters ("All Items" plus
one chip per category, same `selectedCategory` state, row scrolls sideways). The choice is kept in localStorage
(`pos_categories_open`); without one the column starts closed below 1280 px and open from 1280 px. The icon is
mirrored in Arabic. The existing filter buttons now take their classes from the shared `chipClass`
(`whitespace-nowrap shrink-0` added, so they keep their width when the row scrolls). On wide screens the only
difference is the button itself, always shown (32 px, the chips' height). A 12.9" iPad in landscape (1366 px)
starts open. The till's "clear cache" (`localStorage.clear()` in `Header.tsx`) resets the choice to the width
default.

Why it can't be done in `erp_restaurant`: page layout inside the POS React app; no server setting or injected
style can add the button and the chips.

Risk profile: low. `POS.tsx` only (store fields read, filter row, `<Sidebar>` line; also carried by Patches 37
and 40); no store or order code touched.

Acceptance criteria and manual test (test-dev, /pos/pos):
1. iPad landscape, first visit: column closed, chips filter the dishes.
2. The button opens and closes the column; the choice survives a reload.
3. 1280 px or wider, first visit: column open as before.
4. Arabic: button at the right end, icon mirrored.
5. Menu disabled (no open shift): chips disabled.

Patch file: `patches/67-till-categories-toggle.patch`. Commit: c02ef230.

Browser check 2026-11-17 (test-dev, Chrome at 1512 px wide, French, after the dev deploy, ury ff4e7920): first visit
with no saved choice: column open, button "Masquer les catégories" (step 3 passed). Button: column closed, the
dishes area goes from 840 to 1096 px, chips "Tous les articles" + 6 categories; the "Tacos" chip shows the 3 tacos;
the choice is kept after a reload (steps 1 and 2 passed, except the closed default under 1280 px: the window could
not be made narrower). Right-to-left layout forced on the page (texts still French): button at the right end, icon
mirrored, chips right to left, column on the right when open (layout of step 4 passed). Not checked: the closed
default on an iPad or a narrow window, real Arabic texts, chips while the menu is disabled (step 5), the till
inside the Reflowgo app.

### Patch 68 — Table transfer window: the buttons stay in view

Ticket 92 follow-up (owner request 2026-11-17): in the waiter app on a phone the "Transférer la table" window
lists every free table of the address, so "Annuler" and "Transférer" were below the list and the waiter had to
scroll to the end after picking a table.

Files touched: `pos/src/components/TableTransferDialog.tsx` (a wrapper around the error line and `DialogFooter`;
`pb-4` on the list block)

What it does: the error line and the footer buttons sit in a `sticky bottom-0` block (white background, top
border, the window's bottom corners) inside the window, which is already the scrolling box
(`overflow-y-auto` on `DialogContent`). The table list scrolls under it; the buttons are always visible, with a
short list too (nothing moves then). Same component in the till's Tables page and in the waiter app
(`captain/pages/CaptainOrder.tsx`), so both get it. No text, no logic and no shared `@ury/ui` file changed.

Why it can't be done in `erp_restaurant`: layout of a window inside the POS React app. `erp_restaurant` could
inject a stylesheet into /pos (as release_watch.py injects its script), but the error line and the footer are two
siblings with no wrapper and no stable selector (Tailwind utility classes only): a rule keyed on compiled class
names would hit every dialog footer of the till, could not pin the error line with the buttons, and would break
silently on a rebuild or a pin bump.

Risk profile: low. One component, classes only (also carried by Patch 46 for its texts). With a short list the
only visible difference, in the till too, is a divider line and more space above the buttons.

Acceptance criteria and manual test (test-dev):
1. Waiter app on a phone (or a narrow window), an order sent on a table, ⋮ > "Transférer la table" with more free
   tables than fit: "Annuler" and "Transférer" are visible without scrolling and stay while the list scrolls.
2. Pick a table at the top of the list: "Transférer" is enabled and moves the order without scrolling.
3. Till, Tables page, ⋮ > "Transférer la table": same window, same behaviour.
4. A refused move (for example the destination taken meanwhile): the red message shows above the buttons.
5. Arabic: buttons mirrored as before, still pinned.

Patch file: `patches/68-table-transfer-sticky-buttons.patch`. Commit: b033c808.

Browser check 2026-11-17 (test-dev, Chrome window 500 px wide, French, Administrator, after the dev deploy, ury 447034c8): waiter app, order of table T3, ⋮ > "Transférer la table": 12 free tables in two rooms, "Transférer" and "Annuler" visible under the list at opening and still there after scrolling to the last table, a divider line above them (step 1 passed); picking TR1 turns "Transférer" blue (step 2 up to the button: the move was not confirmed, the order on T3 was not a test order of this check); "Annuler" closes the window, nothing moved. Not checked: the till's Tables page (step 3: at 500 px the till shows its "Desktop Only" screen), a refused move (step 4), Arabic (step 5), a real phone, landscape, the keyboard open on the search field.

### Patch 69 — The waiter app prints the kitchen ticket of the order it sends

Ticket 93 (owner report 2026-11-17: an order sent from the waiter app printed no kitchen ticket, in the browser
and in the Reflowgo app). Closes the "Known gap" of Patch 10.

Files touched: `pos/src/captain/pages/CaptainOrder.tsx` (`handleSend`: the print after a successful
`sync_order`; import of `printKitchenTickets`), `pos/src/i18n/locales/en.json`, `fr.json`, `ar.json`
(`captain.kitchen_print_failed`)

What it does: after the waiter app's `sync_order` succeeds (new order or update), when the POS Profile has
"Auto-print Kitchen Ticket" on, the device that sent the order prints the order's unprinted kitchen tickets with
Patch 10's `printKitchenTickets` (same server calls, same "Kitchen Ticket" format, marked printed once printed),
in the background: the waiter goes back to the tables at once. Transport as for the till: inside the Reflowgo
app to the Kitchen Printer's IP (Patch 66), on a PC through QZ Tray (Patches 50 and 51). A failed print shows
"Ticket cuisine non imprimé : <reason>. Prévenez la cuisine." and leaves the ticket unprinted, so it still prints
with the till's next send of that order or from the till's "Reprint kitchen ticket", as before this patch.
A phone or tablet in a plain browser has neither QZ Tray nor the app: it gets that message on each send.

Why it can't be done in `erp_restaurant`: the print is started by the POS React app on the device that holds the
printer connection (QZ Tray or the app's bridge); the server cannot reach a printer in the restaurant and
`erp_restaurant` already provides the tickets (`api/kitchen_print.py`, unchanged).

Risk profile: low to medium. One call added after a successful send in `CaptainOrder.tsx` (also carried by
Patches 17, 22, 23, 46 and 63); no store or order payload change. Any second print request for that order while
the first is still printing can print the same ticket twice before it is marked printed: a till send, the till's
Valider or cancel of that order, or the same waiter sending again (same window as two tills today). On a conflict
in `handleSend`, keep the block between the Failure return and `clearTableOrder()`. The comments in
`pos/src/components/SelfOrderListener.tsx` still say the waiter app prints no kitchen tickets (file not touched).

Acceptance criteria and manual test (test-dev, till "Test Dev" with auto-print and a Kitchen Printer):
1. Waiter app in the Reflowgo app, printer set by IP: send a new order on a free table: the kitchen ticket prints
   once, the app is back on the tables without waiting. (A device printing for the first time asks "Autoriser
   l'impression ?" in the app; a PC needs QZ Tray with override.crt.)
2. Add an item to that order and send: only the added item prints ("Order Modified" ticket).
3. Waiter app in a PC browser with QZ Tray: same two steps.
4. Printer off or QZ Tray closed: the waiter sees "Ticket cuisine non imprimé : ... Prévenez la cuisine."; the
   order is saved; the till's "Reprint kitchen ticket" prints it.
5. Auto-print off on the till: nothing prints, no message. After changing the till's settings, open a new tab
   (or restart the Reflowgo app): the first reload still uses the tab's saved copy of the till.
6. The till's own sends still print once (Patch 10 unchanged).
7. Arabic and English: the failure message.

Patch file: `patches/69-waiter-app-prints-kitchen-ticket.patch`. Commit: 6cff7d7f.

Browser check 2026-11-17 (test-dev, Chrome on the owner's Mac with QZ Tray, French, Administrator, till "Test Dev": auto-print on, Kitchen Printer "SPRT 80mm Series"): waiter app, free table T1, 1 Frites sent: back on the tables at once, the console shows the QZ Tray connection 2 seconds after the send and the ticket KOT-URY-00053 is marked printed 7 seconds after it; no failure message (step 3, first half: passed up to the print job; paper not seen by Claude). The order was cancelled from the till's Orders (its "Cancelled" ticket marked printed too), T1 free. Not checked: paper, an added item (step 2), the Reflowgo app (step 1), printer off or QZ Tray closed (step 4), auto-print off (step 5), a till send (step 6), Arabic and English (step 7), a waiter's login (Administrator holds every role), a phone browser without QZ Tray.

### Patch 70 — The waiter app has a logout button

Ticket 93 (owner report 2026-11-17: "there is nowhere for the waiter to log out"). The till's logout is in its
header menu (`pos/src/components/Header.tsx`), which the waiter app does not show; a waiter could only log out by
typing another address, and a shared phone or tablet stayed on the previous waiter's account.

Files touched: `pos/src/captain/pages/CaptainTables.tsx` (`WaiterLogoutButton`, placed after "Actualiser" in the
header; imports `LogOut` and `logout`)

What it does: an icon button at the end of the waiter Tables header (label "Déconnexion" for screen readers).
Two taps, so a slip on a phone does not log the waiter out in the middle of a service: the first tap turns it
red with the word "Déconnexion" for 4 seconds, the second calls `@ury/core` `logout()` (as the till does),
clears the tab's sessionStorage (the saved till profile, as `POSOpeningScreen.tsx` does, so the next user of a
shared device starts fresh) and opens plain `/login`: erp_restaurant `staff_routes` sends whoever logs in next to
their own screen, so a cashier using the device after a waiter is not left in the waiter app. The button is
disabled while the logout request runs. A failed logout shows the till's existing message. No new text
(`header.logout`, `errors.failed_logout`); the icon is mirrored in Arabic. The header's button group now wraps
(`flex-wrap justify-end`), because the red label does not fit beside the title, the language switch and
"Actualiser" on a 360 px phone in French or Arabic (estimated from the classes, not measured).

Why it can't be done in `erp_restaurant`: a button inside a page of the POS React app; nothing on the server
decides what that header shows.

Risk profile: low. One component added to `CaptainTables.tsx` (also carried by Patches 17, 46 and 63), no store
or order code.

Acceptance criteria and manual test (test-dev, /pos/order as a waiter):
1. The Tables header shows the logout icon after "Actualiser", on a phone too (nothing wraps or is cut).
2. One tap: the button turns red with "Déconnexion"; no tap for 4 seconds: it goes back to the icon, still logged in.
   At 360 px wide in French and Arabic the red label is fully visible (the buttons may go on two lines), with no
   sideways scroll.
3. Second tap within 4 seconds: the login page opens; logging in again as the waiter lands on /pos/order, as a
   cashier on /pos.
4. Arabic: icon mirrored, "تسجيل الخروج"; English: "Logout".
5. Inside the Reflowgo app: same, and the app's login page shows afterwards.

Patch file: `patches/70-waiter-app-logout.patch`. Commit: 801da0d4. Follow-up 03ac6833 (label red under hover).

Browser check 2026-11-17 (test-dev, Chrome 1920 px wide, French, Administrator, ury 51f88479): the logout icon is at the end of the waiter Tables header after "Actualiser"; one tap shows "Déconnexion" next to the icon and it goes back to the icon after 4 seconds, still logged in (step 2, wide screen only). Without the mouse over it the label is red; under the mouse it was dark (the button's hover colour): fixed in 03ac6833 (`hover:text-red-600`), deployed, not looked at again. Not checked: the second tap and the login page (step 3: it would have logged the owner's browser out of test-dev), 360 px in French and Arabic, Arabic, English, the Reflowgo app, a failed logout.

### Patch 71 — The waiter app's note window shows the tapped item's note

Owner report 2026-11-18: in the waiter app, tapping an item under "Déjà commandé" opened the note window empty
the first time, and afterwards it showed the note of the item tapped before; closing and reopening showed the
right note. Cause: `CommentDialog` copies `initialComment` into its state only when it is first created
(`useState(initialComment)`), and `CaptainOrder.tsx` keeps one note window mounted for every line (it only
hides it while closed), so the text box kept the first value it was given.

Files touched: `pos/src/captain/pages/CaptainOrder.tsx` (one `key` on the line-note `CommentDialog`)

What it does: the note window gets a `key` per line (`noteEditingLine.uniqueId`, a fixed key while closed), so
React builds a new window each time a line is tapped and the text box starts from that line's note. Same
technique as Patch 63's removal-reason window. `CommentDialog.tsx` (shared with the till) is unchanged. No new
text.

Why it can't be done in `erp_restaurant`: the text box value of a React window in the POS app; the server is
not involved.

Risk profile: low. One attribute in `CaptainOrder.tsx` (also carried by Patches 17, 46, 63, 68 and 69).

Acceptance criteria and manual test (test-dev, /pos/order, a table with two sent items with different notes):
1. Tap the first item: the window shows its note, at the first opening.
2. Close, tap the second item: the window shows the second item's note, not the first's.
3. Tap an item without a note: the box is empty.
4. Change a note and save, tap the same item again: the new note shows. Cancel after typing: the next opening
   shows the saved note, not the typed text.

Patch file: `patches/71-waiter-note-dialog-value.patch`. Commit: 2d4f0fd9.

Browser check 2026-11-18 (test-dev, Chrome 500 px wide, French, Administrator, ury a7ef21ec): T1 order with
Coca-Cola "Note A sans glace" and Frites "Note B bien cuites" sent, then under "Déjà commandé": step 1 passed
(first tap on Coca-Cola shows Note A), step 2 passed (Frites next shows Note B, not Note A), step 3 passed (T3's
Frites without a note: empty box), step 4 passed (Cancel after typing " XYZ" shows Note B again; "Note C" saved
shows Note C on reopening; not sent). Test order INV-00084 cancelled, T1 free. Not checked: Arabic, English, a
real phone, the waiter's own login.

### Patch 72 — The waiter order header keeps its actions button on a phone

Owner report 2026-11-18 (iPhone, about 370 px wide): on a table's order page in the waiter app, the ⋮ button
(reprint kitchen ticket, move table, change waiter, print the bill) was pushed off the right edge of the screen,
so the waiter could not print the bill. The header row (back button, "Table T4" with "Modification de la
commande", the Menu / Commande switch with its count, ⋮) needs about 470 px.

Files touched: `pos/src/captain/pages/CaptainOrder.tsx` (header classes and the two tab buttons),
`pos/src/captain/components/CaptainActionsMenu.tsx` (menu anchored with `end-0` instead of `right-0`)

What it does: the right group (switch and ⋮) never shrinks (`shrink-0`); the title block can shrink and cuts
"Table …" and the subtitle with "…" (`min-w-0`, `truncate`); under 420 px the Menu and Commande tabs show only
their icon (and the count badge); the label stays readable by screen readers (`sr-only`, shown again from 420 px
with `not-sr-only`), so the count is still announced. From 420 px nothing changes; the desktop layout (`lg:`)
hides the switch as before. The ⋮ menu is anchored to the button's inner side (`end-0`), so in Arabic, where ⋮
is at the left edge, it opens towards the screen instead of past its left edge. No new text.

Why it can't be done in `erp_restaurant`: layout of a page of the POS React app.

Risk profile: low. Classes and one wrapper span per tab in `CaptainOrder.tsx` (also carried by Patches 17, 46,
63, 68, 69 and 71); one class in `CaptainActionsMenu.tsx`.

Acceptance criteria and manual test (test-dev, /pos/order, a table with an order):
1. At 360 and 375 px wide (French and Arabic): the ⋮ button is fully visible, opens its menu, and "Imprimer
   l'addition" prints; the tabs show icons, the Commande count is readable; no sideways scroll.
2. At 430 px: tab labels shown, ⋮ visible.
3. Tapping each tab still switches between Menu and Commande.
4. Arabic: ⋮ on the left edge, fully visible; its menu opens inside the screen.
5. A long table name (or a 2-digit count): the name is cut with "…", ⋮ still visible.

Patch file: `patches/72-waiter-header-phone.patch`. Commit: 47526e0b.

Browser check 2026-11-18 (test-dev, ury b2763c81, Administrator in French, T3's order loaded in same-site frames
360, 375 and 430 px wide, since the Chrome window cannot go below 500 px): ⋮ fully visible at 312-348, 327-363 and
382-418 px, no sideways scroll at any width; tabs icon-only with the count at 360 and 375 px (40 and 68 px wide),
labels shown at 430 px; title "Table T3" kept, subtitle cut with "…"; the ⋮ menu opens at 124-348 px with
"Transférer la table", "Changer de serveur", "Imprimer l'addition" (step 1 except the print, step 2). Right to left
(page set to dir="rtl" in the frames; the user's French language comes first, so not the Arabic texts): ⋮ at
12-48 px at every width, its menu at 12-236 px, inside the screen (step 4 layout). Not checked: printing the bill
(it would lock T3's order), switching tabs (step 3), a long table name (step 5), Arabic texts, a real phone. Seen
on the way, not changed: the back chevron is not mirrored in right to left.

### Patch 73 — Imprimer on the Tables page opens the order in Orders; waiter tables refresh after a payment

Ticket 99 (owner request 2026-11-18). On the till's Tables page, "Imprimer" on a busy table printed the bill and
stayed there; the cashier had to open Orders and find the order to take the payment. In the waiter app, the
Tables page loaded once: after the payment, the waiter saw the table busy until they tapped "Actualiser".

Files touched: `pos/src/pages/Table.tsx` (`handlePrintTable`), `pos/src/components/SelfOrderListener.tsx`
(exported `openOrderInOrders`), `pos/src/captain/pages/CaptainTables.tsx` (realtime listener)

What it does:
- Tables page: after the bill is printed, or the print failed and the order is still marked printed (Patch 53),
  the order opens in Orders on the Draft list, selected, through Patch 56's `OpenOrderBridge` (the same path as a
  confirmed takeaway, Patch 08, and a QR order toast). A print refused before marking (no order on the table)
  stays on Tables with its message.
- Waiter Tables page: listens to `erp_tables_<branch>`, sent by erp_restaurant `table_refresh.py` after commit
  when a table order is paid or cancelled, and reloads the tables and their orders half a second later (one
  reload for events in a row); a socket (re)connection reloads too, so events missed while a phone slept are
  caught (one extra reload right after the page's first load when the socket was not connected yet). No new text.

Why it can't be done in `erp_restaurant`: where the till goes after a print and when a POS React page reloads are
decided in the POS app; the server side (the event) is in erp_restaurant.

Risk profile: low. A navigation at the end of the Tables print handler; one effect in `CaptainTables.tsx` (also
carried by Patches 17, 46, 63 and 70) on the shared socket of `lib/realtime.ts`. If an order is not in the first
page of the Draft list, Orders opens without a selection (as Patch 08).

Acceptance criteria and manual test (test-dev; erp_restaurant with `table_refresh.py`):
1. Till Tables, busy table, Imprimer: the bill prints, Orders opens with that order selected, Payment opens.
2. Waiter Tables page open in another browser: after the payment, the table turns free within a few seconds,
   no tap; same after a cancel from Orders (draft and paid).
3. Printer off: "Vous pouvez quand même encaisser", Orders opens with the order selected.
4. Arabic: same.

Patch file: `patches/73-print-opens-orders-waiter-refresh.patch`. Commit: cf7a5854.

Browser check 2026-11-18 (test-dev, ury e70d3899 + erp_restaurant 12096446, Administrator in French, Chrome 1300 px
with QZ Tray): waiter app order on T1 (Coca-Cola, INV-00085) sent; till Tables, T1 "Imprimer": the print waited on
QZ Tray's Allow window until the owner answered it, then Orders opened on "Brouillon" with INV-00085 (T1, 8 DH)
selected and "Paiement" ready (step 1 passed). Waiter Tables page open in a second tab showing T1 busy; the order
cancelled from Orders (draft path, reason "Test ticket 99 (Claude)"): T1 showed "Libre" in the waiter tab with no
tap and no page reload (page loaded 247 s earlier) (step 2, cancel of a draft, passed). Not checked: the payment
path (POS Invoice on_submit), a cancel of a paid order or from the desk, a printer off (step 3), Arabic, a waiter's
own login on a phone.

### Patch 74 — The till's Tables page reloads by itself and cancels a busy table's order

Ticket 99 (owner requests 2026-11-18). The till's Tables page showed a table free until the cashier left the
page or reloaded, even after a waiter sent an order on it; and a busy table's order could be cancelled only from
Orders.

Files touched: `pos/src/pages/Table.tsx` (live reload, cancel window), `pos/src/components/TableCard.tsx` and
`pos/src/components/TableActionsMenu.tsx` (`onCancelOrder`, a red "Annuler la commande" entry in a busy table's ⋮
menu)

What it does:
- Live reload: listens to `erp_tables_<branch>` (erp_restaurant `table_refresh.py`, sent after commit when a table
  order is saved, paid or cancelled) and reloads the room on screen half a second later, without the loading grid
  (`loadTables` option `quiet`: no loading state, the current tables kept on a network error, an answer for a
  room no longer on screen only cached); other rooms are fetched again when opened; a socket (re)connection
  reloads too.
  The waiter Tables page (Patch 73) gets the same events, so it also shows other waiters' new orders.
- Cancel: "Annuler la commande" (busy tables not merged with others, hidden for a user restricted from table
  orders; the menu is anchored with `end-0` so it opens inside the page in Arabic) first finds the table's open
  order (`getTableOrder`) and checks the user's cancel right on it (`frappe.client.has_permission`, as Orders
  shows its cancel button), else "Vous n'avez pas le droit de modifier cette commande."; then the reason window of
  Orders (same texts) and the same `cancel_order` endpoint (erp_restaurant's, permission and
  branch checked there) and prints the "Cancelled" kitchen ticket as Orders does (Patches 10 and 37). A refusal
  shows the server's message. No new text (keys `order.cancel_order`, `order.enter_cancel_reason`,
  `common.confirm_cancel`...).

Why it can't be done in `erp_restaurant`: a menu entry, a window and a reload on a page of the POS React app; the
event and the cancel itself are server-side and already in erp_restaurant.

Risk profile: low to medium. `Table.tsx` also carries Patches 53, 61, 64 and 73; the menu also Patch 61. The
cancel uses the order found for the table at that moment (merged tables: the group's order, released by
cancel_order).

Acceptance criteria and manual test (test-dev or test-cours, till Tables page open, waiter app in another tab or
device):
1. A waiter sends an order on a free table: the till shows it busy within about a second, no tap, no loading grid.
2. The order is paid or cancelled elsewhere: the table shows free.
3. ⋮ on a busy table: "Annuler la commande" in red; reason required; confirm: toast, the table free, the order
   cancelled with the reason, the "Cancelled" kitchen ticket printed when auto print is on.
4. A free table's ⋮ menu has no cancel entry; nor a table merged with others (cancel those from Orders).
5. A user without the cancel right on POS Invoice: "Vous n'avez pas le droit de modifier cette commande." and no
   reason window.
6. Arabic: the ⋮ menu opens inside the page, entry in red.

Patch file: `patches/74-tables-live-reload-cancel.patch`. Commit: 4157069d.

Follow-up 2026-11-18 (owner: "I can't cancel a merged table"): the cancel entry is shown on merged tables too, and
the order is looked up with `get_order_invoice(table, is_payment="Payments")`, which also finds a printed order
(the plain lookup skips printed ones, so a printed table could not be cancelled) and a merged group's order
through `custom_merged_tables` from any member; an unsaved new order (no order on the table) is not taken. The
window title names the group ("Annuler la commande · T1 + T2"). URY's `release_merge_cluster_tables`, called by
erp_restaurant's `cancel_order`, already frees every table of the group and clears `merged_with`, so the tables
are separated by the cancel. Patch file: `patches/74b-tables-cancel-merged-printed.patch`. Commit: edfaeb4d. Browser check 2026-11-18 (test-dev, ury
dcea4146): waiter order on T1 (INV-00088), merged by the waiter with T4 from T1's ⋮ (Patch 75, own busy table with
a free one: cards "T1 + T4" / "T4 + T1"); on the till's Tables page (1300 px frame), T4's ⋮ listed "Annuler la
commande"; window "Annuler la commande · T1 + T4"; confirmed: INV-00088 Cancelled with the reason, T1 and T4 free
with merged_with empty, the grid showed them "Disponible". Not checked: a printed order's cancel, Arabic.

Browser check 2026-11-18 (test-dev, ury 0b3bb141 + erp_restaurant bbe4cfa4, Administrator in French; the till's
Tables page in a 1300 px same-site frame since the Chrome window stayed at 500 px): the waiter app sent a
Coca-Cola on T5; the till frame, never reloaded, turned T5 from "Disponible" to "Occupé, démarré à 15:14" (step 1
passed). T5's ⋮ menu: "Fusionner les tables", "Transférer la table", "Transférer le capitaine", "Annuler la commande"
in red; the reason window "Annuler la commande · T5" opened after the permission check; reason typed and confirmed:
T5 "Disponible" on the till and "Libre" in the open waiter tab, INV-00087 Cancelled with the reason (steps 2 and 3
passed); same on T1 (INV-00086). Not checked: the "Cancelled" kitchen ticket on paper, a free table's menu, a
merged table, a user without the cancel right, Arabic, the payment event, test-cours (migrated and cache cleared
for the owner's test).

### Patch 75 — Waiters merge and unmerge tables

Ticket 101 (owner request 2026-11-18: "the waiters should be able to merge tables"). URY's waiter app shows a merge
on a table card ("+ T2, T3") but has no way to make one: only the till's Tables page has "Fusionner les tables".
The server endpoints (`merge_tables_batch`, `unmerge_tables` in `ury_order.py`) check no role.

Files touched: `pos/src/captain/pages/CaptainTables.tsx` (menu over each card, merge and unmerge windows),
`pos/src/captain/components/CaptainTableCard.tsx` (`reserveMenuSpace`: room for the menu at the top end; `w-full`,
since the card button now sits in a wrapper instead of the grid and would shrink to its content),
`pos/src/components/TableActionsMenu.tsx` (the list opens towards the screen when it would run past an edge),
`pos/src/components/TableMergeDialog.tsx` (one column under 640 px, rows `text-start`; the till, 1024 px and wider,
keeps two columns)

What it does: the till's table ⋮ menu (`TableActionsMenu`, Patch 74's `end-0`) sits in the top corner of a
waiter's table card, next to it (not inside the card's button), with "Fusionner les tables" and, on a free merged
table, "Défusionner les tables". They open the till's own windows (`TableMergeDialog`, `TableUnmergeDialog`) and
call the same endpoints; the page then reloads. The menu is shown on a free table and on a busy table the waiter
may open (theirs, or any with the transfer / billing right, as tapping it); not on a table whose bill is printed.
The merge window lists only free tables not already in a group (URY's `merge_tables_batch` refuses a busy target
and one from another group, also on the till). The ⋮ list (192 px) is measured when it opens and anchored to the
side that keeps it on screen, so a left-column card on a phone (and a right-column one in Arabic) opens inward. No
new text.

Why it can't be done in `erp_restaurant`: buttons and windows on a page of the POS React app; the server side is
URY's and needs no change.

Risk profile: low. Reuses three till components; `CaptainTables.tsx` also carries Patches 17, 46, 63, 70 and 73.

Acceptance criteria and manual test (test-dev, waiter app /pos/order):
1. ⋮ on a free table: "Fusionner les tables"; pick two free tables: one card shows "+ T2, T3"; the till's Tables
   page shows the group too.
2. ⋮ on that free merged table: "Défusionner les tables" splits it back.
3. ⋮ on the waiter's own busy table: merge with free tables; the order stays on the group. Another waiter's busy
   table: no menu (unless transfer / billing right). A bill-printed table: no menu.
4. A tap on the card still opens the table; at 360 px the ⋮ does not cover the table name and its list stays on
   screen for a card in either column, in French and Arabic.
5. At 360 px the merge window lists one table per row with the name readable; only free, unmerged tables.
6. Till Tables page: the ⋮ list and the merge window look as before.

Patch file: `patches/75-waiter-merge-tables.patch`. Commit: cb67de1e, follow-up 5b5e4542 (cards full width).

Browser check 2026-11-18 (test-dev, ury 6156dcf5, Administrator in French; the waiter app in a 360 px same-site
frame): ⋮ on T1, T3, T4, T5, T6, T7 (T3 and T6 "À moi"), none on T2 and T8 (bill printed); the list ("Fusionner
les tables") stays on screen for a left-column card (T1, 137-329 px) and a right-column one (T4, 150-342 px), and
with right to left forced (T1 29-221, T4 16-208). Merge window from T4: one column (263 px rows), names readable,
busy T3 and T6 not offered; T5 picked: cards "T4 + T5" and "T5 + T4" (step 1). ⋮ on T4: "Séparer les tables",
window "Séparer le groupe de tables ? Cela séparera T4, T5.", both free again (step 2). Not checked: merging the
waiter's own busy table (left alone: a busy group cannot be split until paid), another waiter's table, a
waiter's own login, a phone, Arabic texts, the till's Tables page after the TableActionsMenu and TableMergeDialog
changes. Seen: T2 and T8 offered as free in the merge window while the waiter cards show "Addition imprimée" (old
test-dev data: printed drafts on tables URY marks free).
Follow-up 2026-11-18 (owner screenshot: cards shrunk to their content, ⋮ outside them): `w-full` on the card;
seen in a 360 px frame on test-dev (ury 3bd0ca8d): cards 12-173 and 185-346 px, ⋮ inside each card's corner.

### Patch 76 — Take tables out of a merged group, on the till and in the waiter app

Ticket 102 (owner request 2026-11-18: "the option to unmerge and it shows the existing merged tables to unselect
them for both cashier and waiter"). URY's "Séparer les tables" split a whole group at once, only when it had no
open order, after a yes / no window naming the tables.

Files touched: `pos/src/components/TableSplitDialog.tsx` (new), `pos/src/lib/table-api.ts` (`getTableGroup`,
`splitTables`), `pos/src/components/TableActionsMenu.tsx` ("Séparer les tables" also on a busy merged table),
`pos/src/pages/Table.tsx` and `pos/src/captain/pages/CaptainTables.tsx` (the new window instead of
`TableUnmergeDialog`, whose file stays unused), `pos/src/i18n/locales/{en,fr,ar}.json` (5 keys `tables.split_*`)

What it does: "Séparer les tables" opens a window with every table of the group ticked (erp_restaurant
`api/table_merge.get_group`); every table holding an open order (printed or not) is locked with a "Commande"
badge, and the server refuses taking one out; the user
unticks the tables to take out and confirms ("Retirer N"): erp_restaurant `api/table_merge.split_tables` frees
them and keeps the rest of the group and its order (custom_merged_tables recomputed by URY's own helper); taking
every other table out dissolves the group. Works for a free group and a busy one, on the till and in the waiter
app (Patch 75's menu). The page reloads, and erp_restaurant sends the erp_tables_<branch> event, so the other
Tables pages reload too; URY's merge and unmerge endpoints are wrapped in erp_restaurant to send it as well.

Why it can't be done in `erp_restaurant` alone: the window and the menu entry are in the POS React app; the
group change is erp_restaurant's endpoint (URY has none for part of a group).

Risk profile: low to medium. `Table.tsx` also carries Patches 53, 61, 64, 73, 74; `CaptainTables.tsx` Patches 17,
46, 63, 70, 73, 75; `TableActionsMenu.tsx` Patches 61, 74, 75.

Acceptance criteria and manual test (test-dev or test-cours):
1. Till: merge T1 (busy) with T4 and T5. ⋮ on T5 > Séparer les tables: T1, T4, T5 ticked, T1 locked "Commande";
   untick T5, Retirer 1: T5 free, T1 + T4 still a group with the order; an open waiter Tables page shows it with no
   tap.
2. Untick T4 too: the group is gone, T1 keeps its order.
3. Free group T4 + T5 + T7 in the waiter app: untick T7: T7 free, T4 + T5 still merged; the till's page shows it.
4. A merge on the till: an open waiter Tables page shows the group with no tap.
5. Arabic: window mirrored, texts translated, at 360 px too; English.
6. The order's table cannot be unticked; a refusal from the server shows its translated message.
7. A printed order's group, on the till (the waiter menu has no entry on a printed table).
8. A group with an old printed draft on one table and the live order on another: both locked.
9. A tap on the till's ⋮ list keeps "Séparer les tables" grey, above the red "Annuler la commande".

Patch file: `patches/76-split-merged-tables.patch`. Commit: b221fe5b.

Browser check 2026-11-18 (test-dev, ury 0f9cb38b + erp_restaurant f05df637, Administrator in French; the till in a
1300 px frame and the waiter app in a 360 px frame side by side): waiter order on T1 (INV-00089); the till merged
T1 with T4 and T5 and the waiter frame (never reloaded) showed "T1 + T4, T5" (step 4). Till ⋮ on T5: "Fusionner
les tables", "Transférer le capitaine", "Séparer les tables" (grey), "Annuler la commande" (red) (step 9); window
"Retirer des tables du groupe" with T1 locked "Commande", T4, T5 ticked, "Retirer 0"; T5 unticked, "Retirer 1":
T5 free, T1 + T4 merged, the order's custom_merged_tables "T4", the waiter frame "T1 + T4" with no reload (step 1).
Waiter frame ⋮ on T4 > Séparer les tables (window 360 px wide): T1 locked, T4; T4 unticked: the group gone, T1
keeps its order, the till frame updated with no reload (step 2). Waiter: T4 + T5 + T7 merged free, T7 taken out:
T4 + T5 still merged, the till showed "Avec T4 + T5" (step 3). Cleanup: T4 + T5 separated on the till, INV-00089
cancelled from Tables, all four tables free. Not checked: Arabic and English (step 5), a server refusal message
(step 6), a printed order's group (step 7), a stale printed draft in a group (step 8), a waiter's own login.

### Patch 77 — QR app: a busy table is said when the menu opens

Ticket 110 (owner request 2026-11-19: show the busy table "at the start when the page loads", keep the menu). A
customer scanning the code of a table that already had an order (adding to a running order off) filled the cart
and only got "La commande n'a pas pu être envoyée. Réessayez." at Commander: the server's own refusal was lost
because `err instanceof Error` is false for Frappe's error object.

Files touched: `self-order/src/hooks/useOrderingSession.ts`, `self-order/src/lib/api.ts` (`CustomerOrder.table_busy`),
`self-order/src/i18n.tsx` (key `table_busy`, en / fr / ar)

What it does: erp_restaurant's `get_customer_order` / `add_customer_items` (qr_validation.customer_view) return
`table_busy`; the hook then returns the notice as `error` when there is no other error, which every layout already
shows above the menu (the menu stays). Checked again every 15 s while the page is on screen, for 20 minutes at most
like ticket 40's wait (each check keeps the session alive); Commander while still busy reloads the order and
sends nothing (cart kept); a refusal at sending shows the server's message (`parseFrappeError`) and reloads the
order, so a table taken meanwhile turns into the notice.

Why it can't be done in `erp_restaurant` alone: the server already refused; showing it at load and keeping the cart
is the QR app's rendering. The busy rule itself is erp_restaurant's (`qr_validation.table_busy`).

Risk profile: low. `useOrderingSession.ts` was unpatched; `i18n.tsx` is Patch 24's file. The QR app is not built by
the deploy: `cd apps/ury/self-order && yarn build` on the server.

Acceptance criteria: ticket 110 criteria 1 to 4.

Patch file: `patches/77-qr-busy-table-notice.patch`. Commit: 320ad497.

### Patch 78 — Waiters validate or refuse QR table orders

Ticket 110 (owner request 2026-11-19: "the waiter to have the action of accepting or rejecting the order too like the
cashier"). Ticket 40 (Patch 56) kept the decision at the till because the waiter app printed no kitchen tickets;
Patch 69 (ticket 93) made it print them.

Files touched: `pos/src/components/SelfOrderListener.tsx` (`RequestCard` shows Valider / Refuser everywhere),
`pos/src/i18n/locales/{en,fr,ar}.json` (`self_order.request_waiter` removed)

What it does: the waiter app's QR request toast has the till's Valider / Refuser (reason required); Valider prints
the kitchen ticket on the waiter's device when the till's auto print is on (Patch 10's printKitchenTickets, QZ Tray
or the Reflowgo app as Patch 69); the toast keeps its close button in the waiter app, so a waiter can leave it to the
till. erp_restaurant `qr_validation.TILL_ROLES` adds URY Captain (branch check unchanged).

Why it can't be done in `erp_restaurant` alone: the buttons are in the POS React app; the permission is
erp_restaurant's.

Risk profile: low. `SelfOrderListener.tsx` also carries Patches 43, 56, 73.

Acceptance criteria: ticket 110 criteria 5 to 7.

Patch file: `patches/78-waiter-validates-qr-orders.patch`. Commit: 0aa00c09.

### Patch 79 — "Demander l'addition" toast opens the order or the table

Ticket 110 follow-up (owner request 2026-11-19: an action button on the bill request, the waiter opens the table's
details, the cashier opens Orders with the order selected). Before, the bill request toast was text only.

Files touched: `pos/src/components/SelfOrderListener.tsx` (`BillRequestCard`, `OPEN_TABLE_EVENT` in
`OpenOrderBridge`), `pos/src/i18n/locales/{en,fr,ar}.json` (`self_order.open_order`, `self_order.open_table`)

What it does: the bill request toast has a button. On the till, "Ouvrir la commande" opens Orders with that order
selected (Patch 56's bridge, which now also looks in Unbilled: a table order whose bill is not printed is listed
there, not in Draft; only the first page of each list is searched, as before; nothing happens while a dialog is
open, the toast stays). In the waiter app, "Ouvrir la table" opens `/order/table/<table>` (the waiter app's usual
table screen and its access rules); nothing happens while a window is open; from another table's order it goes
through the tables list so the page starts afresh, which drops that table's unsent lines like the back button does.
The toast closes on the action; a tap elsewhere on it still closes it.

Why it can't be done in `erp_restaurant`: the toast and the navigation are in the POS React app; the event
(erp_restaurant self_order_alerts.notify_bill_request) already carries the invoice and the table.

Risk profile: low. `SelfOrderListener.tsx` also carries Patches 43, 56, 73, 78.

Acceptance criteria and manual test: a QR customer taps "Demander l'addition" on a table whose bill is not printed:
the till's toast has "Ouvrir la commande", which opens Orders with that order selected (Unbilled); the same after the
bill is printed (Draft); the waiter app's toast has "Ouvrir la table", which opens that table's order, from the
tables list and from another table's order; with a window open the button does nothing; fr, ar (right to left), en.

Patch file: `patches/79-bill-request-open-action.patch`. Commit: f143a473.

### Patch 80 — QR app: a reload resumes the customer's session

Ticket 110 follow-up (owner test 2026-11-19: after an order, refreshing the table page lost the order and blocked
ordering and "Demander l'addition"). The address keeps the table's QR code (`?t=`), and every
`get_ordering_context` opens a NEW URY Ordering Session (`_open_session`), so a reload left the customer on a session
without their order: the table showed busy (their own order) and `request_bill` refused ("No active order").

Files touched: `self-order/src/lib/api.ts` (`getResumeContext`, `storeResumeContext`, `clearResumeContext`,
`storeContext` exported; `bootstrap` stores the context per QR code), `self-order/src/hooks/useOrderingSession.ts`
(`resumeSession` before `bootstrap`; "Recommencer" forgets it)

What it does: the context returned for a table's QR code is kept in localStorage under that code
(`ury_order_resume:<code>`), so a reload, or a re-scan opening a new tab, reuses the session while the server accepts
it (`get_customer_order` works: not expired, 30 minutes idle by default, each call refreshes it) and erp_restaurant's
`customer_view` does not return `session_closed` (order paid or cancelled, or the table's QR code turned off: the new
session then shows URY's clear message). A 403 / 404 (expired, unknown) forgets it and a new session opens as before;
a network or server error keeps it for the next reload (the page shows its usual error). Pickup codes are never
resumed: a pickup customer who scans again gets a new, separate order as before. Private mode or blocked storage: a
new session, as before.

Why not in `erp_restaurant` alone: possible with a guest cookie per QR code set by the erp_restaurant
`get_ordering_context` override, returning the kept session instead of URY's `_open_session`. Not chosen: more server
code (cookie path and lifetime, the context response rebuilt by hand) and a GET that silently opens or resumes; the
fork change is two small files already carrying Patch 77. erp_restaurant adds `session_closed`.

Known limits: a table code changed in /admin "Commande QR" (old printed codes stop) does not end a session already
resumed from the old code until it expires (idle timeout). Without qr_validation (`ready()` false) `session_closed` is
not sent and a paid order's session resumes until it expires. Entries for other codes stay in localStorage.

Risk profile: low. Same files as Patch 77. The raw session token now outlives the tab (localStorage instead of
sessionStorage only): on a shared phone it can be reused within the idle timeout.

Acceptance criteria and manual test: a QR table order sent (and validated): reload the page: the order, its status
and "Demander l'addition" are there and a new order goes to the same order; close the tab and scan again: the same;
pay the order at the till, reload: a new session (no old order shown); "Recommencer": a new session; pickup code
scanned again after an unpaid pickup order: a new order; table QR turned off, reload: URY's "unavailable" message;
reload with the network off, then on: the order is still there.

Patch file: `patches/80-qr-resume-session.patch`. Commit: 79e8de66.

### Patch 81 — One open till per till and per cashier; phone scan screen; a phone scan reaches the till

Ticket 116 (owner 2026-11-21): a cashier on a phone gets a scan button instead of URY's "Desktop Only" dialog; a card
scanned on that phone goes onto the order open on the till of the same account, in real time; two tills cannot be
open at the same time, per till (POS Profile) and per cashier: the second device goes to a "till already open" page
with the scan button and "Prendre la main".

Files touched: `pos/src/components/TillGuard.tsx` (new), `pos/src/components/PhoneTillScreen.tsx` (new),
`pos/src/components/ScreenSizeProvider.tsx` (renders PhoneTillScreen instead of ScreenSizeDialog),
`pos/src/App.tsx` (mounts TillGuard), `pos/src/components/LoyaltyScanListener.tsx` (Patch 47's rules in `whyNot()`;
two realtime listeners), locales (`phone_till`).

What it does:
1. TillGuard: on the till screen (1024 px or more, not the waiter app), once the POS Profile is known, claims
   erp_restaurant `till_lock.claim(pos_profile, device_id)` and renews it every 20 s (the lock lives 60 s); the
   device is a random ID per tab (sessionStorage `erp_till_device`, read by the erp_restaurant page too). A refused
   claim, or the realtime event `erp_till_taken` for this device (another device took the till), sends the tab to
   `/scan?busy=<till>` (erp_restaurant owner app: who holds the till, the scan for that till, "Prendre la main" for
   the owner, managers and the same account). `pagehide` releases the lock (fetch keepalive). A network error at a
   renewal keeps the till usable and retries.
2. PhoneTillScreen: under 1024 px on the cashier routes, a screen with "Scanner une carte" (opens
   `/scan?till=1`, erp_restaurant: the phone sends the card with `loyalty.send_to_till`) and logout, in place of
   "Desktop Only" and its link to the old /urypos. The waiter routes were already exempt.
3. LoyaltyScanListener: `erp_loyalty_scan` (sent to the scanning user only) is applied on the till screen with
   Patch 47's rules (order screen, new order, not a platform order) and answered with `loyalty.scan_result`
   (applied, or refused with the till's message, shown on the phone). `erp_order_customer` (a waiter scanned a card
   on a served "Client comptoir" order, Patch 82): when that order is loaded in pos-store (till or waiter app) its
   customer is replaced, and its `lastModifiedTime` takes the server's new time only when the local copy was current
   (`previous_modified`): a stale copy keeps its old time, so its next update is still refused as modified (Patch 06)
   instead of overwriting lines another device sent. The Orders page reloads its list and the selected order, so the
   payment sends the new customer (URY's make_invoice takes the customer from the till). The event is published only
   to the till's users, the order's waiter and owner (no customer phone in it).

Why not in `erp_restaurant` alone: the phone screen replaces a dialog rendered by the till bundle (the server does
not know the screen width), and the current order's customer exists only in the till's React state. TillGuard could
be a script injected by erp_restaurant (release_watch already adds one to /pos), reading the till's internal
`sessionStorage.posProfile`; kept in the fork because it depends on that internal key otherwise, it shares
`isTillScreen` with the scan listener, and it is one new file plus three lines in App.tsx (low conflict risk). The
server side (lock, send to till, scan answers, order customer change) and the phone pages are erp_restaurant.

Applies to every role under 1024 px off the waiter routes: a waiter who lands on /pos on a phone also sees the scan
screen (staff_routes normally sends waiters to /pos/order), and on a site without loyalty the scan page refuses with
its own message. Upstream's `isCaptainRoute` (`includes('/order')`) also matches /pos/orders: on a phone the Orders
page is not covered by the phone screen (upstream code, left as is).

Risk profile: medium. `LoyaltyScanListener.tsx` (Patch 47) gains listeners; pos-store is written with
`usePOSStore.setState` (no setter exists for `lastModifiedTime` alone) for `selectedCustomer` and `lastModifiedTime` of
the loaded order only; held tabs (`orderTabs`) keep the old customer and time, so restoring one gives URY's "Order has
been modified" refusal (safe). A tab widened from phone to desktop width claims the till only after a reload. A till whose lock is lost (network gone
over a minute while another device opens the same till) leaves for the blocked page at its next renewal. Two tabs
of the same browser are two devices (the second is blocked).

Acceptance criteria and manual test: till "Caisse 1" open on a computer; open it on a second computer or tablet,
or the same cashier opens any till elsewhere: the "till already open" page; another cashier opens "Caisse 2":
normal; close the first tab: the till opens elsewhere within a minute; "Prendre la main" as a manager: the first
device leaves at once. On a phone, /pos shows the scan screen; a scan puts the customer on the computer till's new
order with Patch 47's toast and the phone says it was applied; with the till on Orders, on a sent order or on a
platform order the phone shows the till's refusal; with no till open the phone says no till answered. The USB scanner
works as before.

Patch file: `patches/81-one-open-till-phone-scan.patch`. Commit: c2e5e883.

### Patch 82 — Waiter app: scan a loyalty card for the table's order

Ticket 116 (owner 2026-11-21): a waiter scans the customer's card with the phone camera; the customer goes onto the
table's order, also on a table already sent or served as "Client comptoir" (customers say who they are at checkout).

Files touched: `pos/src/captain/components/CaptainScanDialog.tsx` (new), `pos/src/captain/pages/CaptainOrder.tsx`
(button under the customer field, the dialog, `handleScannedCard`), locales (`loyalty_scan`).

What it does: "Scanner une carte de fidélité" under the customer field opens a camera dialog (the browser's
BarcodeDetector, else jsQR 1.4.0 loaded at runtime from erp_restaurant `public/js/vendor/jsqr-1.4.0.min.js`; the
server's POS build runs no `yarn install`, so no new package), with a typed code as fallback. New order: erp_restaurant
`loyalty.resolve_for_waiter`, then the customer is set before sending. Order already sent: `loyalty.set_order_customer`
(unpaid, still on the POS Profile's default customer, a named customer never replaced; refusals translated), then the
order's customer, and its `lastModifiedTime` only if this copy was current (`previous_modified`, as Patch 81). Open
tills and other waiter apps follow through Patch 81's `erp_order_customer` listener. A refused code is not asked again
for 3 s while the camera keeps seeing it. The button shows on every plan; on Essentiel or with loyalty off the server
refuses with its message.

Why not in `erp_restaurant` alone: the scan button and camera are in the waiter app's order screen, and a new order's
customer lives only in its React state until sent. The order change, its checks and the jsQR file are erp_restaurant.

Risk profile: low to medium. CaptainOrder.tsx gains one button, one dialog and one handler; the customer field and
the send path are unchanged.

Acceptance criteria and manual test: waiter, new table order: scan, then send: the order reaches the till and the
kitchen with the customer. Table already sent as "Client comptoir": scan: the customer field shows the member, the
till paying that table shows the member and the paid order gives the points once, also when the till had that order
open in Orders; send another item afterwards from the waiter app: no "modified" refusal. A table with a named customer or a paid order: refused with the message. Unknown card: the message,
nothing changed. Typed code works without a camera. fr, ar (right to left), en.

Patch file: `patches/82-waiter-scan-loyalty-card.patch`. Commit: 7e6543a6.

### Patch 83 — Payment prints the bill first, then opens the payment window

Ticket 118 (owner 2026-11-22): on an order whose bill is not printed yet, Payment (and the platform buttons "Remis au
livreur" and "Payé sur place") answered "please print first", so every order took Print, then Payment.

Files touched: `pos/src/pages/Orders.tsx` only.

What it does: `handlePrintOrder` returns whether the order now counts as printed (a print, or a failed print still
marked printed by Patch 53; false when the server cannot be reached). New `ensurePrinted`: an order already printed
goes on at once; otherwise it runs the same print (Patch 56's QR pickup kitchen ticket included) and goes on only when
it returned true. Payment, "Remis au livreur" (Patch 31, still asks its confirm tap) and "Payé sur place" (Patch 33)
call it instead of refusing, and are disabled while a print runs. An Unbilled order printed from a pay button is moved
to Draft and selected again there (`keepSelection`), since the tab change clears the selection the payment window
needs. The Print button is unchanged (reprint, or print without paying). No new text.

Why not in `erp_restaurant`: it is what a till button does in the React app; there is no configuration point.

Risk profile: low to medium. One file, but `Orders.tsx` is busy upstream and `handlePrintOrder` carries Patches 10,
53 and 56. On an upstream update keep Patch 53's catch block, Patch 56's `printQrPickupKitchenTicket` call, the
true / false result and the `keepSelection` branch.

Acceptance criteria and manual test: unprinted takeaway order, one tap on Payment: bill printed, payment window open;
Cancel then Payment again: no reprint. Printer off or QZ Tray closed: Patch 53's message and the window opens. Server
unreachable: print error, no window. QR pickup order: bill and kitchen ticket printed once, none at payment. Print
alone: no window. Platform order: both buttons print first. fr, ar (right to left), en. Known gap kept: a QZ print
waiting on QZ Tray's Allow prompt holds the window until answered.

Patch file: `patches/83-payment-prints-first.patch`. Commit: 64797cf9.

Browser check 2026-11-22 (test-dev.reflowgo.ma, Administrator, French, QZ Tray printing on this Mac): unprinted takeaway INV-00090, one tap on Payment showed "Imprimé avec succès" and opened the payment window; closed, Payment again opened the window at once with no print (invoice_printed 1); INV-00091 Print alone printed and opened no window; both cancelled. Not checked: printer off / QZ Tray closed, server unreachable, a QR pickup order, platform buttons, an Unbilled table order, Arabic, English, paper output.

### Patch 84 — A sold-out meal can be ordered after the customer accepts the missing ingredients

Ticket 119 (owner 2026-11-22, rule B): Patch 25 made a sold-out meal untappable. The staff now tap it, see what is
short for one portion and, if the customer agrees, order it anyway; the sale then passes payment and closing with the
ingredients going below zero (erp_restaurant).

Files touched: `pos/src/components/ShortStockDialog.tsx` (new), `pos/src/components/MenuCard.tsx` (a sold-out card is
no longer blocked, only lighter), `pos/src/pages/POS.tsx` and `pos/src/captain/components/CaptainMenu.tsx` (a tap on a
sold-out meal opens the window; "Commander quand même" continues the normal tap with `short_stock_ok`, a meal with
sizes or choices opens its dialog with the flag carried by `selectedItem`), `pos/src/components/ProductDialog.tsx`
(sizes marked "Épuisé"; picking a sold-out size opens the same window and confirms that size on its own; picking an
available size drops the flag, since it is not short), `pos/src/store/pos-store.ts`
(`MenuItem.short_stock_ok`, kept when a line is merged), `pos/src/components/OrderPanel.tsx` and
`pos/src/captain/pages/CaptainOrder.tsx` (the flag sent per line to `sync_order`), `pos/src/lib/order-api.ts` (type),
locales (`short_stock`).

What it does: the window loads erp_restaurant `short_stock.get_missing_ingredients` (ingredient, quantity needed for one
portion, quantity left, stock UOM), says the stock goes below zero if ordered anyway, and offers "Annuler" / "Commander
quand même". The line is sent with `short_stock_ok: 1`; erp_restaurant `combo_pricing.py` copies it onto POS Invoice
Item `custom_short_stock_ok` and `short_stock.stamp_confirmations` keeps it on later sends of the same draft (the till
forgets it when it reloads an order) and stamps who, when and the missing ingredients. The stock checks on save and
payment skip such lines (`pos_stock_message.py`), and at closing the ingredients of those lines post below zero while
every other item keeps ERPNext's check (`consolidated_rounding.py`, `short_stock.closing_short_ingredients`). The QR customer app is unchanged (sold-out meals hidden
and refused). Choice options marked sold out inside a combo dialog stay blocked.

Why not in `erp_restaurant` alone: the card, the window and the per-line flag live in the till's React state before the
order is sent; every rule (what is short, the checks, the closing) is erp_restaurant.

Risk profile: medium. pos-store.ts and OrderPanel.tsx are high-risk files (Patches 06, 25, 47); the change there is one
optional field. The cards keep Patch 25's badge.

Acceptance criteria and manual test: a sold-out meal can be tapped on the till and in the waiter app; the window lists
each missing ingredient; "Annuler" adds nothing; "Commander quand même" adds the line, which saves (also with "Validate
Stock on Save"), is paid and is consolidated at closing with the ingredients below zero; a second send of the same
order keeps it accepted; a meal with sizes or choices opens its dialog after the window, and a sold-out size asks
again; the QR app still hides the meal. fr, ar (right to left), en. Step by step: the ticket's "Manual test" section
(`tasks/119-order-sold-out-meal-with-warning.md`).

Notes: the window is `@ury/ui` Dialog (focus trap, Escape, labelled title); numbers and units are isolated inside the
Arabic sentence. "Commander quand même" stays disabled while the list loads or after a failed load. Opened from the
size dialog, Escape closes both windows (both listen to the key). A sold-out meal with extras only is added without
its extras dialog; extras are added by editing the line (the flag is kept).

Patch file: `patches/84-sold-out-order-anyway.patch`. Commit: b6350d9e.

Browser check 2026-11-22 (test-dev.reflowgo.ma, Administrator, French, till): Frites Fromage made sold out by a test wastage of Sauce fromagère (MAT-STE-2026-00004); card "Épuisé" and tappable; window "Frites Fromage est épuisé" with "Sauce fromagère, il faut 0,04 Litre, reste 0"; Annuler added nothing; "Commander quand même" added the line; INV-00092 saved with the line stamped (Administrator, 15:59:34, "Sauce fromagère (0.04 Litre, 0)"); a drink added and sent again kept the first stamp and time; payment accepted (no stock refusal); the first closing was refused by erp_restaurant's closing pre-check (fixed in 00e2369, redeployed); the retry submitted POS-CLO-2026-00006, INV-00092 consolidated into ACC-SINV-2026-00022 and Sauce fromagère went to -0.04; test wastage cancelled (stock 3.47). Not checked: waiter app, the size dialog, a second customer or second till on the same ingredient in one closing, an ingredient never received, split bill, return, Arabic, English, the QR app. The till now asks to open a new shift on Test Dev (the closed one had been open since 15/11).

### Patch 85 — Comptoir plan: the till takes takeaway orders, without tables, extras, sizes or choices

Ticket 124 part B (owner 2026-11-25 and 2026-11-26): the plan "Comptoir" gives the till and the daily closing only
(erp_restaurant plans.py). The server already refuses what the plan does not have; this patch keeps the till from
offering it, so the cashier never meets a button that fails on send.

Files touched: `pos/src/lib/plan-flags.ts` (new: `useTillOnly` / `useTillOnlyState`, one call to erp_restaurant
`plans.till_flags` per page load, the answer kept for components mounted later), `pos/src/components/OrderTypeSelect.tsx`
(only "À emporter"; an order opened for editing keeps its own type shown; an empty new order is switched to À emporter,
never a cart with lines, since pos-store's setSelectedOrderType empties the cart), `pos/src/App.tsx` (`TablesRoute`:
/tables goes to /pos, nothing drawn while the flag loads), `pos/src/components/Footer.tsx` (no Tables entry),
`pos/src/components/ProductDialog.tsx` (extras, sizes and choice groups not read from the Item: `optionsDoc` null),
`pos/src/components/OrderStatusSidebar.tsx` (a line under the tabs), locales (`orders.till_only_history`, en / fr / ar).

What it does: on a Comptoir site the order type row shows À emporter only, the bottom bar has no Tables, a double tap on a
dish opens its window with the note and quantity only, and Orders says "Commandes payées : aujourd'hui et hier". A failed
`till_flags` call counts as "not Comptoir": the till never loses a feature because of a network error. Other plans are
unchanged (the flag is false and never flips).

Why not in erp_restaurant alone: the order types are hardcoded (`pos/src/data/order-types.ts`) and drawn with no
switch; the Tables entry and route have no condition; the dish window reads extras, sizes and choices from the Item
document in the browser (`db.getDoc`), so the server cannot stop it offering them. What the server does
(erp_restaurant, ticket 124): `ury_compat.getPosInvoice` / `searchPosInvoice` limit the paid lists and their search to
today and yesterday (Draft and Unbilled never), `getPosInvoiceItems` / `get_split_group` refuse an older paid order,
`get_baseline` returns no comparison (the till hides it by itself), POS Invoice before_insert refuses a new Dine In or
platform order, `getRestaurantMenu` drops the option flags. The header links to /ury and /app are left: erp_restaurant
sends both pages to the owner app on this plan.

Risk profile: low to medium. OrderTypeSelect.tsx shares lines with Patch 63; ProductDialog.tsx with Patches 36-40 and
84 (keep their filters, then add `optionsDoc`). App.tsx and Footer.tsx: low. pos-store.ts and OrderPanel.tsx are not
touched.

Acceptance criteria and manual test: on a Comptoir site the till shows À emporter only, no Tables, no extras, sizes or
choices (also in the waiter app's dish window), the Orders line in fr / ar (right to left) / en, and the paid lists of
today and yesterday only while an older draft stays listed and payable; on an Essentiel site everything is as before; a
held tab with lines is never emptied. Step by step: the "Manual test" section of
`tasks/124-comptoir-plan-till-and-closing.md`.

Notes: the flag is kept for the page's life. After an upgrade the till keeps the Comptoir limits until it is reloaded
(safe: features hidden, the server allows them); after a downgrade the buttons stay until a reload and the server
refuses them. A plan change does not trigger the release watcher's reload (ticket 50 watches builds only).

Patch file: `patches/85-comptoir-till.patch`. Commit: e399db62.

Browser check 2026-11-26 (test-dev2.reflowgo.ma switched to Comptoir, Karim (owner), French, till): À emporter only, no Tables in the bottom bar, /pos/tables back to the order screen, Cheese Burger and Menu Burger windows with note and quantity only, the Orders line shown, an older unpaid table order still under "Non facturé", a takeaway order created and cancelled, session closed. Not checked: Arabic (no language switch in the till's menu), the waiter app, a held tab with lines when the site drops to Comptoir, an Essentiel site's till after this build (test-dev was not opened).

### Patch 86 — Phone screen without a scan button on a plan without loyalty; the till lock starts when the window widens

Owner 2026-11-26, from a screen recording on test-dev (Comptoir, a cashier, a window resized between phone and
computer widths). Two faults of Patch 81:
1. The phone screen always offered "Scanner une carte". On a plan without loyalty (Essentiel, Comptoir) the scan page
   (/scan?till=1, erp_restaurant owner app) refuses a cashier with "Accès réservé" and an "Ouvrir la caisse" button,
   which led back to the phone screen: a loop with no way out but the logout.
2. TillGuard read the window width once. A page loaded under 1024 px and then widened (a resized window, a tablet
   turned to landscape) showed the till without ever claiming the lock, so the same till could be open on two
   devices under one account.

Files touched: `pos/src/lib/plan-flags.ts` (Patch 85's file: the same `plans.till_flags` call also keeps `loyalty`;
new `useLoyaltyPlanState`), `pos/src/components/PhoneTillScreen.tsx` (text and scan button only with loyalty),
`pos/src/components/TillGuard.tsx` (a `tillScreen` state that turns true on a resize to 1024 px or more; the claim
effect depends on it), locales (`phone_till.text_no_scan`, en / fr / ar).

What it does: on a plan without loyalty the phone screen shows the title, "La caisse s'ouvre sur un ordinateur ou une
tablette." and the logout, with no scan button; with loyalty it is unchanged. Until the plan is known only the title
and the logout are drawn, so the button never flashes. An older erp_restaurant without the `loyalty` key, or a failed call, counts as
"has loyalty" (the screen stays as before). A till page that becomes wide enough claims the lock at that moment: a
refused claim sends it to the "till already open" page like any other till. A till that narrows afterwards keeps its
lock and its renewals (a tablet turned for a moment does not lose its till); a page that stays narrow still takes
none.

Why not in erp_restaurant alone: the phone screen and the lock's start are React code in the POS bundle; the server
cannot remove a button it draws or make it claim. erp_restaurant side: `plans.till_flags` returns `loyalty`
(loyalty.plan_includes_loyalty), nothing else.

Risk profile: low. Files added by Patches 81 and 85, plus one key in the three upstream locale files (inside the
fork's own `phone_till` block); pos-store.ts and OrderPanel.tsx are not touched. plan-flags.ts keeps `useTillOnly` / `useTillOnlyState` as they were.

Acceptance criteria and manual test:
1. Comptoir or Essentiel site, a cashier, window under 1024 px: /pos shows "Caisse sur téléphone" with the one
   sentence and "Se déconnecter", no "Scanner une carte"; fr, ar (right to left), en.
2. Pro or Max site: the same screen with the scan text and button, as before.
3. Same account, till already open in another tab: load /pos under 1024 px, widen the window past 1024 px: the tab
   goes to the "till already open" page instead of showing a second till.
4. Till free: load /pos under 1024 px, widen: the till opens and holds the lock (a second tab is sent to the busy
   page).
5. A till open at full width, narrowed under 1024 px for a moment and widened again: still on the till, a second tab
   still refused.
6. Waiter app: /pos/order loaded under 1024 px and widened claims no lock (the same account's till stays open
   elsewhere).

Notes: the plan is read once per page load (as Patch 85): after a plan change the phone screen follows at the next
load. With loyalty switched off in Settings on a Pro site the button stays and the scan page says the program is off.
Not changed: URY's 1024 px floor, so a tablet held upright (768 to 834 px) still gets the phone screen, titled
"Caisse sur téléphone"; and the whole till is taken down and loaded again each time the window crosses 1024 px
(ScreenSizeProvider, upstream).

Patch file: `patches/86-phone-screen-without-loyalty-lock-on-resize.patch`. Commit: b002032a.

Browser check 2026-11-26 (test-dev.reflowgo.ma on Comptoir, Administrator, Chrome, after the dev deploy of b5f0b63d): nothing of this patch could be seen. The window could not be made narrower than 1024 px by the automation, and the till "Test Dev" was held by another device, so /pos went to the "till already open" page (holder and time shown, "Prendre la main" not tapped). Not checked: every acceptance step (phone screen without the scan button, a Pro site's screen, the claim after widening, narrowing and widening again, the waiter app), Arabic, English.

### Patch 87 — QR ordering app: customer cancel, "Appeler un serveur", Reflowgo blue; till alerts for both

Owner 2026-12-03, ticket 139 (workspace `tasks/139-qr-app-cancel-call-waiter-blue-buttons.md`).

Files touched: `self-order/src/lib/api.ts` (`cancelOrder`, `callWaiter` on erp_restaurant's `api.ury_compat`;
request status `Cancelled`), `self-order/src/hooks/useOrderingSession.ts` (`handleCancel`, `handleCallWaiter`,
`cancelling`, `orderCancelled`, `waiterCalled`, reset in `resetSession`), `self-order/src/layouts/MobileQRLayout.tsx`
(buttons and texts), `self-order/src/i18n.tsx` (14 keys, en / fr / ar), `self-order/src/index.css` (`--primary` and
`--ring` set to Reflowgo blue #3550D8 for this app only, unlayered after the shared theme import),
`pos/src/components/SelfOrderListener.tsx` (Patch 43's listener: kinds `assistance` and `cancelled`),
`pos/src/i18n/locales/*.json` (5 keys in the fork's `self_order` block).

What it does (phone layout of the customer app, `MobileQRLayout`; kiosk and tablet layouts unchanged):
1. A table order waiting for the counter has "Annuler" (second tap "Touchez encore pour annuler"); once cancelled it
   reads "Vous avez annulé cette commande". A pickup order whose kitchen ticket is still held has "Annuler ma
   commande"; once cancelled the order is replaced by "Votre commande est annulée..." and "Recommencer". The server
   decides (erp_restaurant `qr_validation.cancel_by_customer`): a refusal shows its message above the menu.
2. A table session has "Appeler un serveur": a choice of "Une question", "Ajouter quelque chose", "Autre chose", then
   "Un serveur arrive" for 2 minutes (the server takes one call per session in that time).
3. Place order, Request bill and the new buttons use the app's primary colour, now Reflowgo blue; Request bill is a
   blue outline instead of grey.
4. Till and waiter app: a waiter call shows a toast "T5 appelle un serveur : une question", one per table, with
   "Ouvrir la commande" on the till when the table has an order and "Ouvrir la table" in the waiter app (Patch 79's
   card); a pickup order cancelled by the customer drops its order toast, says "Commande QR n° 7 annulée par le
   client" for 8 s and reloads Orders. A request cancelled by the customer leaves every till through the existing
   `request_done` event.

Why not in erp_restaurant alone: the buttons are drawn by the customer app and the toasts by the till's React
listener, both URY bundles. erp_restaurant side: `api/ury_compat.cancel_customer_order` and `call_waiter` (guest,
POST, rate-limited per session: customers share the restaurant's Wi-Fi address), `qr_validation.cancel_by_customer` / `call_waiter` (row locks, session checks, URY
Service Request type Assistance), `self_order_alerts.notify_customer_cancel` / `notify_call_waiter`, QR Order
Request status Cancelled (migrate).

Risk profile: medium for `MobileQRLayout.tsx` and `useOrderingSession.ts` (upstream files of an app upstream is
still building: expect conflicts on an upstream move), low for the rest (the till change sits in the fork's own
listener, Patch 43). The customer app is not built by the deploy (`cd apps/ury/self-order && yarn build` by hand). pos-store.ts and OrderPanel.tsx untouched. The shared
`packages/ui` theme is not changed.

Acceptance criteria and manual test (test-dev, Pro, POS Profile 1, "Test ..." items):
1. QR table order sent, then "Annuler" twice: the request reads cancelled, the till and the waiter app drop its
   Valider / Refuser toast, nothing on the table's order, no kitchen ticket.
2. A request already validated has no "Annuler".
3. QR pickup order sent, then "Annuler ma commande" twice: the order is cancelled (Orders, Cancelled, reason "Annulée
   par le client (commande QR)"), the till's order toast goes; after the cashier printed the bill, the cancel is refused
   with "Le comptoir a déjà pris en charge cette commande...".
4. "Appeler un serveur" > "Une question": a toast on the till and the waiter app within a few seconds; a second call
   within 2 minutes alerts nobody.
5. Waiter app: the call's toast has "Ouvrir la table"; till: "Ouvrir la commande" only when the table has an open
   order, plain text otherwise.
6. After a pickup cancel, ordering again on that page is refused; "Recommencer" starts a new order.
7. A cancel button left at "Touchez encore pour annuler" goes back after 4 s.
8. The staff-edit refusal of a pickup cancel needs a real cashier login (an edit as Administrator is not seen).
9. Buttons blue; fr, ar (right to left), en.

Notes: the reason of a waiter call travels in the realtime event only (a till closed at that moment never sees it,
as for bill requests). The `.dark` theme is not overridden (the app does not use it).

Patch file: `patches/87-qr-cancel-call-waiter-blue.patch`. Commit: 9fffeda7.

Browser check 2026-12-04 (test-cours, Pro, Administrator, Sonnet agent): steps 1, 3, 4, 6, 7 and 9 passed. Table request cancelled from the phone (till toast gone, no order on the table), pickup order cancelled ("Commande QR n° 1 annulée par le client"), a re-order on that page refused, "Recommencer" empties the cart, the waiter call toast on the till within about 3 s and no second toast within 2 minutes, the 4 s reset, blue buttons, fr / ar (right to left) / en. Not checked: step 2 (validated request), the refusal after the bill is printed, step 5's "Ouvrir la commande" / waiter app, step 8.

### Patch 88 — QR ordering app: new phone screen (restaurant logo, menu cards with photos, cart sheet, Reflowgo footer)

Owner 2026-12-03 / 2026-12-04, ticket 140 (workspace `tasks/140-qr-app-redesign.md`), drawn first in
`docs/design/qr-ordering-app/` (01 to 04) and approved by the owner.

Files touched: `self-order/src/layouts/MobileQRLayout.tsx` (layout redrawn, `DishCard` in the same file),
`self-order/src/lib/api.ts` (`OrderingContext.restaurant_logo`, `restaurant_name`, `powered_by_logo`, optional),
`self-order/src/i18n.tsx` (4 keys, en / fr / ar: `pickup_code_label`, `powered_by`, `close`, `view_cart`).

What it does (phone layout only; kiosk and tablet layouts and `MenuGrid` / `CartPanel` unchanged):
1. Header: the restaurant's logo (up to 200 x 44 and at most 55 % of the screen width; name as text, cut with "…",
   when there is no logo), the table or "Commande à emporter" in blue under it (owner 2026-12-04; was beside it; at
   most two lines), a segmented FR / ع / EN switch. Under it "Appeler un serveur" (table only) and "Recommencer".
2. Categories (URY menu courses) as chips pinned at the top while scrolling, "Tout le menu" first; the menu in
   sections with their title, two cards per row: photo 4:3 (a plate icon when there is none or images are off),
   name, price. No "Ajouter" row: a round blue + over the photo's bottom end corner becomes a "− n +" pill in the
   same place, so every card keeps one height; a tap on the card adds one; a card in the cart has a blue border.
   A chip goes back to the top of the menu only when the page is below it, never above the order card.
3. Cart: a bar at the bottom (bag, "N articles", total, "Commander"); a tap opens the cart as a sheet with − / + per
   line, line totals, total and "Commander" (at most 85 % of the screen high, scrolls; a refusal is shown inside the
   sheet). "Appeler un serveur" opens a sheet with the three reasons of Patch 87. Sheets close with Escape or a tap
   outside, take the focus and give it back, and hold the page still. After a send the page goes back to the top,
   where the request card (or the refusal) is.
4. Requests waiting for the counter in amber with their lines and "Annuler", validated ones in green; the order so
   far as a card with "Demander l'addition" filled blue; a pickup order shows its code large, "Payez au comptoir..."
   and "Annuler ma commande".
5. Footer "Propulsé par" + Reflowgo logo (linked to reflowgo.ma) when the server sends `powered_by_logo`.

Changed from before: the header is no longer pinned (only the chips are), so the table name scrolls away; the
place is the page's `h1`; "Dans le panier : n" is replaced by the pill.

Sold-out dishes stay hidden as before (ticket 19: the QR app filters `disabled`); the mockup's "Épuisé" badge is not
built.

Why not in erp_restaurant alone: the screen is drawn by URY's customer app bundle. erp_restaurant side:
`api/ury_compat.get_ordering_context` adds `restaurant_logo` (URY Restaurant `image`, public files only),
`restaurant_name` (`custom_display_name`, else the name) and `powered_by_logo`
(`/assets/erp_restaurant/images/reflowgo-logo.svg`). Without them (upstream server) the header falls back to the
table alone and the footer is not shown.

Risk profile: medium to high. `MobileQRLayout.tsx` is rewritten almost whole on top of Patches 62, 77 to 80 and 87: an
upstream change to this file will not merge, redo it by hand from this entry. `useOrderingSession.ts` untouched.
Needs the manual `cd apps/ury/self-order && yarn build`. A session resumed from a context stored before this
version (Patch 80 resumes it even on a re-scan of the same code) shows no logo until that session ends (paid,
cancelled, expired) or "Recommencer"; the same holds for a logo changed in Settings.

Acceptance criteria and manual test (test-dev, Pro, QR ordering on, "Test ..." items):
1. Scan a table code: logo with "Table N" under it, language switch, "Appeler un serveur", categories, cards with photos.
2. Tap + on a card: the pill "− 1 +" in the same place, card height unchanged, the bar shows 1 article and the total;
   − back to 0 gives the round + again.
3. Tap the bar: the cart sheet; − / + change lines and totals; "Commander" sends, the sheet closes, the request
   card appears in amber.
4. Chips: one category shows only its section; "Tout le menu" shows all; the chips stay at the top while scrolling.
5. "Appeler un serveur": the sheet with three reasons, then "Un serveur arrive".
6. Pickup code: "Commande à emporter", no waiter button, code card after sending.
7. Footer with the Reflowgo logo, opens reflowgo.ma.
8. ar: everything mirrored (logo and place on the right, switch on the left, no Arabic letter clipped), prices left
   to right; en.
9. A site without a logo: the restaurant's name in the header.
10. Regressions: Patch 87 steps 1, 3, 6 and 7 (cancel, pickup cancel, order after a cancel, 4 s reset); "Demander
    l'addition"; Patch 77's busy-table notice; a send refused from the cart sheet shows its message in the sheet.
11. A cart of 10 different dishes: the sheet scrolls, title and × reachable. 360 px phone with a wide logo in
    pickup mode: the header fits. The place stays under the logo and does not touch the language switch.

Patch file: `patches/88-qr-app-new-phone-screen.patch` (both commits). Commit: c7581164, header follow-up b43933ec.

Browser check 2026-12-04 (test-cours, Pro, Administrator, Sonnet agent): steps 1 to 8, 10 (Patch 87 regressions) and 11's width check passed: name as text (no logo on test-cours), pill in place with the card height unchanged, cart sheet and amber request card, chips pinned, waiter sheet, footer link to reflowgo.ma, ar mirrored with prices left to right, en, pickup code card, no console error. At 356 px (iframe) in pickup mode no sideways scroll, the name cut to "Le Com…" and "Commande à emporter" on two lines. Not checked: a site with a logo image, a cart of 10 dishes, a refusal shown in the sheet, "Demander l'addition", the busy-table notice.
Follow-up 2026-12-04 (owner): the place moved under the logo or name; the browser check above saw the old header (place beside the name) and is not redone for it; a logo image was never checked.
Browser check 2026-12-04, header follow-up (test-cours, Sonnet agent, read-only, 400 / 360 px frames): "Table T2" in blue under "Le Comptoir", switch on the other side with no overlap; ar right to left with name and place stacked on the right, switch on the left, nothing clipped; en; pickup "Commande à emporter" under the name with a 70 px gap to the switch at 360 px, no sideways scroll in fr and ar; no console error. Still not checked: a logo image.

### Patch 89 — QR ordering app: loyalty card from the menu ("Nouvelle carte" / "J'ai déjà une carte")

Owner 2026-12-03 / 2026-12-04, ticket 141 (workspace `tasks/141-qr-app-loyalty-signup.md`), drawn first in
`docs/design/qr-ordering-app/` (05 to 06c). Stamps mode shows "+1 tampon" (owner 2026-12-04).

Files touched: `self-order/src/components/QrLoyalty.tsx` (new: banner, bar, card sheet, "sent" sheet),
`self-order/src/lib/loyalty.ts` (new: the gain estimate; separate file for the react-refresh lint rule),
`self-order/src/lib/api.ts` (`OrderingContext.loyalty`, `CustomerOrder.loyalty_attached`, `loyaltySignup`,
`loyaltyLookup`, `loyaltyDetach`), `self-order/src/i18n.tsx` (about 62 `loyalty_*` keys plus `sent_title`,
`sent_counter`, en / fr / ar), `self-order/src/layouts/MobileQRLayout.tsx` (4 hunks: state and the sent effect, the
banner at the top of the menu, the bar above the cart, the two sheets; the cart / waiter sheet body is wrapped
without re-indenting to keep the hunk small: do not reformat it).

What it does (phone layout only; kiosk and tablet layouts unchanged):
1. Banner at the top of the menu, never dismissed: "Gagnez des points avec cette commande" + "Rejoindre" (stamps:
   a stamp); once a card is on the order a green line "Carte de fidélité ajoutée · +N points au paiement" (stamps:
   "+1 tampon par le caissier"). Bar above the cart while browsing: "Gagnez +N points avec cette commande" +
   "Ajouter ma carte". N = floor(order + cart / amount per point), "environ".
2. Sheet "Nouvelle carte": name, phone, consent with the privacy link; checked in the app first (an empty tap uses no
   try); created: the card with its QR (shown once), Google Wallet when the server sends its link, PNG download.
   A number that already has a card: "Ajouter cette carte"; a number known without an active card: "show your card
   or give your number at the till".
3. Sheet "J'ai déjà une carte": phone number only; attached (masked number, "Changer" takes it off), not found
   (create with this number / correct it), too many tries (also for Frappe's HTTP 429). Nothing about the card
   (name, balance, code) is ever shown.
4. When the open order cannot take the card (another customer on it, or a save refused): "Votre carte est
   enregistrée. Pour cette commande, montrez-la à la caisse."
5. After a send without a card, the "Commande envoyée" sheet offers the card once per session. No offer once the
   order is paid or closed. A tap beside the card sheet does not close it (Escape and × do).

Why not in erp_restaurant alone: the screen is drawn by URY's customer app bundle (an iframe of /points was weighed:
same fork lines in a new file, plus sizing, focus and language sync). Everything else is in erp_restaurant:
`qr_loyalty.py` (card kept on URY Ordering Session `custom_loyalty_customer`, put on the session's order by a
POS Invoice before_validate hook, `custom_loyalty_from_qr` mark: earns, never spends until staff scan that card on
that order; split bills inherit it; the bill shows no balance), `api/ury_compat.qr_loyalty_signup / lookup / detach`
(guest, rate-limited per session, per QR code, per phone, per site; never per IP), `get_ordering_context.loyalty`,
`get_customer_order.loyalty_attached`. Without them (upstream server) no offer is shown.

Risk profile: medium. New files carry most of it; `MobileQRLayout.tsx` hunks apply only after Patches 87 and 88.
Deploy and migrate erp_restaurant first (two new fields; a site not migrated shows no offer and keeps working).
Needs the manual `cd apps/ury/self-order && yarn build`. A session resumed from a context stored before this version
(Patch 80) shows no offer until it ends or "Recommencer".
Known limit (owner 2026-12-04): a card typed in by phone spends points only after a waiter app scan on that order (the
till's own scan is refused on a sent order, Patch 47), so a pickup order with such a card earns points only.

Acceptance criteria and manual test (test-cours, Pro, loyalty on in Points mode, QR ordering on, "Test ..." items):
1. Scan a table code: the banner; add a dish: the bar shows "+N points" for the cart.
2. "Ajouter ma carte" → Nouvelle carte: empty tap shows the field message; name, phone, consent → the card with its
   QR, "+N points au paiement"; "Continuer": the banner turns green. The new customer exists in /admin Clients.
3. Send the order, Valider at the till: the till's order is on that customer; pay: points earned once.
4. Another phone, same table code, "J'ai déjà une carte" with that number: attached, masked number; "Changer" takes it
   off (the order goes back to Client comptoir when the card came from this menu).
5. Pay such an order with points at the till: refused ("scan the card"). Waiter app scan of the card on that order,
   then pay with points: accepted. The printed bill shows no balance before the scan.
6. Unknown number: "Aucune carte avec le numéro …"; a number of a customer without a card: the till message.
7. Many lookups from one table: "Trop d'essais".
8. Stamps mode: "+1 tampon", no points estimate.
9. ar (right to left: "+6 نقاط" with the number first, phone number in order) and en.
10. Essentiel, or loyalty off: no banner, no bar, endpoints refused.
11. Regressions of Patches 87 and 88: send from the cart sheet, a refusal shown in the sheet, waiter sheet, cancel.

Patch file: `patches/89-qr-app-loyalty-card.patch`. Commit: 2f674cda.

Browser check 2026-12-04 (test-cours, Pro, loyalty on in Points mode, table T99, Sonnet agent): banner and bar "+2 points" for a 25 DH dish; empty "Créer ma carte" gave the field message with no server call; a tap on the backdrop kept the sheet; card created for "Test QR Fidelite" (QR, Google Wallet button, download) and the banner turned green; "J'ai déjà une carte" with that number gave the masked number and no name or balance, "Changer" back to the field; an unknown number gave its message; the sent sheet offered the card after an order sent without one (cancelled by the customer); ar right to left with "+2 نقاط" number first, en; no console error. Not checked: Valider and payment with points earned, the refusal to spend before a waiter scan and the scan itself, a split bill, the printed bill, stamps mode, Essentiel, "Trop d'essais", a 360 px phone.

## Build and deploy

`pos/vite.config.ts` builds directly into `ury/public/pos` inside this
same repo. There is no separate output directory to manage — building
`pos` from this patched tree, and deploying this repo's `ury/public/pos`
output, is what puts the patches live. The `frontend` and `mosaic` apps
are built separately and must also be rebuilt when their files change
(Patches 01, 03, 05). See `erp_restaurant`'s `URY_FORK_MAINTENANCE.md`
for the full deployment sequence, including the gotcha where a plain
`bench build` against a freshly updated, unpatched `ury` checkout will
silently overwrite this output.

## Update checklist (short form)

1. Fetch new upstream `develop` commits.
2. Diff against the currently pinned commit, scoped to the files listed
   under each patch above.
3. Reapply patches 01 to 10 in order against the new base.
4. For patches 02 and 03 specifically: check `en.json` for new keys and
   translate them into `fr.json` and `ar.json`.
5. For patch 04 specifically: manually re-verify all five acceptance
   criteria listed above, not just that the diff applied cleanly.
6. For patch 01 specifically: keep this fork's version of any conflicting
   image file, re-check the two KPIGrid labels, and re-check the header
in `pos/src/components/Header.tsx`.
7. Rebuild `pos`, `frontend` and `mosaic`, confirm output at
   `ury/public/pos`.
8. Update the pinned commit hash and date at the top of this file.
9. Update the same information in `erp_restaurant`'s
   `URY_FORK_MAINTENANCE.md` so the two repos stay in sync.

## Explicit non-goals

This fork is not a general-purpose customization surface. Anything that
can be implemented as a Frappe hook, custom field, or server-side API in
`erp_restaurant` belongs there, not here. Keeping this patch set as
small as possible is a deliberate choice to minimize what has to
survive every URY update — resist the urge to add another patch here
without first confirming it truly can't be done from `erp_restaurant`
instead.
