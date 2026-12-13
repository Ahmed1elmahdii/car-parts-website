/* PartPilot wizard: data loading, filtering, navigation, and rendering. */
(() => {
  "use strict";

  // Supported catalogue regions and friendly labels used throughout the wizard.
  const REGIONS = [
    { key: "engine", label: "Engine" },
    { key: "front", label: "Front" },
    { key: "front_suspension", label: "Front suspension" },
    { key: "rear", label: "Rear" },
    { key: "rear_suspension", label: "Rear suspension" },
    { key: "left_side", label: "Left side" },
    { key: "right_side", label: "Right side" },
    { key: "wheels", label: "Wheels" },
    { key: "interior", label: "Interior" },
    { key: "electrical", label: "Electrical" }
  ];

  const STEP_KEYS = ["step_brand", "step_model", "step_year", "step_region", "step_parts"];
  const REGION_PARTS = {
    engine: ["Oil filter", "Air filter"],
    front: ["Front brake pad set", "Headlamp assembly"],
    front_suspension: ["Front shock absorber", "Front strut mount"],
    rear: ["Rear bumper reflector", "Tail lamp assembly"],
    rear_suspension: ["Rear shock absorber", "Rear coil spring"],
    left_side: ["Left door mirror", "Left front door handle"],
    right_side: ["Right door mirror", "Right front door handle"],
    wheels: ["Front brake disc", "Wheel bearing"],
    interior: ["Cabin air filter", "Dashboard vent"],
    electrical: ["Alternator", "Battery"]
  };
  const CATALOGUE_BRANDS = [
    { name: "Toyota", models: ["Corolla", "Yaris", "C-HR"] },
    { name: "Kia", models: ["Cerato", "Sportage", "Rio"] },
    { name: "Hyundai", models: ["Elantra", "Tucson", "Accent"] },
    { name: "Nissan", models: ["Sunny", "Qashqai", "Sentra"] },
    { name: "Mitsubishi", models: ["Lancer", "Attrage", "ASX"] },
    { name: "Chevrolet", models: ["Optra", "Aveo", "Cruze"] },
    { name: "Renault", models: ["Logan", "Megane", "Duster"] },
    { name: "Fiat", models: ["Tipo", "Punto", "500"] },
    { name: "Skoda", models: ["Octavia", "Fabia", "Kodiaq"] },
    { name: "Peugeot", models: ["301", "3008", "508"] }
  ];
  const MODEL_BODY_STYLES = {
    toyota: { corolla: "sedan", yaris: "hatchback", chr: "crossover" },
    kia: { cerato: "sedan", sportage: "suv", rio: "hatchback" },
    hyundai: { elantra: "sedan", tucson: "suv", accent: "sedan" },
    nissan: { sunny: "sedan", qashqai: "suv", sentra: "sedan" },
    mitsubishi: { lancer: "sedan", attrage: "sedan", asx: "suv" },
    chevrolet: { optra: "sedan", aveo: "hatchback", cruze: "sedan" },
    renault: { logan: "sedan", megane: "hatchback", duster: "suv" },
    fiat: { tipo: "sedan", punto: "hatchback", "500": "compact" },
    skoda: { octavia: "sedan", fabia: "hatchback", kodiaq: "suv" },
    peugeot: { "301": "sedan", "3008": "suv", "508": "sedan" }
  };
  const ARABIC_MODEL_BODY_STYLES = {
    hyundai: [
      { pattern: /جيتس/, style: "hatchback" },
      { pattern: /ماتريكس/, style: "crossover" }
    ]
  };
  const MODEL_PAINT_PALETTE = ["#c83c45", "#3d7195", "#687987", "#d4a13b", "#405564", "#668776", "#8d5a78"];
  const KNOWN_MODEL_PAINTS = {
    toyota: { corolla: "#405564", yaris: "#668776", chr: "#d4a13b" },
    kia: { cerato: "#3d7195", sportage: "#c83c45", rio: "#d4a13b" },
    hyundai: { elantra: "#245b91", tucson: "#668776", accent: "#c83c45" },
    nissan: { sunny: "#c83c45", qashqai: "#3d7195", sentra: "#d4a13b" },
    mitsubishi: { lancer: "#c83c45", attrage: "#687987", asx: "#668776" },
    chevrolet: { optra: "#3d7195", aveo: "#c83c45", cruze: "#d4a13b" },
    renault: { logan: "#d4a13b", megane: "#3d7195", duster: "#668776" },
    fiat: { tipo: "#3d7195", punto: "#c83c45", "500": "#d4a13b" },
    skoda: { octavia: "#3d7195", fabia: "#c83c45", kodiaq: "#668776" },
    peugeot: { "301": "#d4a13b", "3008": "#3d7195", "508": "#c83c45" }
  };
  const BODY_SILHOUETTES = {
    sedan: {
      body: "M25 87 31 70Q35 65 58 63L82 49Q91 39 110 39H164Q178 40 190 53L205 66 228 71Q240 75 245 89V100H25Z",
      glass: "M87 61 101 45Q105 42 113 42H136V61ZM143 42H162Q173 42 183 54L189 61H143Z"
    },
    hatchback: {
      body: "M25 87 31 70Q36 65 57 63L78 61 91 43Q97 37 110 37H151Q168 37 180 53L193 66 228 71Q240 75 245 89V100H25Z",
      glass: "M85 59 99 44Q103 41 111 41H133V59ZM140 41H151Q163 41 173 54L177 59H140Z"
    },
    crossover: {
      body: "M25 87 31 69Q36 64 57 62L75 43Q82 35 96 35H164Q180 35 191 52L205 65 228 70Q240 74 245 89V100H25Z",
      glass: "M81 59 94 42Q98 39 106 39H133V59ZM140 39H162Q174 39 184 54L187 59H140Z"
    },
    suv: {
      body: "M25 86 31 68Q36 62 57 61L72 37Q77 30 91 30H167Q181 30 192 48L203 64 229 69Q241 74 245 89V100H25Z",
      glass: "M78 57 88 38Q90 35 98 35H132V57ZM139 35H165Q176 35 185 50L189 57H139Z"
    },
    compact: {
      body: "M39 88 45 71Q49 66 69 64L84 48Q91 40 105 40H150Q166 40 177 56L190 67 215 72Q229 76 233 89V100H39Z",
      glass: "M90 61 102 46Q106 43 113 43H132V61ZM139 43H149Q161 43 170 56L174 61H139Z"
    }
  };
  const BRAND_LOGOS = {
    toyota: "toyota",
    kia: "kia",
    hyundai: "hyundai",
    nissan: "nissan",
    mitsubishi: "mitsubishi",
    chevrolet: "chevrolet",
    renault: "renault",
    fiat: "fiat",
    skoda: "skoda",
    peugeot: "peugeot"
  };
  const MODEL_PHOTO_ALIASES = {
    hyundai: [
      { pattern: /^اكسنت \(LC/, file: "hyundai-accent-lc.jpg" },
      { pattern: /^اكسنت RB/, file: "hyundai-accent-rb.jpg" },
      { pattern: /^فيرنا/, file: "hyundai-verna.jpg" },
      { pattern: /^جيتس/, file: "hyundai-getz.jpg" },
      { pattern: /^ماتريكس/, file: "hyundai-matrix.jpg" },
      { pattern: /^النترا \(XD/, file: "hyundai-elantra-xd.jpg" },
      { pattern: /^النترا HD/, file: "hyundai-elantra-hd.jpg" },
      { pattern: /^النترا MD/, file: "hyundai-elantra-md.jpg" },
      { pattern: /^النترا AD/, file: "hyundai-elantra-ad.jpg" }
    ],
    kia: [
      { pattern: /^سيراتو جولد/, file: "kia-cerato-ld.jpg" },
      { pattern: /^سيراتو كي تو/, file: "kia-cerato-td.jpg" },
      { pattern: /^سيراتو كي ثري/, file: "kia-cerato-k3.jpg" }
    ],
    mitsubishi: [
      { pattern: /^لانسر كريستالة/, file: "mitsubishi-lancer-crystal.jpg" },
      { pattern: /^لانسر مكواة/, file: "mitsubishi-lancer-makwa.jpg" },
      { pattern: /^لانسر بومة 2/, file: "mitsubishi-lancer-boma.jpg" },
      { pattern: /^لانسر بومة/, file: "mitsubishi-lancer-boma.jpg" },
      { pattern: /^لانسر قرش 2/, file: "mitsubishi-lancer-shark-facelift.jpg" },
      { pattern: /^لانسر قرش/, file: "mitsubishi-lancer-shark.jpg" }
    ],
    nissan: [
      { pattern: /^صني N16 2/, file: "nissan-sunny-n16-facelift.jpg" },
      { pattern: /^صني N16/, file: "nissan-sunny-n16.jpg" },
      { pattern: /^صني N17/, file: "nissan-sunny-n17.jpg" }
    ]
  };
  const STOCK_OPTIONS = ["In stock", "Limited stock", "Out of stock"];
  const TRANSLATIONS = {
    en: {
      language_label: "Language", home_label: "قطع غيار سيارات مصر", document_title: "قطع غيار سيارات مصر",
      theme_dark: "Dark mode", theme_light: "Light mode",
      theme_switch_dark: "Switch to dark mode", theme_switch_light: "Switch to light mode",
      document_description: "Find compatible spare parts for your car in Egypt.",
      market_label: "Egypt parts finder", start_over: "Start over",
      cart_label: "Cart", cart_count: "Cart ({count})",
      wishlist_label: "Wishlist", tools_label: "Tools",
      search_parts: "Search by part number / photo",
      request_part: "Request an unavailable part",
      track_order: "Track a demo order",
      nearby_garage: "Find a nearby garage",
      add_to_cart: "Add to cart", added_to_cart: "Added to cart",
      review_cart_checkout: "Review cart & checkout",
      eyebrow: "YOUR CAR. THE RIGHT PART.", hero_title: "Find the part that fits.",
      hero_description: "Choose your vehicle and the area you need. We’ll find the matching parts and prices.",
      loading_catalogue: "Loading your parts catalogue…", preparing: "Preparing the parts finder…",
      wizard_label: "Car parts finder", progress_label: "Wizard progress", breadcrumbs_label: "Your vehicle selection",
      footer_market: "Built for drivers in Egypt", footer_prices: "Prices shown in EGP · Confirm fitment with your parts supplier",
      footer_developers: "Developed by",
      step_brand: "Select a brand", step_model: "Choose a model", step_year: "Select a year", step_region: "Choose a region", step_parts: "Matching parts",
      start_brand: "Start by selecting your car brand", choose_brand: "Which brand is your car?",
      brand_help: "Choose the manufacturer to see compatible models in our catalogue.",
      model_heading: "Choose your {brand} model", model_help: "Select the model shown on your vehicle registration or licence.",
      model_years: "View model years", model_year_range: "Model years {from} to {to}", back_brands: "← Back to brands", year_heading: "What year is your {model}?",
      year_help: "Choose the model year to narrow down parts that fit.", year_label: "Model year", select_year: "Select a year",
      continue: "Continue", back_models: "← Back to models", region_heading: "Where do you need a part?",
      region_help: "Select an area on the car. Hover or focus to see its name.", pick_area: "Pick a car area",
      area_help: "Choose an orange-highlighted section to see available parts.", clickable_area: "Clickable area",
      back_year: "← Back to year", diagram_label: "Interactive top-down car illustration with selectable part regions.",
      engine: "Engine", front: "Front", front_suspension: "Front suspension",
      rear: "Rear", rear_suspension: "Rear suspension",
      left_side: "Left side", right_side: "Right side", wheels: "Wheels", interior: "Interior", electrical: "Electrical",
      parts_heading: "Parts for your car", parts_found_one: "part found", parts_found_many: "parts found",
      no_parts: "No parts found", no_parts_help: "There are no catalogue entries for this car, year, and area yet. Try another area or update your CSV catalogue.",
      another_area: "Choose another area", back_diagram: "← Back to car diagram", part_number: "Part no. {number}",
      source_code: "Source code", unit_label: "Unit",
      supplier_china: "Chinese supplier", supplier_asia: "Japanese/Korean supplier", supplier_other: "Other supplier",
      model_one: "model", model_many: "models", confirm_trim: "Please confirm your vehicle trim before ordering.",
      compatible_part: "Compatible replacement part for {brand} {model}. Please confirm your vehicle trim before ordering.",
      stock_in: "In stock", stock_limited: "Limited stock", stock_out: "Out of stock", stock_check: "Check availability",
      loaded_parts: "Loaded {count} parts from parts_database.csv.",
      loaded_skipped: "Loaded {count} parts; skipped {skipped} invalid CSV row(s).",
      demo_loaded: "Demo catalogue loaded ({count} sample parts). {error} Use a local web server to load your CSV; see README.",
      http_error: "Could not load parts_database.csv (HTTP {status}).",
      csv_errors: "CSV parsing found {count} issue(s).", csv_empty: "parts_database.csv has no valid parts yet.",
      missing_file: "Use a local web server to load your CSV; see README.",
      selected_parts: "{selection}"
    },
    ar: {
      language_label: "اللغة", home_label: "قطع غيار سيارات مصر",
      document_title: "قطع غيار سيارات مصر",
      theme_dark: "الوضع الداكن", theme_light: "الوضع الفاتح",
      theme_switch_dark: "التبديل إلى الوضع الداكن", theme_switch_light: "التبديل إلى الوضع الفاتح",
      document_description: "ابحث عن قطع الغيار المناسبة لسيارتك في مصر.",
      market_label: "دليل قطع غيار السيارات في مصر", start_over: "ابدأ من جديد",
      cart_label: "السلة", cart_count: "السلة ({count})",
      wishlist_label: "قائمة الأمنيات", tools_label: "أدوات",
      search_parts: "ابحث برقم القطعة أو صورتها",
      request_part: "اطلب قطعة غير متوفرة",
      track_order: "تتبّع طلبًا تجريبيًا",
      nearby_garage: "ابحث عن أقرب مركز صيانة",
      add_to_cart: "أضف إلى السلة", added_to_cart: "تمت الإضافة إلى السلة",
      review_cart_checkout: "مراجعة السلة وإتمام الطلب",
      eyebrow: "سيارتك. القطعة المناسبة.", hero_title: "اعثر على القطعة المناسبة لسيارتك.",
      hero_description: "اختر سيارتك والمنطقة المطلوبة، وسنعرض لك القطع المطابقة وأسعارها.",
      loading_catalogue: "جارٍ تحميل كتالوج قطع الغيار…", preparing: "جارٍ تجهيز أداة البحث عن القطع…",
      wizard_label: "البحث عن قطع غيار السيارات", progress_label: "مراحل البحث", breadcrumbs_label: "اختيارات سيارتك",
      footer_market: "مصمم للسائقين في مصر", footer_prices: "الأسعار بالجنيه المصري · يُرجى التأكد من توافق القطعة مع المورد",
      footer_developers: "تم التطوير بواسطة",
      step_brand: "اختر الماركة", step_model: "اختر الموديل", step_year: "اختر سنة الصنع", step_region: "اختر المنطقة", step_parts: "القطع المطابقة",
      start_brand: "ابدأ باختيار ماركة سيارتك", choose_brand: "ما ماركة سيارتك؟",
      brand_help: "اختر الشركة المصنّعة لعرض الموديلات المتاحة في الكتالوج.",
      model_heading: "اختر موديل {brand}", model_help: "اختر الموديل المسجل في رخصة سيارتك.",
      model_years: "عرض سنوات الصنع", model_year_range: "سنوات الموديل من {from} إلى {to}", back_brands: "العودة إلى الماركات ←", year_heading: "ما سنة صنع {model}؟",
      year_help: "اختر سنة الموديل لعرض القطع المناسبة.", year_label: "سنة الموديل", select_year: "اختر السنة",
      continue: "متابعة", back_models: "العودة إلى الموديلات ←", region_heading: "ما المنطقة التي تحتاج إلى قطعة لها؟",
      region_help: "اختر منطقة في السيارة. مرّر المؤشر أو ركّز عليها لمعرفة اسمها.", pick_area: "اختر منطقة السيارة",
      area_help: "اختر جزءًا مميزًا باللون البرتقالي لعرض القطع المتاحة.", clickable_area: "منطقة قابلة للاختيار",
      back_year: "العودة إلى سنة الصنع ←", diagram_label: "رسم علوي تفاعلي للسيارة مع مناطق قطع قابلة للاختيار.",
      engine: "المحرك", front: "المقدمة", front_suspension: "تعليق أمامي",
      rear: "المؤخرة", rear_suspension: "تعليق خلفي",
      left_side: "الجانب الأيسر", right_side: "الجانب الأيمن", wheels: "العجلات", interior: "المقصورة", electrical: "الكهرباء",
      parts_heading: "القطع المناسبة لسيارتك", parts_found_one: "قطعة متاحة", parts_found_many: "قطع متاحة",
      no_parts: "لم يتم العثور على قطع", no_parts_help: "لا توجد قطع مسجلة لهذه السيارة والسنة والمنطقة حتى الآن. جرّب منطقة أخرى أو حدّث ملف CSV.",
      another_area: "اختر منطقة أخرى", back_diagram: "العودة إلى مخطط السيارة ←", part_number: "رقم القطعة: {number}",
      source_code: "كود المصدر", unit_label: "وحدة البيع",
      supplier_china: "المورد الصيني", supplier_asia: "المورد الياباني/الكوري", supplier_other: "مورد آخر",
      model_one: "موديل", model_many: "موديلات", confirm_trim: "يُرجى التأكد من فئة سيارتك قبل الطلب.",
      compatible_part: "قطعة بديلة متوافقة مع {brand} {model}. يُرجى التأكد من فئة السيارة قبل الطلب.",
      stock_in: "متوفر", stock_limited: "كمية محدودة", stock_out: "غير متوفر", stock_check: "تحقق من التوفر",
      loaded_parts: "تم تحميل {count} قطعة من ملف parts_database.csv.",
      loaded_skipped: "تم تحميل {count} قطعة، وتجاهل {skipped} صف غير صالح في ملف CSV.",
      demo_loaded: "تم تحميل كتالوج تجريبي ({count} قطعة). {error} استخدم خادمًا محليًا لتحميل ملف CSV؛ راجع README.",
      http_error: "تعذر تحميل parts_database.csv (رمز HTTP {status}).",
      csv_errors: "عُثر على {count} مشكلة أثناء قراءة ملف CSV.", csv_empty: "لا يحتوي parts_database.csv على قطع صالحة بعد.",
      missing_file: "استخدم خادمًا محليًا لتحميل ملف CSV؛ راجع README.",
      selected_parts: "{selection}"
    }
  };
  const REGION_LABELS = Object.fromEntries(REGIONS.map((region) => [region.key, region.label]));
  const SESSION_STORAGE_KEY = "partpilot-browser-session-v1";

  function readSessionData() {
    const stored = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!stored) return {};
    try {
      const parsed = JSON.parse(stored);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      console.warn("Could not restore the saved browser session.", error);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return {};
    }
  }

  let sessionData = readSessionData();

  function getSessionSection(section) {
    const value = sessionData[section];
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  }

  function saveSessionSection(section, value) {
    sessionData = { ...sessionData, [section]: value };
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
  }

  function clearSessionData() {
    sessionData = {};
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }

  function getInitialTheme() {
    const savedTheme = localStorage.getItem("partpilot-theme");
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  const state = {
    rows: [],
    step: 1,
    brand: "",
    model: "",
    year: "",
    region: "",
    dataMode: "loading",
    language: localStorage.getItem("partpilot-language") === "ar" ? "ar" : "en",
    theme: getInitialTheme()
  };
  let currencyFormatter = createCurrencyFormatter(state.language);

  function t(key, values) {
    let text = TRANSLATIONS[state.language][key] || TRANSLATIONS.en[key] || key;
    Object.entries(values || {}).forEach(([name, value]) => {
      text = text.replaceAll(`{${name}}`, String(value));
    });
    return text;
  }

  function createCurrencyFormatter(language) {
    return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0
    });
  }

  const content = document.getElementById("wizard-content");
  const notice = document.getElementById("data-notice");
  const noticeMessage = document.getElementById("data-message");
  const breadcrumbs = document.getElementById("breadcrumbs");
  const progressBar = document.querySelector(".progress-track");
  const progressFill = document.getElementById("progress-fill");
  const stepNumber = document.getElementById("step-number");
  const stepCaption = document.getElementById("step-caption");
  const themeToggle = document.getElementById("theme-toggle");
  const themeToggleLabel = themeToggle.querySelector(".theme-toggle-label");
  const pageCart = document.getElementById("page-cart");
  const pageCartCount = document.getElementById("page-cart-count");
  let currentCartCount = 0;

  function updatePageCartCount(count) {
    currentCartCount = Math.max(0, Number(count) || 0);
    const formattedCount = formatCount(currentCartCount);
    pageCartCount.textContent = formattedCount;
    pageCart.setAttribute("aria-label", t("cart_count", { count: formattedCount }));
    const checkoutEntry = document.getElementById("parts-checkout-entry");
    if (checkoutEntry) checkoutEntry.hidden = currentCartCount === 0;
  }

  function restoreWizardSession() {
    const saved = getSessionSection("wizard");
    if (!saved) return;
    const savedStep = Number(saved.step);
    const requestedStep = Number.isInteger(savedStep) && savedStep >= 1 && savedStep <= 5
      ? savedStep
      : null;
    const brand = state.rows.find((row) => row.brand === saved.brand);
    if (!brand) return;
    state.brand = brand.brand;
    let maxStep = 2;

    const model = state.rows.find((row) => row.brand === state.brand && row.model === saved.model);
    if (!model) {
      state.step = requestedStep ? Math.min(requestedStep, maxStep) : maxStep;
      return;
    }
    state.model = model.model;
    maxStep = 3;

    const year = Number(saved.year);
    const yearIsValid = Number.isInteger(year) && state.rows.some((row) =>
      row.brand === state.brand && row.model === state.model &&
      year >= row.year_from && year <= row.year_to);
    if (!yearIsValid) {
      state.step = requestedStep ? Math.min(requestedStep, maxStep) : maxStep;
      return;
    }
    state.year = String(year);
    maxStep = 4;

    const regionIsValid = Object.prototype.hasOwnProperty.call(REGION_LABELS, saved.region) &&
      state.rows.some((row) =>
        row.brand === state.brand && row.model === state.model &&
        year >= row.year_from && year <= row.year_to && row.region === saved.region);
    if (regionIsValid) {
      state.region = saved.region;
      maxStep = 5;
    }
    state.step = requestedStep ? Math.min(requestedStep, maxStep) : maxStep;
  }

  function updateThemeToggle() {
    const actionKey = state.theme === "dark" ? "theme_switch_light" : "theme_switch_dark";
    themeToggle.setAttribute("aria-label", t(actionKey));
    themeToggle.setAttribute("aria-pressed", String(state.theme === "dark"));
    themeToggle.title = t(actionKey);
    themeToggleLabel.textContent = t(state.theme === "dark" ? "theme_light" : "theme_dark");
  }

  function applyTheme(theme, persist) {
    state.theme = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = state.theme;
    document.querySelector('meta[name="theme-color"]').setAttribute("content", state.theme === "dark" ? "#0b1420" : "#101b2b");
    if (persist) localStorage.setItem("partpilot-theme", state.theme);
    updateThemeToggle();
  }

  // Apply static page labels and document direction whenever the language changes.
  function applyLanguage() {
    document.documentElement.lang = state.language;
    document.documentElement.dir = state.language === "ar" ? "rtl" : "ltr";
    document.title = t("document_title");
    document.querySelector('meta[name="description"]').setAttribute("content", t("document_description"));
    currencyFormatter = createCurrencyFormatter(state.language);
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((element) => {
      element.setAttribute("aria-label", t(element.dataset.i18nAria));
    });
    document.getElementById("language-en").classList.toggle("is-active", state.language === "en");
    document.getElementById("language-ar").classList.toggle("is-active", state.language === "ar");
    document.getElementById("language-en").setAttribute("aria-pressed", String(state.language === "en"));
    document.getElementById("language-ar").setAttribute("aria-pressed", String(state.language === "ar"));
    updatePageCartCount(currentCartCount);
    updateThemeToggle();
    if (state.notice) setNotice(state.notice.level, state.notice.key, state.notice.values);
  }

  function setLanguage(language) {
    if (language !== "en" && language !== "ar") return;
    state.language = language;
    localStorage.setItem("partpilot-language", language);
    applyLanguage();
    render();
    window.dispatchEvent(new Event("partpilot:language-changed"));
  }

  // A small built-in catalogue keeps the app useful when opened as a local file.
  function makeSampleRows() {
    const rows = [];
    CATALOGUE_BRANDS.forEach((brand, brandIndex) => {
      brand.models.forEach((model, modelIndex) => {
        const yearFrom = 2016 + (modelIndex % 3);
        const yearTo = yearFrom + 7;
        REGIONS.forEach((region, regionIndex) => {
          REGION_PARTS[region.key].forEach((partName, partIndex) => {
            const partNumber = `${brand.name.slice(0, 2).toUpperCase()}-${String(brandIndex + 1).padStart(2, "0")}${String(modelIndex + 1).padStart(2, "0")}-${String(regionIndex + 1).padStart(2, "0")}${partIndex + 1}`;
            rows.push({
              brand: brand.name,
              model,
              year_from: yearFrom,
              year_to: yearTo,
              region: region.key,
              part_name: partName,
              part_number: partNumber,
              price_egp: 450 + (brandIndex * 115) + (regionIndex * 95) + (partIndex * 275),
              stock_status: STOCK_OPTIONS[(brandIndex + regionIndex + partIndex) % STOCK_OPTIONS.length],
              description: t("compatible_part", { brand: brand.name, model })
            });
          });
        });
      });
    });
    return rows;
  }

  // Normalize CSV fields and reject incomplete or invalid records before filtering.
  function normalizeRows(records) {
    const required = ["brand", "model", "year_from", "year_to", "region", "part_name", "part_number", "price_egp", "stock_status", "description"];
    let skipped = 0;
    const rows = [];

    records.forEach((record) => {
      const normalized = {};
      Object.keys(record).forEach((key) => {
        normalized[String(key).trim().toLowerCase()] = typeof record[key] === "string" ? record[key].trim() : record[key];
      });
      const row = {};
      required.forEach((key) => { row[key] = normalized[key] == null ? "" : String(normalized[key]).trim(); });
      ["price_tier", "unit", "source_part_number", "image_path"].forEach((key) => {
        row[key] = normalized[key] == null ? "" : String(normalized[key]).trim();
      });
      const rawYearFrom = row.year_from;
      const rawYearTo = row.year_to;
      row.year_from = Number(row.year_from);
      row.year_to = Number(row.year_to);
      const rawPrice = row.price_egp;
      row.price_egp = Number(String(rawPrice).replace(/[, EGPج.م]/g, ""));
      row.brand = row.brand.trim();
      row.model = row.model.trim();
      row.region = row.region.toLowerCase().replace(/\s+/g, "_");
      row.stock_status = row.stock_status.trim();

      if (!row.brand || !row.model || !row.part_name || !row.part_number || !row.stock_status ||
          !rawYearFrom || !rawYearTo || !Number.isInteger(row.year_from) || !Number.isInteger(row.year_to) ||
          row.year_from > row.year_to || !String(rawPrice).trim() ||
          !Number.isFinite(row.price_egp) || row.price_egp < 0 ||
          !Object.prototype.hasOwnProperty.call(REGION_LABELS, row.region)) {
        skipped += 1;
        return;
      }
      rows.push(row);
    });
    return { rows, skipped };
  }

  // Parse with PapaParse when its CDN is reachable, and retain a quoted-CSV parser fallback.
  function parseCsv(text) {
    if (window.Papa && typeof window.Papa.parse === "function") {
      const result = window.Papa.parse(text, { header: true, skipEmptyLines: "greedy", transformHeader: (header) => header.trim() });
      if (result.errors.length) {
        const error = new Error(t("csv_errors", { count: result.errors.length }));
        error.catalogueKey = "csv_errors";
        error.catalogueValues = { count: result.errors.length };
        throw error;
      }
      return result.data;
    }

    const records = [];
    let row = [];
    let field = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (quoted) {
        if (character === '"' && text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else if (character === '"') {
          quoted = false;
        } else {
          field += character;
        }
      } else if (character === '"' && field.length === 0) {
        quoted = true;
      } else if (character === ",") {
        row.push(field);
        field = "";
      } else if (character === "\n" || character === "\r") {
        if (character === "\r" && text[index + 1] === "\n") index += 1;
        row.push(field);
        if (row.some((value) => value.trim() !== "")) records.push(row);
        row = [];
        field = "";
      } else {
        field += character;
      }
    }
    row.push(field);
    if (row.some((value) => value.trim() !== "")) records.push(row);
    if (!records.length) return [];
    const headers = records.shift().map((header) => header.replace(/^\uFEFF/, "").trim().toLowerCase());
    return records.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ""])));
  }

  // Load the user catalogue over HTTP; file:// restrictions and missing data use demo rows.
  async function loadCatalogue() {
    try {
      const response = await fetch("./parts_database.csv", { cache: "no-store" });
      if (!response.ok) {
        const error = new Error(t("http_error", { status: response.status }));
        error.catalogueKey = "http_error";
        error.catalogueValues = { status: response.status };
        throw error;
      }
      const parsed = normalizeRows(parseCsv(await response.text()));
      if (!parsed.rows.length) {
        const error = new Error(t("csv_empty"));
        error.catalogueKey = "csv_empty";
        throw error;
      }
      state.rows = parsed.rows;
      state.dataMode = "csv";
      if (parsed.skipped) {
        setNotice("warning", "loaded_skipped", { count: parsed.rows.length, skipped: parsed.skipped });
      } else {
        setNotice("success", "loaded_parts", { count: parsed.rows.length });
      }
    } catch (error) {
      state.rows = makeSampleRows();
      state.dataMode = "sample";
      const errorKey = error.catalogueKey || (state.language === "ar" ? "missing_file" : null);
      setNotice("warning", "demo_loaded", {
        count: state.rows.length,
        errorKey,
        errorValues: error.catalogueValues,
        errorText: errorKey ? "" : error.message
      });
    }
    restoreWizardSession();
    render();
    window.dispatchEvent(new Event("partpilot:catalogue-ready"));
  }

  function setNotice(level, key, values) {
    state.notice = { level, key, values };
    notice.classList.toggle("is-warning", level === "warning");
    notice.classList.toggle("is-error", level === "error");
    noticeMessage.textContent = t(key, translateNoticeValues(values));
  }

  function translateNoticeValues(values) {
    const translated = { ...values };
    if (translated.count !== undefined) translated.count = formatCount(translated.count);
    if (translated.skipped !== undefined) translated.skipped = formatCount(translated.skipped);
    if (translated.errorKey) translated.error = t(translated.errorKey, translated.errorValues);
    else if (translated.errorText) translated.error = translated.errorText;
    delete translated.errorKey;
    delete translated.errorValues;
    delete translated.errorText;
    return translated;
  }

  function formatCount(count) {
    return Number(count).toLocaleString(state.language);
  }

  function regionLabel(region) {
    return t(region);
  }

  // Share a read-only catalogue view with optional UI components such as the chat assistant.
  window.partPilotApp = Object.freeze({
    getRows: () => state.rows.map((row) => ({ ...row })),
    getRegions: () => REGIONS.map(({ key }) => ({ key, label: t(key) })),
    getLanguage: () => state.language,
    getSessionSection,
    saveSessionSection,
    startNewSession
  });

  // Keep the progress meter, breadcrumbs, and caption aligned with the current step.
  function updateWizardChrome() {
    stepNumber.textContent = String(state.step).padStart(2, "0");
    stepCaption.textContent = t(STEP_KEYS[state.step - 1]);
    progressFill.style.width = `${state.step * 20}%`;
    progressBar.setAttribute("aria-valuenow", String(state.step));
    const crumbs = [
      state.brand && { label: state.brand, step: 1 },
      state.model && { label: state.model, step: 2 },
      state.year && { label: state.year, step: 3 },
      state.region && { label: regionLabel(state.region), step: 4 }
    ].filter(Boolean);
    breadcrumbs.innerHTML = crumbs.length
      ? crumbs.map((crumb, index) => `${index ? '<span class="crumb-separator" aria-hidden="true">/</span>' : ""}<span class="crumb ${index === crumbs.length - 1 ? "is-current" : ""}">${escapeHtml(crumb.label)}</span>`).join("")
      : `<span class="crumb is-current">${escapeHtml(t("start_brand"))}</span>`;
  }

  // Render the visible wizard step from the current state and catalogue.
  function render() {
    if (!state.rows.length) return;
    updateWizardChrome();
    if (state.step === 1) renderBrands();
    else if (state.step === 2) renderModels();
    else if (state.step === 3) renderYears();
    else if (state.step === 4) renderRegions();
    else renderParts();
    saveSessionSection("wizard", {
      step: state.step,
      brand: state.brand,
      model: state.model,
      year: state.year,
      region: state.region
    });
  }

  function renderBrands() {
    const brands = uniqueValues(state.rows.map((row) => row.brand)).sort((a, b) => a.localeCompare(b));
    content.innerHTML = `
      <h2 class="step-heading">${escapeHtml(t("choose_brand"))}</h2>
      <p class="step-subtitle">${escapeHtml(t("brand_help"))}</p>
      <div class="card-grid" aria-label="${escapeAttribute(state.language === "ar" ? "ماركات السيارات المتاحة" : "Available car brands")}">
        ${brands.map((brand) => {
          const modelCount = uniqueValues(state.rows.filter((row) => row.brand === brand).map((row) => row.model)).length;
          return `<button class="selection-card" type="button" data-brand="${escapeAttribute(brand)}">
            ${brandLogoMarkup(brand)}
            <span><span class="selection-card-label">${escapeHtml(brand)}</span><span class="selection-card-meta">${formatCount(modelCount)} ${escapeHtml(t(modelCount === 1 ? "model_one" : "model_many"))}</span></span>
          </button>`;
        }).join("")}
      </div>`;
    content.querySelectorAll(".brand-logo").forEach((image) => {
      const frame = image.parentElement;
      const showFallback = () => frame.classList.remove("has-logo");
      const showLogo = () => frame.classList.add("has-logo");
      image.addEventListener("load", showLogo, { once: true });
      image.addEventListener("error", showFallback, { once: true });
      if (image.complete) {
        if (image.naturalWidth > 0) showLogo();
        else showFallback();
      }
    });
    content.querySelectorAll("[data-brand]").forEach((button) => {
      button.addEventListener("click", () => {
        state.brand = button.dataset.brand;
        state.model = "";
        state.year = "";
        state.region = "";
        state.step = 2;
        render();
      });
    });
  }

  function brandLogoMarkup(brand) {
    const slug = BRAND_LOGOS[fileSlug(brand).replace(/-/g, "")];
    const logo = slug
      ? `<img class="brand-logo" src="./assets/${slug}.svg" alt="" decoding="async">`
      : "";
    return `<span class="brand-logo-frame" aria-hidden="true">
      ${logo}
      <svg class="brand-logo-fallback" viewBox="0 0 48 32" focusable="false">
        <path d="M5 21.5 8.5 13c.7-1.6 2.1-2.5 3.8-2.5h23.4c1.7 0 3.1.9 3.8 2.5l3 8.5v4H5z" fill="currentColor"/>
        <path d="m13 13-2.3 6h26.6l-2.3-6a1.8 1.8 0 0 0-1.7-1.2H14.7A1.8 1.8 0 0 0 13 13Z" fill="#fff"/>
        <circle cx="13" cy="25" r="3" fill="#273448"/><circle cx="35" cy="25" r="3" fill="#273448"/>
      </svg>
    </span>`;
  }

  function modelIllustrationMarkup(brand, model) {
    const brandKey = fileSlug(brand).replace(/-/g, "");
    const modelKey = fileSlug(model).replace(/-/g, "");
    const bodyStyleAlias = (ARABIC_MODEL_BODY_STYLES[brandKey] || [])
      .find((alias) => alias.pattern.test(model));
    const bodyStyle = bodyStyleAlias
      ? bodyStyleAlias.style
      : (MODEL_BODY_STYLES[brandKey] || {})[modelKey] || "sedan";
    const silhouette = BODY_SILHOUETTES[bodyStyle];
    const paintSeed = `${brandKey}-${modelKey}`;
    const paintHash = Array.from(paintSeed).reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0);
    const paint = (KNOWN_MODEL_PAINTS[brandKey] && KNOWN_MODEL_PAINTS[brandKey][modelKey]) ||
      MODEL_PAINT_PALETTE[paintHash % MODEL_PAINT_PALETTE.length];
    const wheelRadius = bodyStyle === "suv" ? 16 : 14;
    return `<svg class="model-illustration" viewBox="0 0 270 126" aria-hidden="true" focusable="false">
      <rect width="270" height="126" rx="9" fill="#f3f6fa"/>
      <circle cx="226" cy="27" r="13" fill="#fff" opacity=".8"/>
      <ellipse cx="136" cy="103" rx="103" ry="7" fill="#dfe5ec"/>
      <circle cx="69" cy="95" r="${wheelRadius}" fill="#243246"/>
      <circle cx="69" cy="95" r="${Math.round(wheelRadius * .43)}" fill="#aeb9c5"/>
      <circle cx="206" cy="95" r="${wheelRadius}" fill="#243246"/>
      <circle cx="206" cy="95" r="${Math.round(wheelRadius * .43)}" fill="#aeb9c5"/>
      <path d="${silhouette.body}" fill="${paint}" stroke="#26364a" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="${silhouette.glass}" fill="#d9e7f2" stroke="#71859a" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M139 41V63M141 65V83M100 65V82M174 65V82" fill="none" stroke="#26364a" stroke-width="1.2" opacity=".6"/>
      <path d="M30 84h17M226 81h12" stroke="#f8e6ab" stroke-width="3" stroke-linecap="round"/>
      <path d="M43 99h182" stroke="#26364a" stroke-width="1" opacity=".45"/>
    </svg>`;
  }

  function modelPhotoMarkup(brand, model) {
    const brandKey = fileSlug(brand).replace(/-/g, "");
    const modelPhoto = (MODEL_PHOTO_ALIASES[brandKey] || [])
      .find((alias) => alias.pattern.test(model));
    const photoName = modelPhoto
      ? modelPhoto.file
      : /[\u0600-\u06FF]/u.test(model)
        ? ""
        : `${fileSlug(brand)}-${fileSlug(model)}.jpg`;
    if (!photoName) {
      return `<span class="model-photo-frame">${modelIllustrationMarkup(brand, model)}</span>`;
    }
    const photoPath = `./assets/models/${photoName}?v=${Date.now()}`;
    return `<span class="model-photo-frame">
      <img class="model-photo" src="${escapeAttribute(photoPath)}" alt="" decoding="async">
      ${modelIllustrationMarkup(brand, model)}
    </span>`;
  }

  function fileSlug(value) {
    return String(value).trim().toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function renderModels() {
    const models = uniqueValues(state.rows.filter((row) => row.brand === state.brand).map((row) => row.model)).sort((a, b) => a.localeCompare(b));
    content.innerHTML = `
      <h2 class="step-heading">${escapeHtml(t("model_heading", { brand: state.brand }))}</h2>
      <p class="step-subtitle">${escapeHtml(t("model_help"))}</p>
      <div class="card-grid model-grid" aria-label="${escapeAttribute(state.language === "ar" ? "موديلات السيارات المتاحة" : "Available car models")}">
        ${models.map((model) => `<button class="selection-card model-card" type="button" data-model="${escapeAttribute(model)}">
          ${modelPhotoMarkup(state.brand, model)}
          <span class="model-card-copy"><span class="selection-card-label">${escapeHtml(model)}</span><span class="selection-card-meta">${escapeHtml(modelYearRangeLabel(model))}</span></span>
        </button>`).join("")}
      </div>
      <div class="step-footer"><button class="button button-quiet" type="button" data-back>${escapeHtml(t("back_brands"))}</button></div>`;
    content.querySelectorAll(".model-photo").forEach((image) => {
      const frame = image.parentElement;
      const showFallback = () => frame.classList.remove("has-photo");
      const showPhoto = () => frame.classList.add("has-photo");
      image.addEventListener("load", showPhoto, { once: true });
      image.addEventListener("error", showFallback, { once: true });
      if (image.complete) {
        if (image.naturalWidth > 0) showPhoto();
        else showFallback();
      }
    });
    content.querySelectorAll("[data-model]").forEach((button) => {
      button.addEventListener("click", () => {
        state.model = button.dataset.model;
        state.year = "";
        state.region = "";
        state.step = 3;
        render();
      });
    });
    content.querySelector("[data-back]").addEventListener("click", () => moveToStep(1));
  }

  function modelYearRangeLabel(model) {
    const modelRows = state.rows.filter((row) => row.brand === state.brand && row.model === model);
    if (!modelRows.length) return t("model_years");
    const from = Math.min(...modelRows.map((row) => row.year_from));
    const to = Math.max(...modelRows.map((row) => row.year_to));
    return t("model_year_range", { from, to });
  }

  function renderYears() {
    const modelRows = state.rows.filter((row) => row.brand === state.brand && row.model === state.model);
    const years = uniqueValues(modelRows.flatMap((row) => {
      const start = Math.max(row.year_from, 1950);
      const end = Math.min(row.year_to, 2035);
      return end - start <= 60 ? Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => String(start + index)) : [];
    })).sort((a, b) => Number(b) - Number(a));
    content.innerHTML = `
      <h2 class="step-heading">${escapeHtml(t("year_heading", { model: state.model }))}</h2>
      <p class="step-subtitle">${escapeHtml(t("year_help"))}</p>
      <form class="year-form" id="year-form">
        <label class="field-label" for="model-year">${escapeHtml(t("year_label"))}</label>
        <div class="select-wrap"><select class="year-select" id="model-year" required>
          <option value="">${escapeHtml(t("select_year"))}</option>
          ${years.map((year) => `<option value="${year}" ${state.year === year ? "selected" : ""}>${year}</option>`).join("")}
        </select></div>
        <div class="form-actions"><button class="button button-quiet" type="button" data-back>${escapeHtml(t("back_models"))}</button><button class="button button-primary" type="submit">${escapeHtml(t("continue"))} <span aria-hidden="true">${state.language === "ar" ? "←" : "→"}</span></button></div>
      </form>`;
    content.querySelector("[data-back]").addEventListener("click", () => moveToStep(2));
    content.querySelector("#year-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const chosenYear = content.querySelector("#model-year").value;
      if (!chosenYear) return;
      state.year = chosenYear;
      state.region = "";
      state.step = 4;
      render();
    });
  }

  function renderRegions() {
    content.innerHTML = `
      <div class="diagram-heading">
        <h2 class="step-heading">${escapeHtml(t("region_heading"))}</h2>
        <p class="step-subtitle">${escapeHtml(t("region_help"))}</p>
      </div>
      <div class="region-layout">
        <div class="diagram-visual-slot"></div>
        <aside class="diagram-legend">
          <div><h3>${escapeHtml(t("pick_area"))}</h3><p>${escapeHtml(t("area_help"))}</p></div>
          <span class="legend-chip">${escapeHtml(t("clickable_area"))}</span>
        </aside>
      </div>
      <div class="diagram-selection" id="diagram-selection" aria-live="polite"></div>
      <div class="step-footer"><button class="button button-quiet" type="button" data-back>${escapeHtml(t("back_year"))}</button></div>`;
    const template = document.getElementById("car-diagram-template");
    const container = template.content.firstElementChild.cloneNode(true);
    const availableRegions = availableRegionsForSelection();
    container.setAttribute("aria-label", t("diagram_label"));
    container.querySelectorAll(".part-region").forEach((regionElement) => {
      const region = regionElement.dataset.region;
      if (!availableRegions.has(region)) {
        regionElement.remove();
        return;
      }
      regionElement.setAttribute("aria-label", t(region));
      regionElement.querySelector(".part-region-label").textContent = t(region);
      regionElement.querySelector(".part-tooltip").textContent = t(region);
      regionElement.addEventListener("click", () => selectRegion(region));
      regionElement.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectRegion(region);
        }
      });
    });
    content.querySelector(".diagram-visual-slot").append(container);
    content.querySelector("[data-back]").addEventListener("click", () => moveToStep(3));
  }

  function availableRegionsForSelection() {
    const selectedYear = Number(state.year);
    return new Set(state.rows
      .filter((row) =>
        row.brand.toLowerCase() === state.brand.toLowerCase() &&
        row.model.toLowerCase() === state.model.toLowerCase() &&
        selectedYear >= row.year_from && selectedYear <= row.year_to
      )
      .map((row) => row.region));
  }

  function selectRegion(region) {
    if (!REGION_LABELS[region]) return;
    state.region = region;
    state.step = 5;
    render();
  }

  function renderParts() {
    const selectedYear = Number(state.year);
    const matching = state.rows.filter((row) =>
      row.brand.toLowerCase() === state.brand.toLowerCase() &&
      row.model.toLowerCase() === state.model.toLowerCase() &&
      selectedYear >= row.year_from && selectedYear <= row.year_to &&
      row.region === state.region
    ).sort((a, b) => a.price_egp - b.price_egp);
    const groups = groupPartOffers(matching);

    const description = `${state.year} ${state.brand} ${state.model} · ${regionLabel(state.region)}`;
    content.innerHTML = `
      <div class="results-summary">
        <div><h2 class="step-heading">${escapeHtml(t("parts_heading"))}</h2><p class="step-subtitle">${escapeHtml(description)}</p></div>
        ${groups.length ? `<span class="result-count">${formatCount(groups.length)} ${escapeHtml(t(groups.length === 1 ? "parts_found_one" : "parts_found_many"))}</span>` : ""}
      </div>
      ${groups.length ? `<div class="parts-grid">${groups.map(renderPartCard).join("")}</div>` : `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">⌕</div>
          <h3>${escapeHtml(t("no_parts"))}</h3>
          <p>${escapeHtml(t("no_parts_help"))}</p>
          <button class="button button-primary" type="button" data-change-region>${escapeHtml(t("another_area"))}</button>
        </div>`}
      ${groups.length ? `<div class="checkout-entry" id="parts-checkout-entry"${currentCartCount ? "" : " hidden"}><button class="button button-primary" id="parts-checkout-button" type="button">${escapeHtml(t("review_cart_checkout"))}</button></div>` : ""}
      <div class="step-footer"><button class="button button-quiet" type="button" data-back>${escapeHtml(t("back_diagram"))}</button><button class="button button-outline" type="button" data-reset>${escapeHtml(t("start_over"))}</button></div>`;
    content.querySelectorAll(".part-image").forEach((image) => {
      image.addEventListener("error", () => image.remove(), { once: true });
    });
    content.querySelectorAll("[data-wishlist-part]").forEach((button) => {
      const group = groups[Number(button.dataset.wishlistPart)];
      if (group && window.partPilotTools) {
        window.partPilotTools.bindWishlistButton(button, group.part);
      }
    });
    content.querySelector("[data-back]").addEventListener("click", () => moveToStep(4));
    content.querySelector("[data-reset]").addEventListener("click", startNewSession);
    const changeRegionButton = content.querySelector("[data-change-region]");
    if (changeRegionButton) changeRegionButton.addEventListener("click", () => moveToStep(4));
    const checkoutButton = content.querySelector("#parts-checkout-button");
    if (checkoutButton) {
      checkoutButton.addEventListener("click", () => window.dispatchEvent(new Event("partpilot:open-checkout")));
    }
    content.querySelectorAll("[data-add-part]").forEach((button) => {
      button.addEventListener("click", () => {
        const part = matching[Number(button.dataset.addPart)];
        if (!part || button.disabled) return;
        button.disabled = true;
        button.textContent = t("added_to_cart");
        window.dispatchEvent(new CustomEvent("partpilot:add-to-cart", { detail: part }));
      });
    });
  }

  function supplierType(part) {
    const tier = String(part.price_tier || "").toLocaleLowerCase();
    if (tier.includes("صيني") || tier.includes("china")) return "china";
    if (tier.includes("ياباني") || tier.includes("كوري") ||
        tier.includes("japan") || tier.includes("korea")) return "asia";
    return "other";
  }

  function supplierLabel(part) {
    const labelKey = {
      china: "supplier_china",
      asia: "supplier_asia",
      other: "supplier_other"
    }[supplierType(part)];
    return t(labelKey);
  }

  function groupPartOffers(parts) {
    const groups = new Map();
    parts.forEach((part, index) => {
      const sourcePartNumber = String(part.source_part_number || "").trim();
      const groupKey = sourcePartNumber
        ? `${sourcePartNumber}:${part.part_name}`
        : `${part.part_name}:${part.unit || ""}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, { part, offers: [] });
      }
      groups.get(groupKey).offers.push({ part, index });
    });
    const priority = { china: 0, asia: 1, other: 2 };
    return [...groups.values()].map((group) => ({
      ...group,
      offers: group.offers.sort((left, right) =>
        priority[supplierType(left.part)] - priority[supplierType(right.part)])
    }));
  }

  function renderPartCard(group, groupIndex) {
    const part = group.part;
    const description = state.dataMode === "sample"
      ? t("compatible_part", { brand: part.brand, model: part.model })
      : part.description;
    const displayPartNumber = part.source_part_number || part.part_number;
    const wishlisted = Boolean(window.partPilotTools && window.partPilotTools.isWishlisted(part));
    const productDetails = [part.unit ? `${t("unit_label")}: ${part.unit}` : ""]
      .filter(Boolean)
      .join(" · ");
    const offers = group.offers.map(({ part: offer, index }) => {
      const offerStock = offer.stock_status || "Check availability";
      const offerStockNormalized = offerStock.toLowerCase();
      const stockKey = offerStockNormalized === "in stock" ? "stock_in"
        : offerStockNormalized === "limited stock" ? "stock_limited"
          : offerStockNormalized === "out of stock" ? "stock_out"
            : offerStockNormalized === "check availability" ? "stock_check" : "";
      const stock = stockKey ? t(stockKey) : offerStock;
      const unavailable = offerStockNormalized.includes("out") ||
        offerStockNormalized.includes("unavailable") || /غير متوفر/.test(offerStockNormalized);
      const stockClass = unavailable
        ? "is-unavailable"
        : offerStockNormalized.includes("limited") || offerStockNormalized.includes("low")
          ? "is-limited"
          : "";
      return `<div class="supplier-offer supplier-offer--${supplierType(offer)}">
        <div class="supplier-offer-top"><span class="supplier-label">${escapeHtml(supplierLabel(offer))}</span><span class="part-price">${currencyFormatter.format(offer.price_egp)}</span></div>
        <div class="supplier-offer-bottom"><span class="stock-badge ${stockClass}">${escapeHtml(stock)}</span>
          <button class="button button-primary part-add-button" type="button" data-add-part="${index}"${unavailable ? " disabled" : ""}>${escapeHtml(unavailable ? t("stock_out") : t("add_to_cart"))}</button>
        </div>
      </div>`;
    }).join("");
    return `<article class="part-card">
      ${part.image_path ? `<img class="part-image" src="${escapeHtml(part.image_path)}" alt="${escapeHtml(part.part_name)}" loading="lazy" decoding="async">` : ""}
      <span class="part-category">${escapeHtml(regionLabel(part.region))}</span>
      <div class="part-card-title-row">
        <h3 class="part-name">${escapeHtml(part.part_name)}</h3>
        <button class="part-wishlist-button" type="button" data-wishlist-part="${groupIndex}" aria-pressed="${wishlisted}">${wishlisted ? "♥" : "♡"}</button>
      </div>
      <p class="part-number">${escapeHtml(t("part_number", { number: displayPartNumber }))}</p>
      ${productDetails ? `<p class="part-description">${escapeHtml(productDetails)}</p>` : ""}
      <p class="part-description">${escapeHtml(description)}</p>
      <div class="supplier-offers">${offers}</div>
    </article>`;
  }

  // Back navigation retains prior choices; reset intentionally clears every selection.
  function moveToStep(step) {
    state.step = step;
    if (step < 4) state.region = "";
    render();
  }

  function resetWizard() {
    state.step = 1;
    state.brand = "";
    state.model = "";
    state.year = "";
    state.region = "";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startNewSession() {
    clearSessionData();
    resetWizard();
    window.dispatchEvent(new Event("partpilot:new-session"));
  }

  function uniqueValues(values) {
    return [...new Set(values.filter(Boolean))];
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function escapeAttribute(value) {
    return escapeHtml(value);
  }

  document.getElementById("start-over").addEventListener("click", startNewSession);
  pageCart.addEventListener("click", () => window.dispatchEvent(new Event("partpilot:open-checkout")));
  window.addEventListener("partpilot:cart-updated", (event) => {
    updatePageCartCount(event.detail && event.detail.count);
  });
  document.getElementById("language-en").addEventListener("click", () => setLanguage("en"));
  document.getElementById("language-ar").addEventListener("click", () => setLanguage("ar"));
  themeToggle.addEventListener("click", () => applyTheme(state.theme === "dark" ? "light" : "dark", true));
  applyLanguage();
  applyTheme(state.theme, false);
  loadCatalogue();
})();
