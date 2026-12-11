/* Parts assistant: catalogue search, in-memory cart, and demo checkout. */
(() => {
  "use strict";

  const app = window.partPilotApp;
  if (!app) throw new Error("The PartPilot catalogue API is unavailable.");

  const elements = {
    launcher: document.getElementById("chat-launcher"),
    launcherLabel: document.getElementById("chat-launcher-label"),
    window: document.getElementById("chat-window"),
    close: document.getElementById("chat-close"),
    online: document.getElementById("chat-online"),
    demoNote: document.getElementById("chat-demo-note"),
    cart: document.getElementById("chat-cart"),
    cartCount: document.getElementById("chat-cart-count"),
    messages: document.getElementById("chat-messages"),
    suggestions: document.getElementById("chat-suggestions"),
    form: document.getElementById("chat-form"),
    input: document.getElementById("chat-input"),
    inputLabel: document.getElementById("chat-input-label"),
    send: document.getElementById("chat-send")
  };

  // Keep the conversation copy together so both interface languages stay easy to edit.
  const copy = {
    en: {
      open: "Open parts assistant", close: "Close chat", online: "Parts assistant",
      demoNote: "Demo checkout only — no order is submitted.", cart: "View cart",
      suggestions: "Suggestions", input: "Type a message", placeholder: "Type a message",
      send: "Send message", welcome: "Welcome! 🚗 Let's find the right part for your car. What is your car brand?",
      chooseModel: "Great choice! Which model?", chooseYear: "Which model year?",
      modelYearRange: "Model years {from} to {to}",
      chooseRegion: "Where is the part located on the car?",
      partsIntro: "Here are the parts for {brand} {model} {year} in the {region}:",
      noParts: "I couldn't find parts for that selection. Try another area:",
      notUnderstood: "I didn't catch that. Please choose from the options below:",
      add: "➕ Add to Cart", added: "Added", outOfStock: "Currently out of stock",
      stockCheck: "Check availability",
      supplierChina: "Chinese supplier", supplierAsia: "Japanese/Korean supplier", supplierOther: "Other supplier",
      cartAdded: "Added {part} to your cart. Your cart has {count} item(s).",
      checkout: "Checkout", shopMore: "Find more parts", startOver: "Start another order",
      emptyCart: "Your cart is empty. Choose a car and part first.",
      cartTitle: "Your cart ({count} item(s))", cartEmpty: "Your cart is empty.",
      checkoutEmpty: "Add at least one available part before checkout.",
      cartContinue: "Continue shopping", addressPrompt: "Please provide your delivery address (Area, Street, Building).",
      addressInvalid: "Please include your area, street, and building so the delivery address is complete.",
      deliveryChoicePrompt: "When would you like your parts delivered?",
      deliverNow: "Deliver immediately", chooseDeliveryTime: "Choose delivery time",
      schedulePrompt: "Select your preferred delivery date and time:",
      scheduleLabel: "Preferred delivery time", scheduleConfirm: "Confirm delivery time",
      scheduleHint: "Choose a future date and time in your device's local time zone.",
      scheduleInvalid: "Please choose a valid future delivery time.",
      scheduleUsePicker: "Please use the date and time picker above.",
      immediateLabel: "As soon as possible",
      deliveryTime: "Delivery time",
      scheduleConfirmation: "Your delivery is scheduled for {time}.\n\nDemo only — no order was placed.",
      billTitle: "Order summary",
      subtotal: "Subtotal", delivery: "Delivery fee", total: "Total",
      searching: "Searching for a driver nearby...",
      driverFound: "Driver found! 🏍️ Ahmed will deliver your parts within 1 hour. Order confirmed!\n\nDemo simulation only — no real order or delivery was booked.",
      newOrder: "Your demo cart has been cleared. What is your car brand?",
      fallbackBrand: "There are no vehicles in the catalogue yet.",
      itemCount: "{count} item(s)"
    },
    ar: {
      open: "افتح مساعد قطع الغيار", close: "إغلاق المحادثة", online: "مساعد قطع الغيار",
      demoNote: "تجربة دفع فقط — لن يتم إرسال طلب حقيقي.", cart: "عرض السلة",
      suggestions: "اقتراحات", input: "اكتب رسالة", placeholder: "اكتب رسالة",
      send: "إرسال الرسالة", welcome: "أهلًا بك في قطع غيار سيارات مصر! 🚗 سنساعدك في العثور على القطعة المناسبة. ما ماركة سيارتك؟",
      chooseModel: "اختيار رائع! ما موديل السيارة؟", chooseYear: "ما سنة الموديل؟",
      modelYearRange: "سنوات الموديل من {from} إلى {to}",
      chooseRegion: "أين توجد القطعة في السيارة؟",
      partsIntro: "القطع المتاحة لـ {brand} {model} موديل {year} في منطقة {region}:",
      noParts: "لم أجد قطعًا لهذا الاختيار. جرّب منطقة أخرى:",
      notUnderstood: "لم أفهم اختيارك. يُرجى الاختيار من الخيارات التالية:",
      add: "➕ أضف إلى السلة", added: "تمت الإضافة", outOfStock: "غير متوفر حاليًا",
      stockCheck: "يُرجى التأكد من التوفر",
      supplierChina: "المورد الصيني", supplierAsia: "المورد الياباني/الكوري", supplierOther: "مورد آخر",
      cartAdded: "أُضيفت {part} إلى السلة. عدد القطع في السلة: {count}.",
      checkout: "إتمام الشراء", shopMore: "ابحث عن قطع أخرى", startOver: "ابدأ طلبًا جديدًا",
      emptyCart: "سلتك فارغة. اختر سيارة وقطعة أولًا.",
      cartTitle: "سلتك ({count} قطعة)", cartEmpty: "سلتك فارغة.",
      checkoutEmpty: "أضف قطعة واحدة متاحة على الأقل قبل إتمام الشراء.",
      cartContinue: "متابعة التسوق", addressPrompt: "أرسل عنوان التوصيل (المنطقة، الشارع، رقم المبنى).",
      addressInvalid: "يُرجى كتابة المنطقة والشارع ورقم المبنى لاستكمال عنوان التوصيل.",
      deliveryChoicePrompt: "متى ترغب في استلام القطع؟",
      deliverNow: "توصيل فوري", chooseDeliveryTime: "اختيار موعد للتوصيل",
      schedulePrompt: "اختر التاريخ والوقت المناسبين للتوصيل:",
      scheduleLabel: "موعد التوصيل المفضل", scheduleConfirm: "تأكيد موعد التوصيل",
      scheduleHint: "اختر تاريخًا ووقتًا في المستقبل حسب التوقيت المحلي لجهازك.",
      scheduleInvalid: "يُرجى اختيار موعد توصيل صالح في المستقبل.",
      scheduleUsePicker: "يُرجى استخدام أداة اختيار التاريخ والوقت أعلاه.",
      immediateLabel: "في أقرب وقت ممكن",
      deliveryTime: "موعد التوصيل",
      scheduleConfirmation: "تم تحديد موعد التوصيل في {time}.\n\nهذه محاكاة فقط — لم يتم تسجيل طلب حقيقي.",
      billTitle: "ملخص الطلب",
      subtotal: "المجموع الفرعي", delivery: "رسوم التوصيل", total: "الإجمالي",
      searching: "جارٍ البحث عن سائق قريب...",
      driverFound: "تم العثور على سائق! 🏍️ سيوصل أحمد قطعك خلال ساعة. تم تأكيد الطلب!\n\nمحاكاة تجريبية فقط — لم يتم تسجيل طلب أو توصيل حقيقي.",
      newOrder: "تم مسح سلة التجربة. ما ماركة سيارتك؟",
      fallbackBrand: "لا توجد سيارات في الكتالوج حتى الآن.",
      itemCount: "{count} قطعة"
    }
  };

  // The cart and address live only in this page session; no order is submitted.
  const chatState = {
    currentStep: "brand",
    selectedBrand: null,
    selectedModel: null,
    selectedYear: null,
    selectedRegion: null,
    deliveryAddress: "",
    deliveryMode: null,
    deliveryAt: null,
    cart: [],
    rows: [],
    language: app.getLanguage(),
    busy: false,
    initialized: false,
    suggestions: []
  };

  let currencyFormatter = makeCurrencyFormatter(chatState.language);

  function t(key, values) {
    let message = copy[chatState.language][key] || copy.en[key] || key;
    Object.entries(values || {}).forEach(([name, value]) => {
      message = message.replaceAll(`{${name}}`, String(value));
    });
    return message;
  }

  function makeCurrencyFormatter(language) {
    return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0
    });
  }

  function normalize(value) {
    return String(value).trim().toLocaleLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ");
  }

  function unique(values) {
    return [...new Set(values.filter(Boolean))];
  }

  // Build each choice list from the same validated rows used by the main wizard.
  function optionsForBrands() {
    return unique(chatState.rows.map((row) => row.brand))
      .sort((a, b) => a.localeCompare(b))
      .map((brand) => ({ label: brand, value: brand }));
  }

  function optionsForModels() {
    return unique(chatState.rows
      .filter((row) => normalize(row.brand) === normalize(chatState.selectedBrand))
      .map((row) => row.model))
      .sort((a, b) => a.localeCompare(b))
      .map((model) => {
        const modelRows = chatState.rows.filter((row) =>
          normalize(row.brand) === normalize(chatState.selectedBrand) &&
          normalize(row.model) === normalize(model));
        const from = Math.min(...modelRows.map((row) => row.year_from));
        const to = Math.max(...modelRows.map((row) => row.year_to));
        return {
          label: `${model}\n${t("modelYearRange", { model, from, to })}`,
          value: model
        };
      });
  }

  function optionsForYears() {
    const years = new Set();
    chatState.rows
      .filter((row) =>
        normalize(row.brand) === normalize(chatState.selectedBrand) &&
        normalize(row.model) === normalize(chatState.selectedModel))
      .forEach((row) => {
        const from = Math.max(row.year_from, 1950);
        const to = Math.min(row.year_to, 2035);
        if (to - from <= 60) {
          for (let year = from; year <= to; year += 1) years.add(String(year));
        }
      });
    return [...years].sort((a, b) => Number(b) - Number(a))
      .map((year) => ({ label: year, value: year }));
  }

  function optionsForRegions() {
    const selectedYear = Number(chatState.selectedYear);
    const availableRegions = new Set(chatState.rows
      .filter((row) =>
        normalize(row.brand) === normalize(chatState.selectedBrand) &&
        normalize(row.model) === normalize(chatState.selectedModel) &&
        selectedYear >= row.year_from && selectedYear <= row.year_to)
      .map((row) => row.region));
    return app.getRegions()
      .filter((region) => availableRegions.has(region.key))
      .map((region) => ({ label: region.label, value: region.key }));
  }

  function actionOption(action) {
    const labels = {
      checkout: t("checkout"),
      shop: t("shopMore"),
      start: t("startOver"),
      continue: t("cartContinue"),
      deliverNow: t("deliverNow"),
      schedule: t("chooseDeliveryTime")
    };
    const values = {
      checkout: "__checkout",
      shop: "__shop_more",
      start: "__start_over",
      continue: "__continue",
      deliverNow: "__deliver_now",
      schedule: "__schedule_delivery"
    };
    return { label: labels[action], value: values[action] };
  }

  function deliveryOptions() {
    return [actionOption("deliverNow"), actionOption("schedule")];
  }

  function suggestionsForStep() {
    if (chatState.currentStep === "brand") return optionsForBrands();
    if (chatState.currentStep === "model") return optionsForModels();
    if (chatState.currentStep === "year") return optionsForYears();
    if (chatState.currentStep === "region") return optionsForRegions();
    if (chatState.currentStep === "delivery_method") return deliveryOptions();
    if (chatState.currentStep === "parts") {
      return chatState.cart.length
        ? [actionOption("checkout"), actionOption("shop")]
        : [];
    }
    if (chatState.currentStep === "complete") return [actionOption("start")];
    return [];
  }

  function setBusy(busy) {
    chatState.busy = busy;
    elements.input.disabled = busy || !chatState.initialized;
    elements.send.disabled = busy || !chatState.initialized;
    elements.cart.disabled = busy;
    if (busy) renderSuggestions([]);
  }

  function renderSuggestions(options) {
    chatState.suggestions = options;
    elements.suggestions.replaceChildren();
    options.forEach((option) => {
      const chip = document.createElement("button");
      chip.className = "chat-suggestion";
      chip.type = "button";
      chip.textContent = option.label;
      chip.disabled = chatState.busy;
      chip.addEventListener("click", () => {
        if (!chatState.busy) void processInput(option.value, option.label);
      });
      elements.suggestions.append(chip);
    });
  }

  // Render all catalogue and customer text with textContent to keep CSV content inert.
  function appendMessage(speaker, message) {
    const row = document.createElement("div");
    row.className = `chat-message chat-message--${speaker}`;
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = message;
    row.append(bubble);
    elements.messages.append(row);
    scrollMessagesToBottom();
  }

  function appendTypingIndicator() {
    const row = document.createElement("div");
    row.className = "chat-message chat-message--bot";
    row.setAttribute("aria-label", chatState.language === "ar" ? "يكتب..." : "Typing");
    const dots = document.createElement("div");
    dots.className = "chat-typing";
    dots.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 3; index += 1) dots.append(document.createElement("span"));
    row.append(dots);
    elements.messages.append(row);
    scrollMessagesToBottom();
    return row;
  }

  function scrollMessagesToBottom() {
    elements.messages.scrollTop = elements.messages.scrollHeight;
  }

  function delay(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
  }

  async function botReply(message, options) {
    setBusy(true);
    const typing = appendTypingIndicator();
    await delay(1000);
    typing.remove();
    appendMessage("bot", message);
    setBusy(false);
    renderSuggestions(options);
    if (!elements.window.hidden) elements.input.focus();
  }

  function findOption(input, options) {
    const value = normalize(input);
    const exact = options.find((option) =>
      normalize(option.label) === value || normalize(option.value) === value);
    if (exact) return exact;
    return options
      .filter((option) => normalize(option.label).length > 2 && value.includes(normalize(option.label)))
      .sort((left, right) => normalize(right.label).length - normalize(left.label).length)[0] || null;
  }

  function isCheckoutRequest(input) {
    const value = normalize(input);
    return ["done", "checkout", "check out", "order", "إنهاء", "الدفع", "إتمام الشراء", "إتمام الطلب"]
      .some((phrase) => value === normalize(phrase));
  }

  function formatPrice(price) {
    return currencyFormatter.format(price);
  }

  function supplierType(part) {
    const tier = String(part.price_tier || "").toLocaleLowerCase();
    if (tier.includes("صيني") || tier.includes("china")) return "china";
    if (tier.includes("ياباني") || tier.includes("كوري") ||
        tier.includes("japan") || tier.includes("korea")) return "asia";
    return "other";
  }

  function supplierLabel(part) {
    if (!part.price_tier) return "";
    const labelKey = {
      china: "supplierChina",
      asia: "supplierAsia",
      other: "supplierOther"
    }[supplierType(part)];
    return t(labelKey);
  }

  function formatPartLabel(part) {
    const supplier = part.price_tier ? supplierLabel(part) : "";
    const variant = [part.part_name, supplier].filter(Boolean).join(" — ");
    return part.unit ? `${variant} (${part.unit})` : variant;
  }

  function updateCartCount() {
    const count = chatState.cart.length;
    elements.cartCount.textContent = String(count);
    elements.cart.setAttribute("aria-label", `${t("cart")} (${count})`);
    window.dispatchEvent(new CustomEvent("partpilot:cart-updated", { detail: { count } }));
  }

  function groupPartOffers(parts) {
    const groups = new Map();
    parts.forEach((part) => {
      const sourcePartNumber = String(part.source_part_number || "").trim();
      const groupKey = sourcePartNumber
        ? `${sourcePartNumber}:${part.part_name}`
        : `${part.part_name}:${part.unit || ""}`;
      if (!groups.has(groupKey)) groups.set(groupKey, { part, offers: [] });
      groups.get(groupKey).offers.push({ part });
    });
    const priority = { china: 0, asia: 1, other: 2 };
    return [...groups.values()].map((group) => ({
      ...group,
      offers: group.offers.sort((left, right) =>
        priority[supplierType(left.part)] - priority[supplierType(right.part)])
    }));
  }

  // Product cards and billing rows are assembled as DOM nodes, not HTML strings.
  function appendPartGroup(group) {
    const part = group.part;
    const card = document.createElement("article");
    card.className = "chat-part-card";
    const name = document.createElement("h3");
    name.textContent = part.part_name;
    const number = document.createElement("p");
    number.className = "chat-part-number";
    number.textContent = part.source_part_number || part.part_number;
    const description = document.createElement("p");
    description.className = "chat-part-number";
    description.textContent = part.description;
    const offers = document.createElement("div");
    offers.className = "chat-part-offers";
    group.offers.forEach(({ part: offer }) => {
      const offerCard = document.createElement("section");
      offerCard.className = `chat-supplier-offer chat-supplier-offer--${supplierType(offer)}`;
      const offerHeader = document.createElement("div");
      offerHeader.className = "chat-supplier-offer-header";
      const supplier = document.createElement("strong");
      supplier.className = "chat-supplier-label";
      supplier.textContent = supplierLabel(offer);
      const price = document.createElement("span");
      price.className = "chat-part-price";
      price.textContent = formatPrice(offer.price_egp);
      offerHeader.append(supplier, price);
      const offerStock = document.createElement("p");
      offerStock.className = "chat-part-stock";
      offerStock.textContent = /check availability/i.test(offer.stock_status)
        ? t("stockCheck")
        : offer.stock_status;
      offerCard.append(offerHeader, offerStock);

      if (/out of stock|unavailable|غير متوفر/i.test(offer.stock_status)) {
        const unavailable = document.createElement("span");
        unavailable.className = "chat-part-out";
        unavailable.textContent = t("outOfStock");
        offerCard.append(unavailable);
      } else {
        const addButton = document.createElement("button");
        addButton.className = "chat-add-button";
        addButton.type = "button";
        addButton.textContent = t("add");
        addButton.addEventListener("click", () => {
          if (!chatState.busy) void addToCart(offer, addButton);
        });
        offerCard.append(addButton);
      }
      offers.append(offerCard);
    });
    card.append(name, number, description, offers);
    elements.messages.append(card);
    scrollMessagesToBottom();
  }

  async function addToCart(part, button) {
    if (button) {
      button.disabled = true;
      button.textContent = t("added");
    }
    chatState.cart.push({ ...part });
    chatState.currentStep = "parts";
    updateCartCount();
    await botReply(t("cartAdded", {
      part: formatPartLabel(part),
      count: chatState.cart.length
    }), [actionOption("checkout"), actionOption("shop")]);
  }

  function matchingParts() {
    const selectedYear = Number(chatState.selectedYear);
    return chatState.rows.filter((row) =>
      normalize(row.brand) === normalize(chatState.selectedBrand) &&
      normalize(row.model) === normalize(chatState.selectedModel) &&
      selectedYear >= row.year_from && selectedYear <= row.year_to &&
      row.region === chatState.selectedRegion
    ).sort((left, right) => left.price_egp - right.price_egp);
  }

  async function showParts() {
    const parts = matchingParts();
    chatState.currentStep = parts.length ? "parts" : "region";
    if (!parts.length) {
      await botReply(t("noParts"), optionsForRegions());
      return;
    }
    const region = app.getRegions().find((item) => item.key === chatState.selectedRegion);
    await botReply(t("partsIntro", {
      brand: chatState.selectedBrand,
      model: chatState.selectedModel,
      year: chatState.selectedYear,
      region: region ? region.label : chatState.selectedRegion
    }), suggestionsForStep());
    groupPartOffers(parts).forEach(appendPartGroup);
  }

  // The cart, delivery fee, and simulated driver step can be revised independently.
  function appendCartSummary() {
    const subtotal = chatState.cart.reduce((sum, item) => sum + item.price_egp, 0);
    const lines = chatState.cart.map((item) => `${formatPartLabel(item)} — ${formatPrice(item.price_egp)}`);
    lines.push(`${t("subtotal")}: ${formatPrice(subtotal)}`);
    appendMessage("bot", `${t("cartTitle", { count: chatState.cart.length })}\n${lines.join("\n")}`);
  }

  async function viewCart() {
    if (chatState.busy) return;
    if (!chatState.cart.length) {
      await botReply(t("cartEmpty"), suggestionsForStep());
      return;
    }
    setBusy(true);
    const typing = appendTypingIndicator();
    await delay(1000);
    typing.remove();
    appendCartSummary();
    setBusy(false);
    renderSuggestions([actionOption("checkout"), actionOption("shop")]);
    if (!elements.window.hidden) elements.input.focus();
  }

  function appendBill() {
    const subtotal = chatState.cart.reduce((sum, item) => sum + item.price_egp, 0);
    const deliveryFee = 50;
    const bill = document.createElement("section");
    bill.className = "chat-bill";
    const title = document.createElement("h3");
    title.textContent = t("billTitle");
    const lines = document.createElement("div");
    lines.className = "chat-bill-lines";
    chatState.cart.forEach((item) => {
      const line = document.createElement("div");
      line.className = "chat-bill-line";
      const label = document.createElement("span");
      label.textContent = formatPartLabel(item);
      const value = document.createElement("span");
      value.textContent = formatPrice(item.price_egp);
      line.append(label, value);
      lines.append(line);
    });
    const deliveryLine = document.createElement("div");
    deliveryLine.className = "chat-bill-line";
    const deliveryLabel = document.createElement("span");
    deliveryLabel.textContent = t("deliveryTime");
    const deliveryValue = document.createElement("span");
    deliveryValue.textContent = chatState.deliveryMode === "scheduled"
      ? formatDeliveryTime(chatState.deliveryAt)
      : t("immediateLabel");
    deliveryLine.append(deliveryLabel, deliveryValue);
    lines.append(deliveryLine);

    const totals = document.createElement("div");
    totals.className = "chat-bill-totals";
    [
      [t("subtotal"), formatPrice(subtotal), false],
      [t("delivery"), formatPrice(deliveryFee), false],
      [t("total"), formatPrice(subtotal + deliveryFee), true]
    ].forEach(([labelText, valueText, grandTotal]) => {
      const line = document.createElement("div");
      line.className = `chat-bill-total${grandTotal ? " is-grand" : ""}`;
      const label = document.createElement("span");
      label.textContent = labelText;
      const value = document.createElement("span");
      value.textContent = valueText;
      line.append(label, value);
      totals.append(line);
    });
    bill.append(title, lines, totals);
    elements.messages.append(bill);
    scrollMessagesToBottom();
  }

  function localDateTimeValue(date) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
  }

  function formatDeliveryTime(value) {
    return new Intl.DateTimeFormat(chatState.language === "ar" ? "ar-EG" : "en-EG", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(value));
  }

  function appendSchedulePicker() {
    const form = document.createElement("form");
    form.className = "chat-schedule-card";
    const label = document.createElement("label");
    label.textContent = t("scheduleLabel");
    const picker = document.createElement("input");
    picker.type = "datetime-local";
    picker.lang = chatState.language;
    picker.required = true;
    picker.min = localDateTimeValue(new Date(Date.now() + 5 * 60 * 1000));
    const hint = document.createElement("p");
    hint.textContent = t("scheduleHint");
    const confirm = document.createElement("button");
    confirm.className = "chat-add-button";
    confirm.type = "submit";
    confirm.textContent = t("scheduleConfirm");
    form.append(label, picker, hint, confirm);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const selectedTime = new Date(picker.value);
      if (!picker.value || !Number.isFinite(selectedTime.getTime()) || selectedTime.getTime() <= Date.now()) {
        void botReply(t("scheduleInvalid"), []);
        return;
      }
      confirm.disabled = true;
      chatState.deliveryMode = "scheduled";
      chatState.deliveryAt = selectedTime.toISOString();
      chatState.currentStep = "complete";
      appendMessage("user", formatDeliveryTime(chatState.deliveryAt));
      void completeCheckout();
    });
    elements.messages.append(form);
    scrollMessagesToBottom();
    picker.focus();
  }

  async function beginCheckout() {
    if (!chatState.cart.length) {
      await botReply(t("checkoutEmpty"), suggestionsForStep());
      return;
    }
    chatState.deliveryMode = null;
    chatState.deliveryAt = null;
    chatState.currentStep = "address";
    await botReply(t("addressPrompt"), []);
  }

  async function finishCheckout(address) {
    if (address.trim().length < 8) {
      await botReply(t("addressInvalid"), []);
      return;
    }
    chatState.deliveryAddress = address.trim();
    chatState.currentStep = "delivery_method";
    await botReply(t("deliveryChoicePrompt"), deliveryOptions());
  }

  async function completeCheckout() {
    appendBill();
    if (chatState.deliveryMode === "scheduled") {
      await botReply(t("scheduleConfirmation", {
        time: formatDeliveryTime(chatState.deliveryAt)
      }), [actionOption("start")]);
      return;
    }
    await botReply(t("searching"), []);
    await delay(3000);
    await botReply(t("driverFound"), [actionOption("start")]);
  }

  // Advance the small state machine from button selections or free-form messages.
  async function processInput(rawInput, visibleText) {
    if (chatState.busy) return;
    const input = String(rawInput).trim();
    if (!input) return;
    appendMessage("user", visibleText || input);

    if (input === "__start_over") {
      chatState.currentStep = "brand";
      chatState.selectedBrand = null;
      chatState.selectedModel = null;
      chatState.selectedYear = null;
      chatState.selectedRegion = null;
      chatState.deliveryAddress = "";
      chatState.deliveryMode = null;
      chatState.deliveryAt = null;
      chatState.cart = [];
      updateCartCount();
      await botReply(t("newOrder"), suggestionsForStep());
      return;
    }
    if (input === "__shop_more" || input === "__continue") {
      chatState.currentStep = "region";
      await botReply(t("chooseRegion"), optionsForRegions());
      return;
    }
    if (input === "__checkout" ||
        (isCheckoutRequest(input) && !["delivery_method", "delivery_time"].includes(chatState.currentStep))) {
      await beginCheckout();
      return;
    }
    if (chatState.currentStep === "address") {
      await finishCheckout(input);
      return;
    }
    if (chatState.currentStep === "delivery_method") {
      const deliveryChoice = normalize(input);
      if (input === "__deliver_now" ||
          ["now", "immediately", "deliver now", "deliver immediately", "as soon as possible", "الآن", "حالا", "فوري"].includes(deliveryChoice)) {
        chatState.deliveryMode = "immediate";
        chatState.deliveryAt = null;
        chatState.currentStep = "complete";
        await completeCheckout();
        return;
      }
      if (input === "__schedule_delivery" ||
          ["later", "schedule", "schedule delivery", "choose delivery time", "وقت محدد", "اختيار موعد للتوصيل", "لاحقا"].includes(deliveryChoice)) {
        chatState.currentStep = "delivery_time";
        await botReply(t("schedulePrompt"), []);
        appendSchedulePicker();
        return;
      }
      await botReply(t("notUnderstood"), deliveryOptions());
      return;
    }
    if (chatState.currentStep === "delivery_time") {
      await botReply(t("scheduleUsePicker"), []);
      return;
    }

    if (chatState.currentStep === "brand") {
      const match = findOption(input, optionsForBrands());
      if (!match) {
        await botReply(t("notUnderstood"), suggestionsForStep());
        return;
      }
      chatState.selectedBrand = match.value;
      chatState.currentStep = "model";
      await botReply(t("chooseModel"), suggestionsForStep());
      return;
    }

    if (chatState.currentStep === "model") {
      const match = findOption(input, optionsForModels());
      if (!match) {
        await botReply(t("notUnderstood"), suggestionsForStep());
        return;
      }
      chatState.selectedModel = match.value;
      chatState.currentStep = "year";
      await botReply(t("chooseYear"), suggestionsForStep());
      return;
    }

    if (chatState.currentStep === "year") {
      const match = findOption(input, optionsForYears());
      if (!match) {
        await botReply(t("notUnderstood"), suggestionsForStep());
        return;
      }
      chatState.selectedYear = match.value;
      chatState.currentStep = "region";
      await botReply(t("chooseRegion"), suggestionsForStep());
      return;
    }

    if (chatState.currentStep === "region" || chatState.currentStep === "parts") {
      const match = findOption(input, optionsForRegions());
      if (!match) {
        await botReply(t("notUnderstood"), suggestionsForStep());
        return;
      }
      chatState.selectedRegion = match.value;
      await showParts();
      return;
    }

    if (chatState.currentStep === "complete") {
      await botReply(t("notUnderstood"), suggestionsForStep());
      return;
    }
    await botReply(t("notUnderstood"), suggestionsForStep());
  }

  function openChat() {
    elements.window.hidden = false;
    elements.launcher.setAttribute("aria-expanded", "true");
    elements.input.focus();
    scrollMessagesToBottom();
  }

  function closeChat() {
    elements.window.hidden = true;
    elements.launcher.setAttribute("aria-expanded", "false");
    elements.launcher.focus();
  }

  function addPagePartToCart(event) {
    const part = event.detail;
    if (!part || !Number.isFinite(Number(part.price_egp)) ||
        !String(part.part_name || "").trim() ||
        /out of stock|unavailable|غير متوفر/i.test(String(part.stock_status || ""))) {
      return;
    }
    if (!chatState.initialized) initialize();
    openChat();
    const cartPart = { ...part, price_egp: Number(part.price_egp) };
    if (chatState.busy) {
      chatState.cart.push(cartPart);
      updateCartCount();
      appendMessage("bot", t("cartAdded", {
        part: formatPartLabel(cartPart),
        count: chatState.cart.length
      }));
      return;
    }
    void addToCart(cartPart, null);
  }

  function applyLanguage() {
    chatState.language = app.getLanguage();
    currencyFormatter = makeCurrencyFormatter(chatState.language);
    elements.window.lang = chatState.language;
    elements.window.dir = chatState.language === "ar" ? "rtl" : "ltr";
    elements.launcherLabel.textContent = t("open");
    elements.launcher.setAttribute("aria-label", t("open"));
    elements.close.setAttribute("aria-label", t("close"));
    elements.online.textContent = t("online");
    elements.demoNote.textContent = t("demoNote");
    elements.cart.setAttribute("aria-label", `${t("cart")} (${chatState.cart.length})`);
    elements.suggestions.setAttribute("aria-label", t("suggestions"));
    elements.inputLabel.textContent = t("input");
    elements.input.placeholder = t("placeholder");
    elements.send.setAttribute("aria-label", t("send"));
    if (chatState.initialized && !chatState.busy) renderSuggestions(suggestionsForStep());
  }

  // Wait for the catalogue loader before showing brand suggestions.
  function initialize() {
    if (chatState.initialized) return;
    chatState.rows = app.getRows();
    if (!chatState.rows.length) return;
    chatState.initialized = true;
    elements.input.disabled = false;
    elements.send.disabled = false;
    updateCartCount();
    const brands = optionsForBrands();
    if (!brands.length) {
      appendMessage("bot", t("fallbackBrand"));
      return;
    }
    void botReply(t("welcome"), brands);
  }

  elements.launcher.addEventListener("click", openChat);
  elements.close.addEventListener("click", closeChat);
  elements.cart.addEventListener("click", () => void viewCart());
  window.addEventListener("partpilot:add-to-cart", addPagePartToCart);
  window.addEventListener("partpilot:open-cart", () => {
    openChat();
    void viewCart();
  });
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (chatState.busy) return;
    const value = elements.input.value.trim();
    if (!value) return;
    elements.input.value = "";
    void processInput(value);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.window.hidden) closeChat();
  });
  window.addEventListener("partpilot:language-changed", applyLanguage);
  window.addEventListener("partpilot:catalogue-ready", initialize, { once: true });

  applyLanguage();
  initialize();
})();
