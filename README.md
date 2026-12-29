# Pizza Vaડી — Standalone Dynamic QR Menu (`menu-app/`)

A lightweight, **zero-build**, mobile-first QR Table-Ordering Menu built specifically for **Pizza Vaડી, Surat**.

## Features
- **Instant Load (Zero npm / Zero build errors):** Drag-and-drop `menu-app/` straight onto **Netlify** or **Vercel** for **\$0/month** forever.
- **Complete Official Menu:** All **10 categories**, **86 real items** (exact INR prices + `(J)` Jain badges), and **19 official add-ons** (`Thin Crust +₹100`, `Extra Burrata +₹160`, `Extra Cheese +₹50`, `Thecha +₹50`, `Extra Dip +₹30`, `Extra Topping +₹30`).
- **QR Table Detection:** Opening `https://your-menu-site.com/?table=4` (or `?t=T4`) automatically selects **Table 4** for the entire dining session. Guests can also enter or change their table number manually at the top or inside the cart drawer.
- **In-Site `Place Order` (No WhatsApp Redirect):** Clicking **`Place Order`** keeps the customer inside the menu, generates the formatted order template with Order ID, Table Number, items, customizations, GST & total, and:
  - **Connected Mode:** Set `apiUrl` in `config.js` (e.g. `https://pizza-vadi-api.onrender.com/api`) to save orders directly into MongoDB (`/admin` → **Orders**) and push them to the admin WhatsApp number server-side via Meta Cloud API or Twilio when configured.
  - **Standalone Mode:** Leave `apiUrl: ''` for zero-backend demos — still prepares the exact order message template addressed to the admin phone number with 1-tap Copy.
- **Printable Table QR Cards:** Open `qr-generator.html` to generate & print Table 1–50 QR code cards.

## Files
- `index.html` — Mobile-first QR menu UI
- `styles.css` — Deep Forest `#093129` + Gold `#EBB32D` + Cream `#FAF5EA` theme
- `menu-data.js` — All 10 categories, 86 items, and 19 add-ons
- `config.js` — Set `apiUrl` and `adminWhatsappNumber` here
- `app.js` — Cart, customization sheet, QR `?table=` parser, and `Place Order` handler
- `qr-generator.html` — Printable Table QR Code generator
