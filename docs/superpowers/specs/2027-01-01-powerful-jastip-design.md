# Powerful jastip and expense tracking: design

## Goal
One place to run a jastip trip, from the first order to the last payment, and a faster way to record daily spending. Works on a phone in a shop with a bad connection. All screen text in English.

## Trips (`/trips`, `/trips/view?id=`)
Replaces Periods, Expenses and Income. `/periods`, `/pengeluaran` and `/pendapatan` redirect to `/trips`.

- **Trip**: name, dates, currency (JPY when missing), usual exchange rate. A new trip becomes the current trip, so the dashboard never shows Rp 0 after the first product.
- **Orders**: products grouped by customer (name compared without case or outer spaces). Cost = price × rate + extra cost (shipping, tax).
- **Shopping**: the same products as a checklist, grouped by shop, with a small photo. Products without the flag (older data) count as bought.
- **Expenses**: trip spending in the trip currency or rupiah.
- **Payback**: the Expenses tab shows cost per category (flight, hotel, transport and more), how much of it the product profit covers, what is left, and the sales needed to break even.
- **Money rules**
  - Customer still owes = max(0, total − products marked paid in the old version − payments).
  - Net profit = sales − cost − trip expenses.
  - Totals are always computed from the records. Stored totals on a trip are no longer read or written.
- **Price calculator** in the product form: cost and wanted margin give a price rounded up to Rp 1.000.
- **Unpaid** (`/trips/unpaid`): every customer who still owes money, across trips, with a reminder button.
- **WhatsApp bill**: opens WhatsApp with the message filled in; the user presses send. Nothing is sent by the site. English or Indonesian text.

## Order link
Per trip, off until the user turns it on. `/order/{formId}` is public and shows only the trip title, note and seller name. Customers send name, WhatsApp number, product, quantity, link, note. The seller adds a request to the trip or removes it. Rules: only the seller reads requests; anyone may add one while the link is open, at most 200 until the seller clears them.

## Uangkuh
- **Quick entry**: "kopi 25rb bca" becomes a filled-in transaction to check and save.
- **Year report**: money in and out per month and per category for one year.

## Account
- Settings: download all data as an Excel file; delete account (typed confirmation). The site owner's account cannot be deleted there.
- `/jastip-app`: public page that explains the app, linked from the home page and login page.
- Daily database backup by Firestore, kept 7 days. Turned on at launch, with the owner's OK.

## Stored data
Under `workspaces/{uid}`: existing `periods`, `periodItems`, `expenses`, `incomes` (kept for export), new `payments`, `customers`, `itemPhotos`, `settings`. New fields are optional, so no migration. Public: `orderForms/{id}` and `orderForms/{id}/requests`.

## Not now
Paid plans: wait until about 10 people use the app regularly.
