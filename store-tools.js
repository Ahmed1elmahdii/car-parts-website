/* Browser-local wishlist, catalogue search, part requests, demo tracking, and garage lookup. */
(() => {
  "use strict";

  const app = window.partPilotApp;
  if (!app) throw new Error("The PartPilot catalogue API is unavailable.");

  const elements = {
    overlay: document.getElementById("store-tools-overlay"),
    panel: document.querySelector(".store-tools-panel"),
    title: document.getElementById("store-tools-title"),
    eyebrow: document.getElementById("store-tools-eyebrow"),
    close: document.getElementById("store-tools-close"),
    content: document.getElementById("store-tools-content"),
    feedback: document.getElementById("store-tools-feedback"),
    wishlist: document.getElementById("page-wishlist"),
    wishlistCount: document.getElementById("page-wishlist-count"),
    menu: document.getElementById("store-tools-menu")
  };
  const STORAGE_KEYS = {
    wishlist: "partpilot-wishlist-v1",
    requests: "partpilot-part-requests-v1",
    orders: "partpilot-demo-orders-v1"
  };
  const copy = {
    en: {
      eyebrow: "Local demo tools",
      title: {
        wishlist: "Your wishlist",
        search: "Find a part",
        request: "Request an unavailable part",
        track: "Demo order tracking",
        garage: "Find a nearby garage"
      },
      close: "Close shopping tools",
      wishlistCount: "Wishlist ({count})",
      addWishlist: "Add to wishlist",
      removeWishlist: "Remove from wishlist",
      emptyWishlist: "Your wishlist is empty. Save a part from the catalogue or assistant.",
      searchLabel: "Part number, source code, part name, or car",
      searchPlaceholder: "For example: PRT-001 or air filter",
      searchNote: "Browse the photos to identify a part visually, or search its number. Photos do not use AI; confirm model and fitment before ordering.",
      photoGallery: "Browse parts by photo",
      viewMatches: "View catalogue matches",
      searchPrompt: "Enter a part number or choose a photo above.",
      noMatches: "No catalogue matches. Try another part number or name.",
      matches: "{count} matching vehicle/part entries",
      addCart: "Add to cart",
      addedCart: "Added to cart",
      localNotice: "Local prototype only. This information stays in this browser and is not sent to a supplier.",
      requestName: "Part name or description",
      requestNumber: "Part number (optional)",
      requestVehicle: "Car make, model, and year",
      requestNotes: "Notes (optional)",
      requestPhoto: "Attach a reference photo (optional)",
      photoLimit: "Choose an image no larger than 5 MB. It will only be previewed; it is not uploaded or saved.",
      saveRequest: "Save request on this device",
      requestSaved: "Request {id} was saved on this device only. No supplier or shop received it.",
      requestRequired: "Enter the part and vehicle details.",
      requestPhotoError: "Choose an image file smaller than 5 MB.",
      trackLabel: "Demo order reference",
      trackPlaceholder: "For example: DEMO-...",
      trackSearch: "Look up local demo record",
      trackNotFound: "No matching demo record was found in this browser.",
      trackFound: "Local demo record",
      trackStatus: "Saved locally — this is not a real order and no delivery or payment can be tracked.",
      orderDate: "Created",
      orderItems: "Items",
      orderTotal: "Demo total",
      paymentLabel: "Demo payment choice",
      garageArea: "Town, district, or area",
      garagePlaceholder: "For example: Nasr City, Cairo",
      garageSearch: "Prepare Google Maps search",
      garageLink: "Open nearby garage results in Google Maps",
      garageNote: "This opens an external Maps search. Results and distance are provided by Google Maps, not verified by this demo.",
      storageError: "Browser storage is unavailable or could not be read. No changes were saved.",
      invalidData: "Saved browser data was invalid and has been cleared.",
      required: "This field is required."
    },
    ar: {
      eyebrow: "أدوات تجريبية محلية",
      title: {
        wishlist: "قائمة أمنياتك",
        search: "ابحث عن قطعة",
        request: "اطلب قطعة غير متوفرة",
        track: "تتبّع طلب تجريبي",
        garage: "ابحث عن مركز صيانة قريب"
      },
      close: "إغلاق أدوات التسوق",
      wishlistCount: "قائمة الأمنيات ({count})",
      addWishlist: "أضف إلى قائمة الأمنيات",
      removeWishlist: "احذف من قائمة الأمنيات",
      emptyWishlist: "قائمة الأمنيات فارغة. احفظ قطعة من الكتالوج أو المساعد.",
      searchLabel: "رقم القطعة أو كود المصدر أو اسم القطعة أو السيارة",
      searchPlaceholder: "مثال: PRT-001 أو فلتر هواء",
      searchNote: "تصفّح الصور للتعرّف على القطعة بصريًا أو ابحث برقمها. لا تستخدم الصور ذكاءً اصطناعيًا؛ تأكد من موديل السيارة والتوافق قبل الطلب.",
      photoGallery: "تصفّح القطع بالصور",
      viewMatches: "عرض القطع المطابقة في الكتالوج",
      searchPrompt: "أدخل رقم القطعة أو اختر صورة أعلاه.",
      noMatches: "لم يتم العثور على نتائج. جرّب رقمًا أو اسمًا آخر.",
      matches: "{count} نتيجة لسيارة وقطعة",
      addCart: "أضف إلى السلة",
      addedCart: "تمت الإضافة إلى السلة",
      localNotice: "نسخة تجريبية محلية فقط. تبقى هذه البيانات في هذا المتصفح ولا تُرسل إلى أي مورد.",
      requestName: "اسم القطعة أو وصفها",
      requestNumber: "رقم القطعة (اختياري)",
      requestVehicle: "ماركة السيارة وموديلها وسنة الصنع",
      requestNotes: "ملاحظات (اختياري)",
      requestPhoto: "أرفق صورة توضيحية (اختياري)",
      photoLimit: "اختر صورة لا يتجاوز حجمها 5 ميجابايت. ستظهر للمعاينة فقط ولن يتم رفعها أو حفظها.",
      saveRequest: "احفظ الطلب على هذا الجهاز",
      requestSaved: "تم حفظ الطلب {id} على هذا الجهاز فقط. لم يستلمه أي مورد أو متجر.",
      requestRequired: "أدخل تفاصيل القطعة والسيارة.",
      requestPhotoError: "اختر ملف صورة يقل حجمه عن 5 ميجابايت.",
      trackLabel: "رقم الطلب التجريبي",
      trackPlaceholder: "مثال: DEMO-...",
      trackSearch: "ابحث في السجلات التجريبية المحلية",
      trackNotFound: "لم يتم العثور على سجل مطابق في هذا المتصفح.",
      trackFound: "سجل تجريبي محلي",
      trackStatus: "محفوظ محليًا — ليس طلبًا حقيقيًا ولا يمكن تتبّع التوصيل أو الدفع.",
      orderDate: "تاريخ الإنشاء",
      orderItems: "القطع",
      orderTotal: "إجمالي تجريبي",
      paymentLabel: "طريقة الدفع التجريبية",
      garageArea: "المدينة أو الحي أو المنطقة",
      garagePlaceholder: "مثال: مدينة نصر، القاهرة",
      garageSearch: "إعداد بحث خرائط Google",
      garageLink: "افتح نتائج مراكز الصيانة القريبة في خرائط Google",
      garageNote: "يفتح هذا البحث في خرائط Google. يعرض Google النتائج والمسافات، ولم يتم التحقق منها بواسطة هذا الموقع.",
      storageError: "تعذر استخدام مساحة التخزين في المتصفح أو قراءة بياناتها. لم يتم حفظ أي تغيير.",
      invalidData: "كانت البيانات المحفوظة في المتصفح غير صالحة وتم حذفها.",
      required: "هذا الحقل مطلوب."
    }
  };

  let language = app.getLanguage();
  let activeMode = "";
  let previousFocus = null;
  let previousBodyOverflow = "";
  let searchQuery = "";
  let trackQuery = "";
  let photoPreviewUrl = "";
  const wishlistButtonParts = new Map();
  const boundWishlistButtons = new WeakSet();

  function t(key, values) {
    let message = copy[language][key] || copy.en[key] || key;
    Object.entries(values || {}).forEach(([name, value]) => {
      message = message.replaceAll(`{${name}}`, String(value));
    });
    return message;
  }

  function localizedTitle(mode) {
    return copy[language].title[mode] || copy.en.title[mode] || "";
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(text, className, action) {
    const node = element("button", `button ${className || "button-outline"}`, text);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function setFeedback(message, isError) {
    elements.feedback.textContent = message || "";
    elements.feedback.hidden = !message;
    elements.feedback.classList.toggle("is-error", Boolean(isError));
  }

  function reportStorageError(error) {
    console.error("PartPilot local storage operation failed.", error);
    setFeedback(t("storageError"), true);
  }

  function readRecords(key) {
    const stored = localStorage.getItem(key);
    if (!stored) return [];
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    } catch (error) {
      console.warn(`Could not read saved PartPilot records for ${key}.`, error);
    }
    localStorage.removeItem(key);
    setFeedback(t("invalidData"), true);
    return [];
  }

  function writeRecords(key, records) {
    localStorage.setItem(key, JSON.stringify(records));
  }

  function wishlistKey(part) {
    return [
      part.source_part_number || part.part_number || part.part_name,
      part.brand,
      part.model,
      part.year_from,
      part.year_to
    ].join("|").toLocaleLowerCase();
  }

  function getWishlist() {
    return readRecords(STORAGE_KEYS.wishlist);
  }

  function isWishlisted(part) {
    try {
      const key = wishlistKey(part);
      return getWishlist().some((saved) => wishlistKey(saved) === key);
    } catch (error) {
      reportStorageError(error);
      return false;
    }
  }

  function updateWishlistButton(buttonNode, part) {
    const saved = isWishlisted(part);
    const label = t(saved ? "removeWishlist" : "addWishlist");
    const icon = element("span", "store-wishlist-icon", saved ? "♥" : "♡");
    icon.setAttribute("aria-hidden", "true");
    buttonNode.replaceChildren(icon, element("span", "store-wishlist-label", label));
    buttonNode.setAttribute("aria-pressed", String(saved));
    buttonNode.setAttribute("aria-label", label);
    buttonNode.title = label;
    buttonNode.classList.toggle("is-saved", saved);
  }

  function updateWishlistCount() {
    try {
      const count = getWishlist().length;
      elements.wishlistCount.textContent = String(count);
      elements.wishlist.setAttribute("aria-label", t("wishlistCount", { count }));
    } catch (error) {
      reportStorageError(error);
      elements.wishlistCount.textContent = "!";
    }
  }

  function refreshWishlistButtons() {
    wishlistButtonParts.forEach((part, buttonNode) => {
      if (!buttonNode.isConnected) {
        wishlistButtonParts.delete(buttonNode);
        return;
      }
      updateWishlistButton(buttonNode, part);
    });
    updateWishlistCount();
  }

  function toggleWishlist(part) {
    try {
      const key = wishlistKey(part);
      const wishlist = getWishlist();
      const index = wishlist.findIndex((saved) => wishlistKey(saved) === key);
      if (index >= 0) wishlist.splice(index, 1);
      else wishlist.push({ ...part, saved_at: new Date().toISOString() });
      writeRecords(STORAGE_KEYS.wishlist, wishlist);
      refreshWishlistButtons();
      window.dispatchEvent(new Event("partpilot:wishlist-updated"));
      if (activeMode === "wishlist") renderWishlist();
      return index < 0;
    } catch (error) {
      reportStorageError(error);
      return false;
    }
  }

  function bindWishlistButton(buttonNode, part) {
    buttonNode.classList.add("store-wishlist-button");
    wishlistButtonParts.set(buttonNode, part);
    updateWishlistButton(buttonNode, part);
    if (boundWishlistButtons.has(buttonNode)) return;
    boundWishlistButtons.add(buttonNode);
    buttonNode.addEventListener("click", () => toggleWishlist(part));
  }

  function createWishlistButton(part) {
    const buttonNode = element("button", "store-wishlist-button", "♡");
    buttonNode.type = "button";
    bindWishlistButton(buttonNode, part);
    return buttonNode;
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);
  }

  function formatDate(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-EG", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(date);
  }

  function createRecordId(prefix) {
    const random = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${random}`;
  }

  function saveDemoOrder(order) {
    if (!Array.isArray(order.items) || !order.items.length || !Number.isFinite(Number(order.total))) {
      throw new Error("A demo order must include items and a valid total.");
    }
    const orders = readRecords(STORAGE_KEYS.orders);
    const id = createRecordId("DEMO");
    orders.push({
      id,
      created_at: new Date().toISOString(),
      total: Number(order.total),
      payment_method: String(order.paymentMethod || ""),
      delivery_mode: String(order.deliveryMode || ""),
      items: order.items.map((item) => ({
        part_name: String(item.part_name || ""),
        part_number: String(item.part_number || ""),
        brand: String(item.brand || ""),
        model: String(item.model || ""),
        price_egp: Number(item.price_egp) || 0,
        unit: String(item.unit || "")
      }))
    });
    writeRecords(STORAGE_KEYS.orders, orders);
    return id;
  }

  function addToCart(part, buttonNode) {
    if (/out of stock|unavailable|غير متوفر/i.test(String(part.stock_status || ""))) return;
    window.dispatchEvent(new CustomEvent("partpilot:add-to-cart", { detail: part }));
    if (buttonNode) {
      buttonNode.textContent = t("addedCart");
      buttonNode.disabled = true;
    }
  }

  function normalizeSearch(value) {
    return String(value || "").trim().toLocaleLowerCase()
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/\s+/g, " ");
  }

  function catalogueGroups() {
    const groups = new Map();
    app.getRows().forEach((part) => {
      const key = [
        part.source_part_number || part.part_number,
        part.brand,
        part.model,
        part.year_from,
        part.year_to,
        part.part_name
      ].join("|");
      if (!groups.has(key)) groups.set(key, { part, offers: [] });
      groups.get(key).offers.push(part);
    });
    return [...groups.values()].map((group) => ({
      ...group,
      offers: group.offers.sort((left, right) => left.price_egp - right.price_egp)
    }));
  }

  function appendPartImage(parent, part, className) {
    if (!part.image_path) return;
    const image = element("img", className);
    image.src = part.image_path;
    image.alt = part.part_name;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => image.remove(), { once: true });
    parent.append(image);
  }

  function renderWishlist() {
    elements.content.replaceChildren();
    const wishlist = getWishlist();
    if (!wishlist.length) {
      elements.content.append(element("p", "store-empty", t("emptyWishlist")));
      return;
    }
    const list = element("div", "store-result-list");
    wishlist.forEach((part) => {
      const card = element("article", "store-result-card");
      appendPartImage(card, part, "store-result-image");
      const details = element("div", "store-result-details");
      details.append(
        element("h3", "store-result-title", part.part_name),
        element("p", "store-result-meta", `${part.brand} · ${part.model} · ${part.year_from}–${part.year_to}`),
        element("p", "store-result-meta", part.source_part_number || part.part_number),
        element("p", "store-result-price", formatCurrency(part.price_egp))
      );
      const actions = element("div", "store-result-actions");
      const addButton = button(t("addCart"), "button-primary", () => addToCart(part, addButton));
      const removeButton = button(t("removeWishlist"), "button-outline", () => toggleWishlist(part));
      actions.append(addButton, removeButton);
      details.append(actions);
      card.append(details);
      list.append(card);
    });
    elements.content.append(list);
  }

  function renderSearchResults(container) {
    container.replaceChildren();
    const query = normalizeSearch(searchQuery);
    if (!query) {
      container.append(element("p", "store-note", t("searchPrompt")));
      const galleryHeading = element("h3", "store-section-title", t("photoGallery"));
      const gallery = element("div", "store-photo-gallery");
      const categories = new Map();
      app.getRows().forEach((part) => {
        if (part.image_path && !categories.has(part.part_name)) categories.set(part.part_name, part);
      });
      categories.forEach((part) => {
        const card = element("article", "store-photo-card");
        appendPartImage(card, part, "store-photo-image");
        card.append(element("h4", "store-result-title", part.part_name));
        const matchesButton = button(t("viewMatches"), "button-outline", () => {
          searchQuery = part.part_name;
          const input = elements.content.querySelector("#store-search-input");
          if (input) input.value = searchQuery;
          renderSearchResults(container);
        });
        card.append(matchesButton);
        gallery.append(card);
      });
      container.append(galleryHeading, gallery);
      return;
    }

    const matches = catalogueGroups().filter(({ part, offers }) => {
      const searchable = [
        part.part_name, part.part_number, part.source_part_number,
        part.brand, part.model, ...offers.map((offer) => offer.part_number)
      ].map(normalizeSearch).join(" ");
      return searchable.includes(query);
    });
    if (!matches.length) {
      container.append(element("p", "store-empty", t("noMatches")));
      return;
    }
    container.append(element("p", "store-result-count", t("matches", { count: matches.length })));
    const list = element("div", "store-result-list");
    matches.forEach(({ part, offers }) => {
      const card = element("article", "store-result-card");
      appendPartImage(card, part, "store-result-image");
      const details = element("div", "store-result-details");
      const titleRow = element("div", "store-result-title-row");
      titleRow.append(element("h3", "store-result-title", part.part_name), createWishlistButton(part));
      details.append(
        titleRow,
        element("p", "store-result-meta", `${part.brand} · ${part.model} · ${part.year_from}–${part.year_to}`),
        element("p", "store-result-meta", `${part.source_part_number || part.part_number} · ${part.unit || ""}`)
      );
      if (part.description) details.append(element("p", "store-result-description", part.description));
      const offerList = element("div", "store-offer-list");
      offers.forEach((offer) => {
        const offerRow = element("div", "store-offer-row");
        offerRow.append(
          element("span", "store-result-meta", `${offer.price_tier || ""} · ${formatCurrency(offer.price_egp)}`)
        );
        const stockUnavailable = /out of stock|unavailable|غير متوفر/i.test(String(offer.stock_status || ""));
        const addButton = button(t("addCart"), "button-primary", () => addToCart(offer, addButton));
        addButton.disabled = stockUnavailable;
        offerRow.append(addButton);
        offerList.append(offerRow);
      });
      details.append(offerList);
      card.append(details);
      list.append(card);
    });
    container.append(list);
  }

  function renderSearch() {
    elements.content.replaceChildren();
    const label = element("label", "store-field");
    label.append(element("span", "", t("searchLabel")));
    const input = element("input", "store-input");
    input.id = "store-search-input";
    input.type = "search";
    input.autocomplete = "off";
    input.placeholder = t("searchPlaceholder");
    input.value = searchQuery;
    label.append(input);
    const results = element("div", "store-search-results");
    input.addEventListener("input", () => {
      searchQuery = input.value;
      renderSearchResults(results);
    });
    elements.content.append(label, element("p", "store-note", t("searchNote")), results);
    renderSearchResults(results);
  }

  function renderRequest() {
    elements.content.replaceChildren();
    const form = element("form", "store-form");
    const partName = addField(form, "requestName", "partName", "text", true);
    addField(form, "requestNumber", "partNumber", "text", false);
    addField(form, "requestVehicle", "vehicle", "text", true);
    addField(form, "requestNotes", "notes", "textarea", false);
    const photoLabel = element("label", "store-field");
    photoLabel.append(element("span", "", t("requestPhoto")));
    const photo = element("input", "store-input");
    photo.type = "file";
    photo.name = "photo";
    photo.accept = "image/*";
    const preview = element("div", "store-photo-preview");
    const hint = element("small", "store-field-hint", t("photoLimit"));
    photoLabel.append(photo, hint, preview);
    form.append(photoLabel);
    photo.addEventListener("change", () => {
      preview.replaceChildren();
      const file = photo.files && photo.files[0];
      photo.setCustomValidity("");
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
        photoPreviewUrl = "";
      }
      if (!file) return;
      if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
        photo.setCustomValidity(t("requestPhotoError"));
        photo.reportValidity();
        photo.value = "";
        return;
      }
      photo.setCustomValidity("");
      const image = element("img", "store-request-preview");
      photoPreviewUrl = URL.createObjectURL(file);
      image.src = photoPreviewUrl;
      image.alt = file.name;
      preview.append(image, element("span", "store-field-hint", file.name));
    });
    const submit = button(t("saveRequest"), "button-primary", () => {});
    submit.type = "submit";
    form.append(submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const file = photo.files && photo.files[0];
      if (file && (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024)) {
        photo.setCustomValidity(t("requestPhotoError"));
        photo.reportValidity();
        return;
      }
      const request = {
        id: createRecordId("REQ"),
        created_at: new Date().toISOString(),
        part_name: partName.value.trim(),
        part_number: form.elements.partNumber.value.trim(),
        vehicle: form.elements.vehicle.value.trim(),
        notes: form.elements.notes.value.trim(),
        photo_name: file ? file.name : ""
      };
      try {
        const requests = readRecords(STORAGE_KEYS.requests);
        requests.push(request);
        writeRecords(STORAGE_KEYS.requests, requests);
        elements.content.replaceChildren(element("p", "store-success", t("requestSaved", { id: request.id })));
      } catch (error) {
        reportStorageError(error);
      }
    });
    elements.content.append(form, element("p", "store-note", t("localNotice")));
  }

  function addField(form, labelKey, name, type, required) {
    const label = element("label", "store-field");
    label.append(element("span", "", t(labelKey)));
    const field = type === "textarea" ? element("textarea", "store-input") : element("input", "store-input");
    field.name = name;
    if (type !== "textarea") field.type = type;
    field.required = required;
    if (type === "textarea") field.rows = 3;
    if (required) field.setAttribute("aria-required", "true");
    label.append(field);
    form.append(label);
    return field;
  }

  function renderTracking(orderId) {
    elements.content.replaceChildren();
    const form = element("form", "store-form store-tracking-form");
    const label = element("label", "store-field");
    label.append(element("span", "", t("trackLabel")));
    const input = element("input", "store-input");
    input.name = "orderId";
    input.type = "text";
    input.autocomplete = "off";
    input.placeholder = t("trackPlaceholder");
    input.required = true;
    input.value = orderId || trackQuery;
    label.append(input);
    const submit = button(t("trackSearch"), "button-primary", () => {});
    submit.type = "submit";
    form.append(label, submit);
    const results = element("div", "store-tracking-result");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      trackQuery = input.value.trim();
      try {
        const order = readRecords(STORAGE_KEYS.orders)
          .find((record) => String(record.id).toLocaleLowerCase() === trackQuery.toLocaleLowerCase());
        renderTrackingResult(results, order);
      } catch (error) {
        reportStorageError(error);
      }
    });
    elements.content.append(form, results, element("p", "store-note", t("trackStatus")));
    if (orderId) {
      try {
        const order = readRecords(STORAGE_KEYS.orders)
          .find((record) => String(record.id).toLocaleLowerCase() === orderId.toLocaleLowerCase());
        renderTrackingResult(results, order);
      } catch (error) {
        reportStorageError(error);
      }
    }
  }

  function renderTrackingResult(container, order) {
    container.replaceChildren();
    if (!order) {
      container.append(element("p", "store-empty", t("trackNotFound")));
      return;
    }
    const card = element("article", "store-tracking-card");
    card.append(
      element("h3", "store-result-title", `${t("trackFound")}: ${order.id}`),
      element("p", "store-result-meta", `${t("orderDate")}: ${formatDate(order.created_at)}`),
      element("p", "store-result-meta", `${t("orderItems")}: ${(order.items || []).map((item) => item.part_name).join("، ")}`),
      element("p", "store-result-meta", `${t("orderTotal")}: ${formatCurrency(order.total)}`),
      element("p", "store-result-meta", `${t("paymentLabel")}: ${order.payment_method || ""}`),
      element("p", "store-local-warning", t("trackStatus"))
    );
    container.append(card);
  }

  function renderGarage() {
    elements.content.replaceChildren();
    const form = element("form", "store-form");
    const label = element("label", "store-field");
    label.append(element("span", "", t("garageArea")));
    const input = element("input", "store-input");
    input.name = "area";
    input.type = "text";
    input.autocomplete = "address-level2";
    input.placeholder = t("garagePlaceholder");
    input.required = true;
    label.append(input);
    const submit = button(t("garageSearch"), "button-primary", () => {});
    submit.type = "submit";
    const link = element("a", "button button-outline store-map-link", t("garageLink"));
    link.hidden = true;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    form.append(label, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const query = `${input.value.trim()} car repair garage`;
      link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
      link.hidden = false;
      link.focus();
    });
    elements.content.append(form, link, element("p", "store-note", t("garageNote")));
  }

  function renderActiveMode(options) {
    elements.title.textContent = localizedTitle(activeMode);
    elements.eyebrow.textContent = t("eyebrow");
    elements.close.setAttribute("aria-label", t("close"));
    if (activeMode === "wishlist") renderWishlist();
    else if (activeMode === "search") renderSearch();
    else if (activeMode === "request") renderRequest();
    else if (activeMode === "track") renderTracking(options && options.orderId);
    else if (activeMode === "garage") renderGarage();
  }

  function openTools(mode, options) {
    activeMode = mode;
    searchQuery = mode === "search" ? searchQuery : "";
    if (mode === "track" && options && options.orderId) trackQuery = options.orderId;
    setFeedback("", false);
    previousFocus = document.activeElement;
    previousBodyOverflow = document.body.style.overflow;
    if (elements.menu) elements.menu.open = false;
    elements.overlay.hidden = false;
    document.body.style.overflow = "hidden";
    try {
      renderActiveMode(options);
    } catch (error) {
      reportStorageError(error);
      elements.content.replaceChildren(element("p", "store-empty", t("storageError")));
    }
    const firstField = elements.content.querySelector("input, textarea, button, a[href]");
    (firstField || elements.close).focus();
  }

  function closeTools() {
    elements.overlay.hidden = true;
    document.body.style.overflow = previousBodyOverflow;
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
      photoPreviewUrl = "";
    }
    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  }

  elements.close.addEventListener("click", closeTools);
  elements.wishlist.addEventListener("click", () => openTools("wishlist"));
  elements.overlay.addEventListener("click", (event) => {
    if (event.target === elements.overlay) closeTools();
  });
  elements.overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeTools();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...elements.overlay.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
    )].filter((node) => !node.hidden && node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  document.querySelectorAll("[data-tool-open]").forEach((buttonNode) => {
    buttonNode.addEventListener("click", () => openTools(buttonNode.dataset.toolOpen));
  });
  window.addEventListener("partpilot:open-tracking", (event) => {
    openTools("track", { orderId: event.detail && event.detail.orderId });
  });
  window.addEventListener("partpilot:language-changed", () => {
    language = app.getLanguage();
    refreshWishlistButtons();
    if (!elements.overlay.hidden) renderActiveMode(activeMode === "track" ? { orderId: trackQuery } : undefined);
  });
  window.addEventListener("partpilot:wishlist-updated", refreshWishlistButtons);
  updateWishlistCount();

  window.partPilotTools = Object.freeze({
    bindWishlistButton,
    createWishlistButton,
    getWishlist,
    isWishlisted,
    saveDemoOrder,
    toggleWishlist
  });
})();
