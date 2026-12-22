# tomatophish POS

A phone-first point of sale for tomatophish booths at art fairs. It's built from the Figma prototype and uses the master Google Sheet as its database.

- **Fairs** lists today's fair and past fairs (with their totals).
- **Sell** shows today's items in a grid. Tap an item to add it. Pay-what-you-want items ask for an amount. Sold-out items drop to the bottom. Tap a line in the cart to change its price (with a reason).
- **Checkout** has a customer screen (total, name, Zelle / Venmo QR or cash) and then a staff screen (confirm the method, count cash, log the sale).
- **Sales log** shows the totals, a payment split, every sale (tap to expand or void) and each artist's earnings.
- **Close out** counts the cash box against the expected amount and closes the fair.

Sales are saved on the phone first. If the fair's wifi drops, they send automatically once the phone is back online.

## Run it on your computer

```bash
npm install
npm run dev
```

With no sheet connected it runs in **demo mode**: sample items from Show Don't Tell, kept only in your browser. Nothing goes to the sheet.

### Demo link for presenting

Add `?demo` to the site's address, e.g. `https://annnabui.github.io/tomatophish/?demo`. It runs on the Show Don't Tell sample data and never touches the sheet, even though the real site is connected. **Reset demo** in the yellow banner puts the sample data back.

## Connect it to the master sheet

1. Open the master workbook (*tomatophish POS — inventory & sales*) and go to **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with [`apps-script/Code.gs`](apps-script/Code.gs) and save.
3. Go to **Project Settings → Script Properties** and add `PIN`. Pick a short code to share with whoever works the booth.
4. Click **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   Copy the URL that ends in `/exec`.
5. Copy `.env.example` to `.env.local` and paste the URL into `VITE_API_URL`.
6. Run `npm run dev` again. The app will ask for the PIN once, and the phone remembers it.

"Anyone" means anyone with the link can reach the script, but every request needs the PIN. The script only touches FAIRS, FAIR_STOCK, INVENTORY, SALES and SALE_ITEMS.

When you change `Code.gs` later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## New items and automatic codes

Artists add everything on the fair's own tab (`[Fair ID] INVENTORY`) in the artists' file:

- **Existing item:** pick it in Item Name. Type, W, H and $ fill in, and can be changed for that fair, e.g. a fair-only price.
- **New or limited-edition item:** type a new name in Item Name, then fill in Item Type, W, H and $. Once it has a price, it gets the artist's next free code (EW-P after EW-O) and is added to the master `INVENTORY` tab and the artists' `Lists` tab, so it can be picked at later fairs. Until then, Item Code shows "NEW · add a $".
- **Corrections:** fixing the name or details on the tab where an item was first added updates INVENTORY and Lists too, without making a new code.

Code prefixes per artist live in column F of the master `ARTISTS` tab. `Lists` column O records which tab each new item was first added on.

The script lives in the master workbook, not the artists' file, because anyone who can edit a sheet can open and change its scripts.

**One-time setup:** in the master workbook's Apps Script project, add a file called `FairItems.gs` with the contents of [`apps-script/FairItems.gs`](apps-script/FairItems.gs). Then pick `setupFairItemTrigger` in the function menu, click **Run**, and allow access. From then on it runs whenever someone edits the artists' file, plus every 10 minutes as a backup.

## QR codes

Save the collective's QR images as `public/qr/zelle.png` and `public/qr/venmo.png`. Until those files exist, the checkout shows a placeholder.

## Put it online (GitHub Pages)

1. Push this folder to a GitHub repo.
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The sheet's `/exec` URL is in `.env.production`. If you make a new deployment with a new URL, update it there.
4. Every push to `main` builds and publishes the site. On a phone, open it in Safari or Chrome and choose **Add to Home Screen**.

## Where things live

| Path | What |
| --- | --- |
| `src/styles/tokens.css` | Colors, spacing, radii and type styles from the Figma variables |
| `src/icons.tsx` | Icons exported from Figma |
| `src/screens/` | One file per screen group: Fairs, Sell, Checkout, SalesLog |
| `src/lib/api.ts` | Sheet and demo backends, plus the offline outbox |
| `src/config.ts` | QR image paths and the account name |
| `apps-script/Code.gs` | The Google Sheets backend |

## How the sheet is used

- **Items for a fair**: read from `FAIR_STOCK` (which pulls from the artists' `[Fair ID] INVENTORY` tabs), joined to `INVENTORY` for the item type and photo.
- **A sale**: one row in `SALES` and one row per item in `SALE_ITEMS`. The sale ID is made on the phone, so a retry never logs the same sale twice.
- **A void**: sets `SALES` Status to Voided and `SALE_ITEMS` Voided? to Yes. Stock and payouts update through the existing formulas.
- **Closing a fair**: sets `FAIRS` Status to Closed and records the counted cash and the time it closed.
