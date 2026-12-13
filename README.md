# قطع غيار سيارات مصر

A responsive, five-step car-parts finder for the Egyptian market. It uses plain HTML, CSS, and JavaScript and can be served without a build step or npm.

## Languages

Use the **EN / العربية** selector in the header to switch languages. Arabic switches the interface to right-to-left layout and formats prices for Arabic (Egypt). The choice is saved in the browser. Brand and model names, part names, descriptions, and custom stock labels come from the CSV and are shown as supplied; add Arabic text in those columns if you want catalogue content in Arabic too.

Use the moon/sun button in the header to toggle dark mode. The app follows the device theme on first visit, then saves your choice in the browser. The chat assistant changes theme with the main app.

Manufacturer cards use local Simple Icons SVGs in `assets/` for the ten supported car brands, so the logos also work when opening the app directly. The included logo artwork is released under CC0; car names and marks remain the property of their respective owners. If a logo file is unavailable, the card shows a generic car symbol and keeps the manufacturer name visible.

Model cards show locally stored real car photos from Wikimedia Commons. The 21 generation entries in the active workbook are mapped to generation-specific photos where available; photos are representative examples, not guaranteed to match every market variant or trim. The two Lancer Boma entries share the available Boma-generation photo because an exact facelift match was not available.

### Replacing or adding model photos

- Photos are in `assets/models/`; the expected filename is `<brand-slug>-<model-slug>.jpg`, with names lowercased and punctuation replaced by hyphens. For example, Toyota Corolla is `toyota-corolla.jpg` and Toyota C-HR is `toyota-c-hr.jpg`.
- To replace a photo, overwrite the matching JPG and reload the app. The page adds a cache-busting URL when it loads the photo, so the replacement appears after refresh.
- To add a photo for a model in your CSV, use the same filename pattern. If no matching image exists, the fallback illustration is shown.
- `assets/models/ATTRIBUTION.csv` records the Commons source page, creator (or when Commons does not provide one), and license for each local vehicle photo. Preserve these credits when redistributing the photos; several are CC BY-SA. The Hyundai Matrix image is marked public domain by Commons, which does not provide a machine-readable author for that file.

The updated workbook's 24 guide photos were matched to the parts they depict. Eighteen images cover 19 existing catalogue part types; the combined front-brake photo is shared by the front-pad and front-disc entries. Technical descriptions from the workbook are applied to those matching entries. Six workbook parts have no matching catalogue product, so they were not added without verified fitment and pricing. Unmatched catalogue products intentionally have no photo. The workbook update did not change catalogue prices. Image paths use the optional `image_path` CSV column.

## Local shopping tools

Each product card has separate, labeled buttons to add that part to the wishlist or add a supplier offer to the cart. The header provides access to the browser-local wishlist and tools to search by part number or browse the product photos, save a request for an unavailable part, look up a demo order, and search Google Maps for garages by area. The photo gallery is for manual visual matching; it does not identify parts with AI. A request photo is previewed in the page, but the file is neither uploaded nor saved; only the request text and photo filename are stored in this browser.

These are prototypes, not connected services. Wishlist entries, part requests, and demo tracking records stay in the current browser and are not sent to the shop or a supplier. Checkout does not save delivery contact/address details, send an order, or take payment. Tracking displays only the local demo record and cannot track delivery. Garage search opens an external Google Maps query; its results are not verified by the website. A database and service integrations are required for real requests, orders, payments, tracking, and garage-distance calculations.

### Interactive car diagram

- The region picker uses the original, locally stored top-down illustration in `assets/car-regions.svg`; no image download or external asset is required.
- Clickable regions are shown only when the selected car and year have matching catalogue rows. The current CSV includes engine, front suspension, and rear suspension; other supported regions appear automatically when matching rows are added.
- To customize the illustration, replace `assets/car-regions.svg` while preserving its 960×620 viewBox. The clickable zones are sized in percentages in `style.css` under `.part-region--...`, so they stay aligned as the diagram scales. Adjust those percentages if you change the artwork or its orientation.
- Selecting a region opens the existing parts-results step, which filters catalogue rows by the chosen car, year, and region.

## Run the app

For a portable Windows copy, copy the complete `car-parts-app` folder to the computer and double-click `start.bat`. Python 3.7 or newer must be installed; the script starts a local server on an available port and opens the app in your browser. Keep the console window open while using the app, and close it to stop the server. No Python packages or internet connection are required.

The launcher is optional. To start the server manually:

1. Put your catalogue rows in `parts_database.csv` next to `index.html`.
2. Start a simple local web server from the `car-parts-app` folder, for example:

   ```sh
   python -m http.server 8000
   ```

3. Open `http://localhost:8000` in a browser.

The app also runs when `index.html` is opened directly. Modern browsers restrict `fetch()` for local `file://` pages, so in that case it automatically uses the built-in demo catalogue instead of reading the CSV. The notice above the wizard tells you which catalogue is active.

The app uses its built-in quoted-CSV parser and local system-font fallbacks, so the portable copy has no required CDN or font downloads.

## Telegram bot

`bot.py` provides a Telegram version of the parts-selection wizard in Egyptian Arabic and reads `parts_database.csv` from this folder. Model buttons show model names only, followed by a separate year-selection step. The parts list shows each part without supplier or price details; selecting a part opens its supplier options and prices. Each selection step has a button to return to the previous list. Summary and finalize-order buttons remain available while browsing; the summary lets users return to their current selection or continue checkout. Choosing an option sends the next menu as a new message at the bottom of the chat. Only buttons on the latest menu are accepted, and only for 10 minutes after that menu was sent; older or superseded menus offer a button to start a new session. Supplier types are marked with blue/orange indicators. Region names stay Arabic-only. It requires Python 3.10 or newer.

1. In Telegram, open **@BotFather**, send `/newbot`, choose a display name and a unique username ending in `bot`, then copy the token BotFather returns. Keep that token private.
2. Open PowerShell in this folder and install the dependencies:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   py -m pip install -r requirements.txt
   ```

3. Set the token for this PowerShell window and start the bot:

   ```powershell
   $env:TELEGRAM_BOT_TOKEN = "PASTE_YOUR_BOTFATHER_TOKEN_HERE"
   py bot.py
   ```

   On macOS/Linux, set it with `export TELEGRAM_BOT_TOKEN="..."` and run `python3 bot.py`.
4. Open your bot in Telegram and send `/start`. The shared CSV contains the 2026 Egyptian-market estimate list for the models in the workbook.

The bot uses long polling, so it needs no public server or domain, but the computer must remain powered on and connected to the internet. For 24/7 service, deploy it to an always-on VPS or managed Python host, copy `bot.py`, `requirements.txt`, and `parts_database.csv` there, install the requirements, and configure `TELEGRAM_BOT_TOKEN` as a private environment variable. Use a process manager such as `systemd` to restart the bot after reboots or failures. Never publish or commit the token; if it is exposed, revoke it with BotFather and create a replacement.

### Host from an Android phone

Copy the entire `car-parts-app` folder to the phone, including `assets/` and `parts_database.csv`. Serving it over HTTP is more reliable than opening `index.html` directly:

1. Install Termux, open it, then run `termux-setup-storage` and `pkg install python`.
2. If the folder is in Downloads, run:

   ```sh
   cd ~/storage/downloads/car-parts-app
   python -m http.server 8000 --bind 0.0.0.0
   ```

3. On the phone, visit `http://127.0.0.1:8000/`.
4. To open it from another device on the same Wi-Fi, visit `http://PHONE_IP:8000/`, replacing `PHONE_IP` with the phone's Wi-Fi IP address. Keep Termux running and make sure the Wi-Fi network allows devices to communicate with each other.

The page uses relative paths for its local CSS, JavaScript, images, manifest, and CSV. If the CSV cannot be fetched (including on restricted `file://` pages), it falls back to the built-in demo catalogue in `script.js`. The linked manifest enables standalone home-screen metadata; Android PWA installation may require serving the app over HTTPS. A plain HTTP LAN address will still let other devices browse the app, but may only be offered as a shortcut.

## Files to copy

Copy the complete folder without renaming or omitting files:

```text
car-parts-app/
├── index.html
├── style.css
├── script.js
├── chatbot.css
├── chatbot.js
├── checkout.css
├── checkout.js
├── store-tools.css
├── store-tools.js
├── start.bat
├── manifest.json
├── bot.py
├── requirements.txt
├── parts_database.csv
├── README.md
└── assets/
    ├── car-regions.svg
    ├── parts/
    │   └── part-01.png ... part-12.png, part-14.png, part-15.png, part-18.png, part-19.png, part-20.png, part-23.png, part-27.png
    ├── chevrolet.svg
    ├── fiat.svg
    ├── hyundai.svg
    ├── kia.svg
    ├── mitsubishi.svg
    ├── nissan.svg
    ├── partpilot-mark.svg
    ├── peugeot.svg
    ├── renault.svg
    ├── skoda.svg
    ├── toyota.svg
    └── models/
        ├── ATTRIBUTION.csv
        ├── chevrolet-aveo.jpg
        ├── chevrolet-cruze.jpg
        ├── chevrolet-optra.jpg
        ├── fiat-500.jpg
        ├── fiat-punto.jpg
        ├── fiat-tipo.jpg
        ├── hyundai-accent.jpg
        ├── hyundai-accent-lc.jpg
        ├── hyundai-accent-rb.jpg
        ├── hyundai-elantra.jpg
        ├── hyundai-elantra-ad.jpg
        ├── hyundai-elantra-hd.jpg
        ├── hyundai-elantra-md.jpg
        ├── hyundai-elantra-xd.jpg
        ├── hyundai-getz.jpg
        ├── hyundai-matrix.jpg
        ├── hyundai-tucson.jpg
        ├── hyundai-verna.jpg
        ├── kia-cerato.jpg
        ├── kia-cerato-k3.jpg
        ├── kia-cerato-ld.jpg
        ├── kia-cerato-td.jpg
        ├── kia-rio.jpg
        ├── kia-sportage.jpg
        ├── mitsubishi-asx.jpg
        ├── mitsubishi-attrage.jpg
        ├── mitsubishi-lancer.jpg
        ├── mitsubishi-lancer-boma.jpg
        ├── mitsubishi-lancer-crystal.jpg
        ├── mitsubishi-lancer-makwa.jpg
        ├── mitsubishi-lancer-shark-facelift.jpg
        ├── mitsubishi-lancer-shark.jpg
        ├── nissan-qashqai.jpg
        ├── nissan-sentra.jpg
        ├── nissan-sunny.jpg
        ├── nissan-sunny-n16.jpg
        ├── nissan-sunny-n16-facelift.jpg
        ├── nissan-sunny-n17.jpg
        ├── peugeot-3008.jpg
        ├── peugeot-301.jpg
        ├── peugeot-508.jpg
        ├── renault-duster.jpg
        ├── renault-logan.jpg
        ├── renault-megane.jpg
        ├── skoda-fabia.jpg
        ├── skoda-kodiaq.jpg
        ├── skoda-octavia.jpg
        ├── toyota-c-hr.jpg
        ├── toyota-corolla.jpg
        └── toyota-yaris.jpg
```

Keep all the files in `assets/models/`; the app expects the local vehicle photos there.

## Chat assistant

Available parts can be added to the shared cart from either the results page or the optional chat assistant. The header cart opens the same checkout form without opening chat; checkout from chat opens that form too. Users can preview contact and delivery details, choose a simulated Paymob or cash-on-delivery option, select immediate or scheduled delivery, and review a 50 EGP delivery fee. This is a front-end demo only: it does not submit or save orders, send addresses to a server, charge payments, or collect card details. Do not enter real personal or payment information. A live store requires a secure backend and a payment-provider integration; GitHub Pages alone cannot accept or verify payments. Prices are estimates rather than live supplier quotes, and the catalogue marks stock as `Check availability`.

The car selection, chat history, and cart are preserved in the current browser tab when the page is refreshed. Use **Start over** or **Start another order** in chat to clear the session and begin again. Checkout contact and address fields are not saved.

## CSV format

Use a UTF-8 CSV with the required columns below. The source-workbook fields `price_tier`, `unit`, `source_part_number`, and `image_path` are optional for other catalogues. `image_path` is relative to the app folder; leave it blank when there is no suitable photo:

```csv
brand,model,year_from,year_to,region,part_name,part_number,price_egp,stock_status,description,price_tier,unit,source_part_number,image_path
```

Example:

```csv
Toyota,Corolla,2019,2022,engine,Oil filter,TOY-OF-1901,650,In stock,Engine oil filter for compatible Corolla trims
Toyota,Corolla,2019,2022,front,Headlamp assembly,TOY-HL-1901,5400,Limited stock,Left-side headlamp assembly
```

### Adding cars and parts

- Add one row per part and fitment range. Repeat the brand, model, and year range for other parts.
- `year_from` and `year_to` are inclusive integer model years. A selected year matches when it falls within that range.
- Model choices appear only as buttons, without a text summary; the next step lists the inclusive years available from the catalogue so the user can select the exact year.
- `region` must be one of: `engine`, `front`, `front_suspension`, `rear`, `rear_suspension`, `left_side`, `right_side`, `wheels`, `interior`, or `electrical`.
- Keep `price_egp` numeric (for example `1250`); do not include thousands separators or currency text.
- `stock_status` and `description` are displayed to the customer. CSV fields containing commas, quotes, or line breaks should be enclosed in double quotes; double quotes inside a field should be escaped by doubling them.
- Add any brand or model by adding valid rows; the selection cards and their year spans are built from the catalogue automatically.

Rows with missing required values, an invalid year range, a non-numeric price, or an unsupported region are skipped. The on-page catalogue notice reports skipped rows.

## Included demo data

If the CSV is empty, cannot be loaded, or contains no valid rows, the app uses generated sample entries for Toyota, Kia, Hyundai, Nissan, Mitsubishi, Chevrolet, Renault, Fiat, Skoda, and Peugeot. The demo data is only illustrative; replace it with verified fitment and pricing before publishing.

## Project files

- `index.html` — app shell, progress indicator, and interactive car diagram
- `style.css` — responsive visual styling
- `script.js` — CSV loading, sample fallback, wizard, part filtering, and read-only catalogue API
- `chatbot.css` — floating chat layout and WhatsApp-inspired styling
- `chatbot.js` — chat flow, suggestions, and shared in-memory cart
- `checkout.css` and `checkout.js` — bilingual, demo-only checkout shared by the page and chat
- `manifest.json` — standalone home-screen app metadata
- `parts_database.csv` — active Egyptian-market price catalogue sourced from the supplied workbook
- `assets/partpilot-mark.svg` — generic app mark
