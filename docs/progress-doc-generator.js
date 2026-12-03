// Generates docs/Nouvo-Look-Progress-and-Testing.docx (phases, test checklists, brief check).
// Not part of the website. Run: cd /tmp && npm i docx && NODE_PATH=/tmp/node_modules node /home/nouvo-look/docs/progress-doc-generator.js /home/nouvo-look/docs/Nouvo-Look-Progress-and-Testing.docx

const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  AlignmentType, HeadingLevel, LevelFormat, Footer, Header, PageNumber, CheckBox, PageBreak, VerticalAlign,
  ExternalHyperlink,
} = require("docx");

const OUT = process.argv[2];
const FONT = "Arial";
const INK = "2B2326";
const ROSE = "B0605B";
const BLUSH = "F9ECEB";
const LINE = "D9CFD1";

// A4 portrait, 0.75" margins → 11906 - 2*1080 = 9746 DXA content width
const W = 9746;

const p = (text, opts = {}) =>
  new Paragraph({ spacing: { after: 100 }, ...opts, children: [new TextRun({ text, font: FONT, size: 21, ...(opts.run || {}) })] });
const runs = (parts, opts = {}) =>
  new Paragraph({ spacing: { after: 100 }, ...opts, children: parts.map((x) => (typeof x === "string" ? new TextRun({ text: x, font: FONT, size: 21 }) : new TextRun({ font: FONT, size: 21, ...x }))) });
const h1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text })] });
const h2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text })] });
const bullet = (text) =>
  new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: 60 }, children: richText(text, 21) });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

// "**bold** rest" → runs
function richText(text, size) {
  const out = [];
  text.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith("**")) out.push(new TextRun({ text: part.slice(2, -2), bold: true, font: FONT, size }));
    else out.push(new TextRun({ text: part, font: FONT, size }));
  });
  return out;
}

const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const borders = { top: border, bottom: border, left: border, right: border };
const cellMargins = { top: 70, bottom: 70, left: 90, right: 90 };

function cell(content, width, { header = false, fill, center = false } = {}) {
  const children = Array.isArray(content)
    ? content
    : [new Paragraph({ alignment: center ? AlignmentType.CENTER : AlignmentType.LEFT, children: header ? [new TextRun({ text: content, bold: true, font: FONT, size: 18, color: "FFFFFF" })] : richText(content, 18) })];
  return new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    margins: cellMargins,
    verticalAlign: VerticalAlign.TOP,
    shading: header ? { fill: INK, type: ShadingType.CLEAR, color: "auto" } : fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    children,
  });
}

const box = () =>
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new CheckBox({ checked: false, checkedState: { value: "2612", font: "MS Gothic" }, uncheckedState: { value: "2610", font: "MS Gothic" } })] });

// Test checklist table: # | What to do | Expected result | Good | Not good | Comments
const TEST_COLS = [420, 2600, 2580, 760, 760, 2626];
function testTable(tests) {
  const header = new TableRow({
    tableHeader: true,
    children: ["#", "What to do", "Expected result", "Good", "Not good", "Comments"].map((t, i) => cell(t, TEST_COLS[i], { header: true, center: i === 0 || i === 3 || i === 4 })),
  });
  const rows = tests.map(
    ([todo, expected], i) =>
      new TableRow({
        cantSplit: true,
        children: [
          cell(String(i + 1), TEST_COLS[0], { center: true, fill: i % 2 ? undefined : "FCF8F8" }),
          cell(todo, TEST_COLS[1], { fill: i % 2 ? undefined : "FCF8F8" }),
          cell(expected, TEST_COLS[2], { fill: i % 2 ? undefined : "FCF8F8" }),
          cell([box()], TEST_COLS[3], { fill: i % 2 ? undefined : "FCF8F8" }),
          cell([box()], TEST_COLS[4], { fill: i % 2 ? undefined : "FCF8F8" }),
          cell([new Paragraph({ children: [] })], TEST_COLS[5], { fill: i % 2 ? undefined : "FCF8F8" }),
        ],
      }),
  );
  const summary = new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        borders,
        columnSpan: 3,
        width: { size: TEST_COLS[0] + TEST_COLS[1] + TEST_COLS[2], type: WidthType.DXA },
        margins: cellMargins,
        shading: { fill: BLUSH, type: ShadingType.CLEAR, color: "auto" },
        children: [new Paragraph({ children: [new TextRun({ text: "Overall: is this phase good?", bold: true, font: FONT, size: 19 })] })],
      }),
      cell([box()], TEST_COLS[3], { fill: BLUSH }),
      cell([box()], TEST_COLS[4], { fill: BLUSH }),
      cell([new Paragraph({ children: [] })], TEST_COLS[5], { fill: BLUSH }),
    ],
  });
  const comments = new TableRow({
    cantSplit: true,
    height: { value: 1000, rule: "atLeast" },
    children: [
      new TableCell({
        borders,
        columnSpan: 6,
        width: { size: W, type: WidthType.DXA },
        margins: cellMargins,
        children: [new Paragraph({ children: [new TextRun({ text: "Other comments on this phase", bold: true, font: FONT, size: 18, color: ROSE })] }), new Paragraph({ children: [] })],
      }),
    ],
  });
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: TEST_COLS, rows: [header, ...rows, summary, comments] });
}

function simpleTable(cols, headers, rows, fills = []) {
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: cols,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, cols[i], { header: true })) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, cols[i], { fill: fills[ri]?.[i] ?? (ri % 2 ? undefined : "FCF8F8") })) })),
    ],
  });
}

function commentBox(label) {
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    rows: [
      new TableRow({
        height: { value: 1100, rule: "atLeast" },
        children: [
          new TableCell({
            borders,
            width: { size: W, type: WidthType.DXA },
            margins: cellMargins,
            children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, font: FONT, size: 18, color: ROSE })] }), new Paragraph({ children: [] })],
          }),
        ],
      }),
    ],
  });
}

const space = () => new Paragraph({ spacing: { after: 80 }, children: [] });

// ------------------------------------------------------------------ Content

const phases = [
  {
    title: "Phase 1: Project setup, database, admin login",
    status: "Done · commit 5ed45ba",
    built: [
      "**Docker setup** (project name “thrift-site”): the website on port 3001, PostgreSQL on port 5434 (5433 was already used by another project on this computer), and Mailpit, which catches every email in development, on port 8026. Everything starts with “docker compose up”.",
      "**Git** from the start, with .gitattributes (LF line endings for Linux and Windows/WSL2). Secrets live in .env, which is never committed; .env.example shows what to fill in.",
      "**Stack:** Next.js + TypeScript, PostgreSQL + Prisma, Tailwind CSS. The full database structure for all 7 phases was designed up front.",
      "**One admin account**, created from the ADMIN_EMAIL / ADMIN_PASSWORD values in .env by the seed script.",
      "**Secure login** that works for the website and a future mobile app (tokens). Login attempts are rate-limited, and admin pages and the admin API are protected.",
      "**API documentation** page at /api/docs (OpenAPI).",
      "**README** (how to run, how to back up the database and photos) and **CLAUDE.md** (stack, decisions, how to run).",
    ],
    tests: [
      ["Open http://localhost:3001", "The site opens."],
      ["Open http://localhost:3001/admin without logging in", "You are sent to the admin login page."],
      ["Log in with a wrong password", "“Incorrect email or password” appears."],
      ["Log in with the email and password from .env", "The admin dashboard opens."],
      ["Refresh the page, or come back after 20 minutes", "You are still logged in."],
      ["Click Log out, then open /admin again", "You are back on the login page."],
      ["Open the admin login on your phone (same Wi-Fi, http://<computer IP>:3001/admin)", "The page fits the phone screen."],
      ["Open http://localhost:3001/api/docs", "The API documentation opens."],
      ["Open http://localhost:8026", "The Mailpit inbox opens."],
      ["Change ADMIN_EMAIL in .env to your own email, then run “docker compose restart web”", "You can log in with the new email."],
    ],
  },
  {
    title: "Phase 2: Products, photos, categories, batches, discounts, settings",
    status: "Done · commit 733b20f",
    built: [
      "**Categories:** names in English and French, display order, which measurements apply (e.g. tops: bust, length), active on/off. A category that still has products can't be deleted.",
      "**Product screen** (create and edit on one screen): up to 12 photos (reorder, the first is the main one), title and description in English (French optional), category, letter size (one, or two neighbours such as S/M), EU size (e.g. 36/38), size notes, measurements in cm for that category, condition, brand, price.",
      "**Discounts:** a sale price or a percentage (up to 90%), with optional start and end dates (Mauritius time). A live preview shows the price customers see today.",
      "**Statuses:** draft, on sale, hidden, reserved, sold. An item can only go on sale when complete (the screen lists what's missing). **Mark as sold** for sales outside the website records an offline sale in the sales history. **Release** puts a reserved item back on sale. **Delete** removes it from the shop, and the sales history keeps its copy.",
      "**Batches:** default category, sizes, price and discount that pre-fill each new item. **Bulk upload**: every photo becomes a draft item. A quick-edit list lets you set title, price and condition, then use **Put all ready drafts on sale**.",
      "**Settings:** delivery fee (starts at Rs 100), days sold items stay visible (starts at 2), payment QR code.",
      "**Photo processing:** converted to WebP, resized to max 1600 px plus a 600 px thumbnail, rotated upright, **all metadata removed (including GPS location)**. Only JPEG/PNG/WebP up to 15 MB.",
      "**Sample data:** 7 categories, 13 sample products with placeholder photos, a sample batch with 3 drafts (turn off with SEED_SAMPLE_DATA=false).",
    ],
    tests: [
      ["Categories: rename one, change its measurements, add a new one", "Changes are saved and the new category appears."],
      ["Try to delete a category that has products", "It is refused, with a clear message."],
      ["New product: add 2–3 photos, fill everything, pick sizes S then M, set a price with 15% off, click **Save & put on sale**", "Sizes show as S/M, the price preview is right, and the item is on sale."],
      ["Edit it: reorder photos, delete one, change the price", "Changes are saved; the first photo is the main one."],
      ["Click **Hide from shop**, then **Put back on sale**", "The status changes each time."],
      ["Create a product without a photo and click **Save as draft**", "It's saved as a draft; the status panel lists what's missing."],
      ["Click **Mark as sold…** on an item that's on sale; fill in name and payment, try a past date", "The item becomes Sold; it appears in Sales history (Phase 5)."],
      ["Create a batch with defaults, bulk upload 3–5 real phone photos", "Each photo becomes a draft with the defaults filled in."],
      ["In the batch, fill in title, price and condition per row, then **Put all ready drafts on sale**", "Complete drafts go on sale."],
      ["Settings: change the delivery fee and the sold-visible days; upload your real QR code", "Values are saved and the QR code is shown."],
      ["Upload a phone photo taken with location turned on", "The stored photo has no location data."],
    ],
  },
  {
    title: "Phase 3: Customer shop, filters, product page, languages",
    status: "Done · commit 7f2cc37",
    built: [
      "**English and French:** the site picks the visitor's language automatically. The EN | FR switch keeps the same page and filters, and the choice is remembered. All menus and buttons are in both languages, and the product title and description fall back to English when no French is entered.",
      "**Shop page:** clean grid with large photos and clear prices, category chips, **Filters** (letter size, EU size, price range, condition, on sale only), sort (newest, price low/high), search (titles in both languages, brand, category), and “Show more”.",
      "**Badges:** Reserved and Sold (faded, can't be ordered), and −x% for discounts. Sold items disappear automatically after the days set in Settings.",
      "**Product page:** swipeable photos, tap to zoom (pinch or double-tap), sizes, fit notes, measurements, condition (with a short explanation), price with the original crossed out, and an “All sales are final” notice.",
      "Mobile-first design (soft colours, lots of white space), a translated “page not found” page, and search-engine information for products.",
      "**Public API** for the future app: products, product details, categories (in English or French).",
      "Admin: **View in shop** link on each product.",
    ],
    tests: [
      ["Open http://localhost:3001 (try with the phone set to French)", "It opens in English, or /fr for a French phone."],
      ["Tap **EN | FR** on a product page and on a filtered shop page", "Same page, same filters, other language. It's remembered next time."],
      ["Tap category chips; open **Filters**, choose size M, a price range, “On sale only”, **Show results**", "Only matching items show; the count is right."],
      ["Try each sort order", "Items reorder correctly (price uses the discounted price)."],
      ["Search: “jeans”, a brand, a French word like “robe”", "Matching items show."],
      ["Open a product: swipe photos, tap to zoom", "Gallery and zoom work on the phone."],
      ["Check sizes, fit notes, measurements, condition, “All sales are final”", "All shown correctly."],
      ["Check a discounted item", "−x% badge and crossed-out original price."],
      ["Check a sold item; set “days sold items stay visible” to 0", "Shows “Sold”, then disappears when set to 0."],
      ["Hide a product in the admin", "It disappears from the shop."],
      ["Remove a product's French title, view it on /fr", "The English title is shown."],
      ["Open an unknown address, e.g. /fr/xyz", "A translated “page not found” with a link back."],
    ],
  },
  {
    title: "Phase 4: Cart, checkout, reservation, emails, customer accounts",
    status: "Done · commit a5227c6",
    built: [
      "**Cart:** add from the product page, with an item count on the bag icon. View, remove, subtotal, delivery fee and total. The cart is kept for guests (cookie) and for logged-in customers (account); the guest cart moves into the account on login or sign-up.",
      "**If an item in a cart gets reserved or sold**, the cart shows a clear message, leaves it out of the total, and checkout is blocked for that item.",
      "**Checkout:** name, phone, email, delivery address, **optional map pin** (OpenStreetMap: tap, drag, or “use my location”; must be in Mauritius), **Pay by QR** (only offered once a QR code is uploaded) or **Pay on delivery**. The delivery fee and “All sales are final” are shown before confirming.",
      "**Placing the order:** the items switch to **Reserved** at once (if two people order the same piece at the same moment, only one gets it). All prices, discounts, fees and totals are computed on the server. If a price changed meanwhile, the customer is asked to confirm the new total. The order status is **Placed**, and **the current delivery fee is stored on the order**. A permanent copy of each item (details and photo) is saved for the sales history.",
      "**Order page / confirmation:** thank-you message, status steps, your QR code with the exact amount (Pay by QR), items, totals and the map pin. Guests reach it through a **private link**.",
      "**Confirmation email** in the customer's language, with the QR code, totals and the private link (caught by Mailpit in development).",
      "**Customer accounts** (optional): sign up, log in, **My orders**. Guests can always order without an account.",
    ],
    tests: [
      ["Upload your QR code in Settings first", "Pay by QR becomes available at checkout."],
      ["Add 2 items to the cart; open the cart; remove one", "Count, subtotal, Rs 100 fee and total are right."],
      ["Checkout: fill in details, **Add a pin on the map**, choose **Pay by QR**, confirm", "“Thank you” page with QR code, exact amount, items, map."],
      ["Open Mailpit (http://localhost:8026)", "Confirmation email with QR code and “View your order” link."],
      ["Order on the French site", "French page and French email."],
      ["Second browser: put item X in the cart. First browser: order item X. Back in the second browser, open the cart", "“Someone else has just ordered this piece…”; checkout blocked for it; the product page shows Reserved."],
      ["Admin: check the ordered items", "They show as Reserved, with the order number."],
      ["Release one item of a 2-item order, then refresh the customer's order page", "Item marked “No longer part of this order”; total recalculated; fee unchanged."],
      ["Change the delivery fee in Settings", "New carts use the new fee; existing orders keep theirs."],
      ["Create an account, order while logged in", "The order appears under My orders."],
      ["Add items as a guest, then log in", "The items move into the account cart."],
    ],
  },
  {
    title: "Phase 5: Admin orders dashboard and sales history",
    status: "Done · commit a1699e7",
    built: [
      "**Orders list:** new (unopened) orders first with a “New” badge, plus a red count on the Orders tab. Status tabs (To handle, New, Placed, Paid, Out for delivery, Completed, Cancelled, All), and search by order number, name, phone or email.",
      "**Order page:** customer name, phone (**Call** / **WhatsApp** links), email, delivery address, **map pin** with “Open in Google Maps”, payment method, dates, items with photos, totals, and **private notes**.",
      "**Status changes:** Placed → Paid → Out for delivery → Completed, or Cancelled. **Completed** marks all items sold (Sold badge, then hidden after the set days). **Cancelled** puts all items back on sale. Completed and cancelled are final. Each item can also be marked sold or released on its own.",
      "**Sales history:** every item sold (website and offline), from the permanent copy, so it never changes when products are edited or deleted. Filters: date range (with Today / This month / Last month / This year), category, batch, payment method. Totals: items sold, item sales, discounts, delivery fees, total. **CSV export** with all details (item, original price, discount, final price, fee, total, payment method, customer name/phone/email, address, map location, dates placed/paid/completed, photo link).",
      "**Dashboard:** new orders, orders to handle, sales this month, latest orders.",
    ],
    tests: [
      ["Place 2 orders on the shop (one Pay by QR with a pin, one Pay on delivery)", "Dashboard shows 2 new orders; red badge on Orders."],
      ["Orders list: try the tabs and search (order number, name, phone)", "The right orders show."],
      ["Open an order", "Customer details, Call/WhatsApp, address, map, Google Maps link, items, totals. The “New” badge goes away."],
      ["Click **Mark paid** → **Mark out for delivery** → **Mark completed**", "The status updates; the customer's order page follows; the items show “Sold” in the shop."],
      ["On another order click **Cancel order**", "Items are back on sale; the customer's page says cancelled."],
      ["Type and save a private note", "The note is saved."],
      ["Sales: try the date shortcuts and filters", "List and totals change accordingly."],
      ["Click **Download CSV** and open it in Excel", "All columns present, accents display correctly."],
      ["Mark a product sold from its page (offline sale)", "It appears in Sales history, not in Orders."],
      ["Edit or delete a product that was sold; check Sales history", "The sale still shows the original title, photo and price."],
    ],
  },
  {
    title: "Phase 6: Order chat",
    status: "Done",
    built: [
      "**Chat on every website order**, open from the moment the order is placed. Customers find it on their order page (private link or account), and you find it on the admin order page. Use it to arrange the delivery date and time.",
      "**Updates every few seconds** (polling while the page is open, paused in the background). No reload needed, no real-time server.",
      "**Unread indicators, admin side:** the red badge on the Orders tab (new orders + orders with unread messages, refreshed every 20 seconds), a blue “💬 x new” badge per order in the list, a note on the dashboard, and “x new” on the order's chat.",
      "**Unread indicators, customer side:** “x new messages” on the order page, under My orders, and a dot on the account icon.",
      "**Email notifications to both sides** (your choice). You get an email when a customer writes; the customer gets one, in their language, when you reply, with a “Read and reply” link to the chat. **At most one email per order every 15 minutes**, and none while the other person is on the chat right now.",
      "Order links are now calculated from the order and the site's secret key, so any email can include the customer's private link. Changing JWT_SECRET in .env would break existing order links.",
      "**Chat API** for the future mobile app, in the API documentation. Messages up to 2000 characters, with a rate limit against spam.",
    ],
    tests: [
      ["Place an order; on the thank-you page scroll to **Chat with us**; send a message", "It appears in the chat."],
      ["As admin, wait up to 20 seconds (or reload)", "Orders tab badge goes up; dashboard shows the unread note; the order shows “💬 1 new” in the list."],
      ["Open the order in the admin", "The **Chat** card shows the message with “1 new”."],
      ["Reply while the customer's order page is open (second browser or phone)", "The reply appears on the customer page within ~5 seconds, without reloading."],
      ["Write as the customer while the admin order page is open", "It appears in the admin within ~5 seconds."],
      ["Open Mailpit (http://localhost:8026)", "You got “New message from <name> (NL-…)” with a link to the order."],
      ["Close the customer page, wait 1 minute, then reply as admin", "The customer gets “New message about your order…”; “Read and reply” opens the chat."],
      ["Send 3 replies quickly", "Only one email to the customer (max one per 15 minutes)."],
      ["Place an order on the French site and reply", "Chat and email are in French."],
      ["Logged-in customer: you reply, the customer opens “My orders”", "“1 new message” on the order and a dot on the account icon; gone after opening the chat."],
      ["Send a message with line breaks; try sending an empty message", "Line breaks are kept; an empty message can't be sent."],
    ],
  },
  {
    title: "Phase 7: Polish, emails, policy pages, performance",
    status: "Done",
    built: [
      "**Policy pages** in English and French: Privacy policy (essential cookies only, no tracking, your rights under the Mauritius Data Protection Act 2017), Terms of sale, Returns policy (all sales final). **These are drafts: please review them** (text in src/content/legal.ts).",
      "**Contact page** in both languages, showing what you fill in under Settings › Contact details: email, phone (Call and WhatsApp buttons), Instagram and Facebook. Empty fields are hidden.",
      "**New footer** with links to Contact, Returns, Terms, Privacy, Cart and My account.",
      "**Order status emails** to the customer, in their language, when you mark an order Paid, Out for delivery, Completed (a short thank-you) or Cancelled. Each is sent only once, even if you switch a status back and forth.",
      "**New order alert** to you: order number, items, customer, phone, address, map pin link, payment method, total, and a button to open it in the admin.",
      "**Forgot password** for customer accounts: a link by email, valid 1 hour, single use. Using it logs the customer out of other devices. It never reveals whether an email has an account.",
      "All emails share one look (logo, rounded card, footer).",
      "**Production setup:** an optimized production build (Dockerfile.prod + docker-compose.prod.yml) and a README “Going live” section (server, HTTPS, .env values, email provider, backups).",
      "**Speed and accessibility** (Lighthouse, production build, mobile): shop 89–97, product 93, contact 90, cart 97 for performance; accessibility 100 and best practices 100 everywhere. The rose colour was darkened very slightly so white text on it is easy to read.",
      "Site icon (browser tab) and robots.txt, so search engines skip the admin and private pages.",
    ],
    tests: [
      ["Open the footer links (Contact, Returns, Terms, Privacy) in English and French", "Each page opens in the right language."],
      ["Read the three policy pages", "Content is right for your shop (note changes in Comments)."],
      ["Admin › Settings › Contact details: enter your email, phone, Instagram and Facebook; save", "Saved. A wrong email or a non-https link is refused."],
      ["Open the Contact page", "Your details show, with working Call, WhatsApp, Instagram and Facebook buttons."],
      ["Place an order (Mailpit open at http://localhost:8026)", "The customer gets the confirmation; you get “New order NL-… · Rs … · …”."],
      ["Mark the order Paid, then Out for delivery, then Completed", "The customer gets one email for each step (in French for French orders)."],
      ["Cancel another order", "The customer gets a cancellation email."],
      ["Log in page › **Forgot password?** › enter a customer email", "“If an account exists…” message; a reset email in Mailpit."],
      ["Open the reset link, set a new password, then log in", "The new password works; the old one doesn't; the link can't be used twice."],
      ["Look at the browser tab", "The Nouvo Look “N” icon shows."],
      ["Optional: follow README “Going live” on a test server", "The site runs in production mode with real emails."],
    ],
  },
  {
    title: "Polish round: filters, cart drawer, quick add, real photos, mascot",
    status: "Done",
    built: [
      "**Filters are kept** when you open a product and click “Back to shop” (the browser Back button already kept them).",
      "**Cart drawer:** the bag icon opens a cart panel on the right with photos, prices, totals, Remove, View cart and Checkout. On a computer it pushes the shop to the left and can be collapsed with the tab on its edge; it remembers whether you left it open. On a phone it slides over the page (tap outside or press Esc to close). While it's closed, a floating bag button shows how many items are in the cart.",
      "**Add to cart from the shop grid:** a round bag button on each available photo adds the piece without leaving the shop. It turns into a ✓ when the piece is in the cart. Reserved and sold pieces have no button.",
      "**Real sample photos:** the 13 demo products now use free Unsplash photos (credits in prisma/sample-photos/CREDITS.md). On the Render demo, the old placeholder products are replaced automatically on the next start.",
      "**Mimi, the shop mascot:** a little girl with bangs who walks next to the logo, follows the mouse with her eyes, hops when you click, waves and says something cute (EN/FR) when you click her, and cheers with a heart when something is added to the cart. With “reduce motion” turned on, she stands still.",
      "**Mimi 2 (stand-in drawing until your pose images arrive):** restyled after your picture (pigtails, round sunglasses, white tee, denim overalls) and a bit bigger. On computers she naps when nobody moves for 25 seconds, and every 20–35 seconds has a little adventure: peeking from behind a photo with puppy eyes (“This one? 🥺”; click her to open it), hopping across photos, trying a piece on, tugging at the cart tab (“so heavy!”), or a sunglasses pose. On phones she only stays in the header.",
      "Small touches: cards fade in and get a soft shadow on hover; the cart count pops when it changes.",
      "A backup of the site before these changes is on the GitHub branch backup/pre-flair.",
    ],
    tests: [
      ["In the shop, choose a category and a size, open a product, click “← Back to shop”", "You're back on the same filtered list."],
      ["Click the bag button on a product photo", "The cart panel opens with the piece, the cart count goes up, Mimi cheers and the photo shows ✓."],
      ["In the panel, click Remove", "The piece disappears, the count goes down and the photo shows the bag button again."],
      ["Computer: collapse the panel with the tab on its edge, then reload", "It stays closed; the floating bag button on the right reopens it."],
      ["Phone: add a piece, then tap outside the panel", "The panel slides over the page and closes; the floating bag button shows the count."],
      ["Open a product page and click Add to cart", "The cart panel opens too."],
      ["Click Mimi a few times, in English and French", "She waves and says a different line each time, in the right language."],
      ["Move the mouse around and click somewhere on the page", "Her eyes follow the mouse; she turns and hops toward the click."],
      ["Computer: stay on the shop and wait about a minute without typing", "Mimi does a few different adventures (peek, hop, try-on, pose; the cart tug needs something in the cart)."],
      ["When she peeks with puppy eyes, click her", "The product she suggested opens."],
      ["Leave the mouse alone for 30 seconds", "Mimi falls asleep (z z z); moving the mouse wakes her up."],
      ["Turn on “Reduce motion” in your phone or computer settings", "Mimi stands still; the site works the same."],
      ["Open the Render demo after it redeploys", "The shop shows the new photo products instead of the old coloured placeholders."],
    ],
  },
];

phases.push({
  title: "Festive themes",
  status: "Done",
  built: [
    "**New Themes page in the admin** with four ready-made themes: **Christmas** (red and green, falling snow, twinkling lights under the header, Mimi in a Santa hat), **Valentine's Day** (pinks, floating hearts, heart garland, heart clip), **Diwali** (gold and orange, sparkles, little lamps, marigold) and **Chinese New Year** (red and gold, swaying lanterns, gold sparkles, red bow).",
    "Each theme has an **animated banner** above the header with your own message in English and French (French can be left empty) and an optional link, for example to the sale items. A live preview shows under the form.",
    "**Dates or by hand:** “Automatic” runs each theme during its dates; “Off” shows none; or force one theme right now. Christmas (1–26 Dec) and Valentine's (7–14 Feb) come with dates set; Diwali and Chinese New Year change every year, so you set them.",
    "Colours are designed so text stays easy to read; decorations never block buttons, are lighter on phones and stop with “reduce motion”. The admin itself never changes colour.",
    "Since today is in the Christmas dates, **Christmas shows on the shop now** (switch to “Off” on the Themes page if you'd rather not).",
  ],
  tests: [
    ["Admin › Themes", "Four themes; “Showing now: 🎄 Christmas” (during 1–26 Dec)."],
    ["Change the Christmas banner text and link (e.g. /?sale=1), Save, open the shop", "The new message shows in the banner; clicking it opens the sale items."],
    ["Switch the shop to French", "The French banner shows (or the English one if French is empty)."],
    ["Pick “Show Valentine's Day now”, then open the shop", "Pink colours, floating hearts, heart garland, Mimi with a heart clip."],
    ["Try Diwali and Chinese New Year the same way", "Each has its own colours, decorations and Mimi accessory."],
    ["Set an end date before the start date, or a link like “javascript:…”, and Save", "Refused with a clear message."],
    ["Pick “Off”", "The shop goes back to its normal look."],
    ["Pick “Automatic” again", "The theme whose dates include today shows (Christmas in December)."],
  ],
});

phases.push({
  title: "Shopper extras and a richer dashboard",
  status: "Done",
  built: [
    "**Endless scrolling:** the shop now loads the next 24 pieces by itself as you scroll down. The “Show more” button is still there as a fallback.",
    "**Saved pieces (hearts):** a heart on every piece and on the product page. Guests' hearts are kept on their phone or computer; after logging in they move into the account and follow the customer everywhere. A “Saved pieces” page lists them, with a heart in the header (computers and tablets) and a “♥ Saved” link next to the item count on phones.",
    "**You may also like:** a row of similar available pieces under each product (same category and sizes first).",
    "**“New” badge** on pieces put on sale in the last 7 days. Change the number of days in Settings (0 turns it off).",
    "**Share button** on each product: the phone's share menu, or WhatsApp and “Copy link” on a computer.",
    "**3D Mimi:** on computers, a little 3D Mimi (made with three.js) sits in the bottom-left corner on a cushion, tossing a beach ball and watching it. Click her and she waves; at Christmas she wears a Santa hat. The original Mimi by the logo is unchanged.",
    "**Dashboard:** sales today, this week and this month (with the change against the same days last month), sales by category this month, slow movers (on sale more than 60 days) and the most wished-for pieces.",
  ],
  tests: [
    ["Scroll to the bottom of the shop (with more than 24 pieces)", "The next pieces load by themselves; Back still returns to the previous page, not page by page."],
    ["Tap the heart on a piece", "It fills in; the header heart (or “♥ Saved” on phones) shows the count."],
    ["Open Saved pieces", "The saved pieces are listed; tapping a heart there removes it."],
    ["As a guest, save a piece, then log in", "The piece is still saved, now in your account (check on another device)."],
    ["Open a product", "“You may also like” shows similar pieces underneath."],
    ["Put a new piece on sale", "It shows a “New” badge; Settings › “Days the New badge shows” changes how long (0 = off)."],
    ["Tap Share on a product (phone and computer)", "The phone's share menu opens; on a computer, WhatsApp and Copy link."],
    ["On a computer, wait a moment on the shop", "3D Mimi appears in the bottom-left corner playing with her ball; clicking her makes her wave; she steps aside when you reach the footer."],
    ["Open the admin dashboard", "Sales today / week / month, comparison with last month, sales by category, slow movers and most wished-for."],
  ],
});

phases.push({
  title: "Emails on the Render demo (Brevo)",
  status: "Ready, needs your Brevo details",
  built: [
    "No new code: all emails were already built. They only need an email provider's settings.",
    "**Brevo** (free, 300 emails a day) on port **2525**, because Render's free plan blocks the usual email ports.",
    "Step-by-step instructions in the README (“Turning on emails”), plus notes in render.yaml and .env.example.",
    "Without your own domain, emails come from a verified address (e.g. your Gmail) and may land in spam. With a domain later, add Brevo's DNS records and change MAIL_FROM; no code change.",
  ],
  tests: [
    ["Add the 5 SMTP settings in Render and redeploy", "The service starts normally; the logs no longer say “[email] Skipped”."],
    ["Place a guest order with your own email", "You get the order confirmation (with the QR code for Pay by QR); ADMIN_EMAIL gets the new-order alert."],
    ["In the admin, mark the order Paid", "The customer gets the status email in the order's language."],
    ["Send a chat message from the admin", "The customer gets a chat email with a link to the chat."],
    ["Use “Forgot password” on a customer account", "The reset email arrives and its link works."],
    ["Open the emails", "Photos load and links open the Render site; check spam folders too."],
  ],
});

phases.push({
  title: "Home button",
  status: "Done",
  built: [
    "A **house icon** in the header, before the search icon, on phones and computers. Testers didn't realise the logo goes home; the logo still does too.",
    "On the shop home the house is highlighted (rose colour) to show where you are.",
    "The header icons are slightly narrower on phones so everything still fits, and Mimi keeps her spot on most phones. On very small phones (under 360px wide) Mimi's header spot is hidden, because the logo and icons already overlapped there.",
  ],
  tests: [
    ["Open a product, the cart or your account, then tap the house icon", "You're back on the shop home, with filters and search cleared."],
    ["Look at the house icon on the shop home", "It's highlighted in rose; on other pages it's black."],
    ["Tap the “Nouvo Look” logo", "Still goes to the shop home."],
    ["Switch to French, then use the house icon", "Goes to the French shop home (screen readers read “Accueil”)."],
    ["Check on a phone", "Logo, Mimi and all header icons fit on one line without overlapping."],
  ],
});

const planned = [];

// Requirements check: [requirement, phase, status, note]
const req = [
  ["Working rules", null],
  ["Only build what is described; ask when unclear", "All", "Done", "Questions asked at each step"],
  ["Ask before adding any library or service", "All", "Done", "Approved list in the plan; extras explained (Prisma driver, tsx)"],
  ["One phase at a time, wait for your OK", "All", "Done", ""],
  ["Each phase: docker compose up, checklist, Git commit", "All", "Done", "Also pushed to GitHub (VivekHur/nouvo-look, public)"],
  ["Keep CLAUDE.md updated", "All", "Done", ""],
  ["Environment", null],
  ["Docker / docker-compose, works on Linux and Windows (WSL2)", "1", "Done*", "*Tested on Linux only; please try once on Windows/WSL2"],
  ["Project name “thrift-site”, non-default ports", "1", "Done", "Web 3001, database 5434 (5433 was taken), Mailpit 8026"],
  ["Git from the start, .gitattributes LF, .env + .env.example", "1", "Done", ""],
  ["Next.js + TypeScript, PostgreSQL, Prisma, Tailwind", "1", "Done", "Next.js 16 (current stable) instead of 15"],
  ["Photos on a Docker volume behind an interface (cloud later)", "2", "Done", ""],
  ["Currency Mauritian Rupee (Rs)", "2–5", "Done", "Whole rupees"],
  ["Business rules", null],
  ["Confirm cart → order “placed”, chat opens immediately", "4, 6", "Done", ""],
  ["Statuses placed, paid, out for delivery, completed, cancelled; changed manually", "5", "Done", ""],
  ["Placed → items reserved, can't be added elsewhere, no time limit", "4", "Done", ""],
  ["Cancel / release → back on sale", "2, 5", "Done", ""],
  ["Mark sold / complete → “Sold” badge for N days (default 2), then hidden", "2, 3, 5", "Done", ""],
  ["Reserved/sold item in a cart → clear message, checkout blocked for it", "4", "Done", ""],
  ["Permanent sales history with full snapshot", "4, 5", "Done", "Survives product edits and deletion"],
  ["Sales history page: filters, totals, CSV", "5", "Done", ""],
  ["Flat delivery fee in settings (Rs 100), stored per order, shown before confirming", "2, 4", "Done", ""],
  ["Letter size and/or EU size, size notes, measurements by category", "2, 3", "Done", "Up to 2 neighbouring sizes (your choice)"],
  ["Conditions: New with tags, Like new, Good, Fair", "2", "Done", ""],
  ["All sales final, shown on product pages and checkout", "3, 4", "Done", "Also in cart and email"],
  ["English and French with switcher", "3", "Done", ""],
  ["All site text in both languages (menus, buttons, emails, policy pages)", "3, 4, 7", "Done", "Admin is English only (your choice)"],
  ["Product title/description: English required, French optional with fallback", "2, 3", "Done", ""],
  ["Admin", null],
  ["Secure admin login, single admin from .env/seed", "1", "Done", "Admin screens are English only (your choice)"],
  ["Create product with photos and all fields on one screen", "2", "Done", ""],
  ["Discount: sale price or %, optional dates, original crossed out", "2, 3", "Done", ""],
  ["Edit any product incl. price anytime; mark sold, hidden, release", "2", "Done", ""],
  ["Batches with defaults; adjust individually; bulk photo upload to drafts", "2", "Done", ""],
  ["Manage categories", "2", "Done", ""],
  ["Orders dashboard: new orders, payment, customer, address, map, status", "5", "Done", ""],
  ["Settings: QR code, delivery fee, days sold items stay visible", "2", "Done", ""],
  ["Customer side", null],
  ["Easy browsing: clean grid, large photos, clear prices", "3", "Done", ""],
  ["Filters: category, sizes, price range, condition, on sale; sort; search", "3", "Done", ""],
  ["Product page: gallery with zoom, sizes, notes, measurements, condition, price, add to cart", "3, 4", "Done", ""],
  ["One-of-a-kind items (quantity 1)", "2–4", "Done", ""],
  ["Cart: view, remove, subtotal, fee, total; persists logged in or not", "4", "Done", ""],
  ["Checkout: name, phone, email; address + optional Leaflet/OSM pin", "4", "Done", ""],
  ["Pay by QR (QR + amount, confirmed manually) or Pay on delivery", "4, 5", "Done", ""],
  ["Order confirmation page and email", "4", "Done", ""],
  ["Customers and auth", null],
  ["Guest checkout; email with private link to order page (status + chat)", "4, 6", "Done", ""],
  ["Optional customer accounts with order history", "4", "Done", ""],
  ["Auth works for website and future mobile app (tokens)", "1, 4", "Done", ""],
  ["Chat", null],
  ["Chat on order page for customer and admin", "6", "Done", ""],
  ["Unread indicators both sides", "6", "Done", "Badges in admin menu, order list, order; customer order page, My orders, account icon"],
  ["Email notification for new messages (nice-to-have)", "6", "Done", "Both sides, max 1 per order per 15 min (your choice)"],
  ["Polling every few seconds", "6", "Done", "Every 5 s while the page is open"],
  ["API", null],
  ["REST API under /api/v1: products, cart, orders, chat, auth, settings", "1–6", "Done", ""],
  ["Chat API", "6", "Done", ""],
  ["OpenAPI documentation", "1–6", "Done", "/api/docs"],
  ["Design and performance", null],
  ["Mobile-first, feminine but modern, lots of white space", "3–7", "Done", ""],
  ["Photos: WebP, max width, thumbnails, strip EXIF/GPS, limit size and type", "2", "Done", ""],
  ["Fast loading", "3, 7", "Done", "Lighthouse mobile: 89–97; accessibility 100"],
  ["Quality", null],
  ["Validate all inputs; protect admin; prices computed on the server", "1–6", "Done", ""],
  ["Automated tests: pricing, discounts, delivery fee, totals, reservation", "2–7", "Done", "193 tests"],
  ["Mailpit in Docker", "1", "Done", ""],
  ["Seed script with sample categories and products", "2", "Done", ""],
  ["Privacy, terms, returns, contact pages in both languages", "7", "Done", "Policy texts are drafts: please review"],
  ["README: run locally, back up database and photos", "1", "Done", ""],
];

const questions = [
  ["Policy texts", "The privacy, terms and returns texts are drafts in both languages. Please review them, ideally against the Mauritius Data Protection Act 2017. Check in particular the returns exception for a wrong item delivered, and the cancellation reasons."],
  ["Business details", "Should the policy pages show a legal business name or registration number (BRN)? None is shown today."],
  ["Windows / WSL2", "Everything was built and tested on Linux. Please run it once on Windows with WSL2 (keep the project inside the WSL filesystem)."],
  ["Hosting and real emails", "Still open: which server will host the site and which email provider sends real emails. The README “Going live” section explains the setup."],
];

const decisions = [
  ["Reserved items in the shop", "Shown with a “Reserved” badge, can't be ordered", "You"],
  ["Releasing one item from an order", "Removed from the order, total recalculated, delivery fee unchanged", "You"],
  ["Offline sales (Instagram, in person)", "“Mark as sold” form, recorded in sales history", "You"],
  ["Sizes", "Up to 2 neighbouring sizes (e.g. S/M, 36/38)", "You"],
  ["Money", "Whole rupees; percentage discounts rounded to the nearest rupee", "You"],
  ["Checkout email", "Required (carries the private order link)", "You"],
  ["Admin language", "English only", "You"],
  ["GitHub repository", "Public: github.com/VivekHur/nouvo-look; this document is committed too", "You"],
  ["Chat emails", "Both sides; at most one email per order every 15 minutes; none while the other person is on the chat", "You"],
  ["Order status emails", "Paid, Out for delivery, Completed and Cancelled; each sent once", "You"],
  ["New order alert", "Email to you for every website order", "You"],
  ["Forgot password", "Email link, 1 hour, single use; customers only", "You"],
  ["Contact page", "Email, phone/WhatsApp, Instagram/Facebook, edited in Settings", "You"],
  ["Co-author lines", "No Claude co-author in commits from Phase 6 on; older commits left as they are", "You"],
  ["Order links", "Calculated from the order and the secret key (so emails can include them); changing JWT_SECRET breaks old links", "Me (please confirm)"],
  ["Releasing the last item of an order", "Refused: cancel the order instead", "Me (please confirm)"],
  ["Offline sale price", "Can't be higher than the listed price", "Me (please confirm)"],
  ["Cancelling an order with an item already marked sold", "Refused: complete the order instead", "Me (please confirm)"],
  ["Order status changes", "Placed/Paid/Out for delivery can be changed back; Completed and Cancelled are final", "Me (please confirm)"],
  ["Size filter", "Size M plus EU 38 shows pieces that are M or 38", "Me (please confirm)"],
  ["Guest orders and later accounts", "Not linked automatically (would let anyone claim orders by email)", "Me (please confirm)"],
  ["Size notes", "One free-text field (not translated)", "Me (please confirm)"],
];

// ------------------------------------------------------------------ Build

const children = [];
children.push(
  new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: 600, after: 120 }, children: [new TextRun({ text: "Nouvo Look", font: "Georgia", size: 64, color: INK })] }),
  new Paragraph({ spacing: { after: 360 }, children: [new TextRun({ text: "Build progress and test checklist", font: FONT, size: 32, color: ROSE })] }),
  runs([{ text: "Date: ", bold: true }, "30 November 2026"]),
  runs([{ text: "Status: ", bold: true }, "All 7 phases done, plus a polish round (cart drawer, quick add, real sample photos, mascot). Ready for your testing and for going live."]),
  new Paragraph({
    spacing: { after: 100 },
    children: [
      new TextRun({ text: "Code: ", bold: true, font: FONT, size: 21 }),
      new ExternalHyperlink({ link: "https://github.com/VivekHur/nouvo-look", children: [new TextRun({ text: "github.com/VivekHur/nouvo-look", style: "Hyperlink", font: FONT, size: 21 })] }),
    ],
  }),
  space(),
  h2("How to use this document"),
  bullet("For each phase: what was built, then a table of things to test."),
  bullet("Tick **Good** or **Not good** for each test (click the box in Word), and write anything you notice in **Comments**."),
  bullet("Each table ends with an **Overall** row for the phase as a whole."),
  bullet("Section 8 checks your original brief line by line, so you can see that nothing is missing. Section 9 lists open questions, and Section 10 the decisions made along the way."),
  bullet("Start the site with “docker compose up” in the project folder. Website: http://localhost:3001 · Admin: http://localhost:3001/admin · Emails (Mailpit): http://localhost:8026"),
  space(),
  h2("Summary"),
  simpleTable(
    [3800, 2600, 3346],
    ["Phase", "Status", "Your sign-off"],
    [
      ...phases.map((ph) => [ph.title, ph.status, ""]),
      ...planned.map((ph) => [ph.title, ph.status, ""]),
    ],
  ),
  pageBreak(),
);

phases.forEach((ph, i) => {
  children.push(h1(`${i + 1}. ${ph.title}`), runs([{ text: ph.status, italics: true, color: ROSE }]), h2("What was built"));
  ph.built.forEach((b) => children.push(bullet(b)));
  children.push(h2("What to test"), testTable(ph.tests), pageBreak());
});

planned.forEach((ph, i) => {
  children.push(h1(`${phases.length + i + 1}. ${ph.title}`), runs([{ text: ph.status, italics: true, color: ROSE }]), h2("Planned scope"));
  ph.scope.forEach((b) => children.push(bullet(b)));
  children.push(p("The test checklist will be added to this document when the phase is built.", { run: { italics: true, color: "7A6D71" } }), space(), commentBox("Your comments or changes to this plan"));
  children.push(i === planned.length - 1 ? pageBreak() : space());
});

// Requirements check
children.push(
  h1("8. Check against your original brief"),
  p("Every point from your original prompt, with where it was built. Done = built and tested · Partly = part done, the rest in a later phase · Phase 6/7 = still to come."),
);
const REQ_COLS = [4300, 900, 1000, 3546];
const reqRows = [];
const reqFills = [];
for (const [r, phase, status, note] of req) {
  if (phase === null) {
    reqRows.push([`**${r}**`, "", "", ""]);
    reqFills.push([BLUSH, BLUSH, BLUSH, BLUSH]);
  } else {
    reqRows.push([r, phase, status, note]);
    const color = status.startsWith("Done") ? "EAF6EF" : status === "Partly" ? "FFF6E5" : "EEF1F6";
    reqFills.push([undefined, undefined, color, undefined]);
  }
}
children.push(simpleTable(REQ_COLS, ["Requirement (from your brief)", "Phase", "Status", "Notes"], reqRows, reqFills));
const done = req.filter((r) => r[1] !== null && r[2].startsWith("Done")).length;
const total = req.filter((r) => r[1] !== null).length;
children.push(
  space(),
  runs([{ text: "Result: ", bold: true }, done === total ? `All ${total} points from your brief are done.` : `${done} of ${total} points done.`]),
  pageBreak(),
);

children.push(h1("9. Open questions for you"), p("Points not covered by the brief, or that need your input. Write your answer in the right-hand column."));
children.push(simpleTable([2200, 4500, 3046], ["Topic", "Question", "Your answer"], questions.map(([a, b]) => [a, b, ""])));
children.push(space());

children.push(h1("10. Decisions made along the way"), p("Choices made so far. “Me” means I chose a sensible default; tick or comment if you want it changed."));
children.push(simpleTable([2700, 4146, 1300, 1600], ["Topic", "Decision", "Decided by", "OK / change?"], decisions.map(([a, b, c]) => [a, b, c, ""])));

const doc = new Document({
  creator: "Nouvo Look",
  title: "Nouvo Look: build progress and test checklist",
  styles: {
    default: { document: { run: { font: FONT, size: 21, color: INK } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Georgia", size: 36, color: INK }, paragraph: { spacing: { before: 120, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 24, bold: true, color: ROSE }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 260 } } } }] }],
  },
  sections: [
    {
      properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Nouvo Look · build progress and test checklist", font: FONT, size: 16, color: "7A6D71" })] })] }) },
      footers: {
        default: new Footer({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: "7A6D71" })] })],
        }),
      },
      children,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("written", OUT, buf.length, "bytes");
});
