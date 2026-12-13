/* Demo-only checkout shared by the parts finder and the optional assistant. */
(() => {
  "use strict";

  const app = window.partPilotApp;
  const cart = window.partPilotCart;
  if (!app || !cart) throw new Error("The PartPilot cart is unavailable.");

  const elements = {
    overlay: document.getElementById("checkout-overlay"),
    close: document.getElementById("checkout-close"),
    cancel: document.getElementById("checkout-cancel"),
    form: document.getElementById("checkout-form"),
    submit: document.getElementById("checkout-submit"),
    scheduleField: document.getElementById("checkout-schedule-field"),
    deliveryAt: document.getElementById("checkout-delivery-at"),
    items: document.getElementById("checkout-items"),
    empty: document.getElementById("checkout-empty"),
    subtotal: document.getElementById("checkout-subtotal"),
    deliveryFee: document.getElementById("checkout-delivery-fee"),
    total: document.getElementById("checkout-total"),
    confirmation: document.getElementById("checkout-confirmation"),
    confirmationPayment: document.getElementById("checkout-confirmation-payment"),
    confirmationOrder: document.getElementById("checkout-confirmation-order"),
    trackOrder: document.getElementById("checkout-track-order"),
    storageError: document.getElementById("checkout-storage-error"),
    done: document.getElementById("checkout-done")
  };

  const DELIVERY_FEE = 50;
  const copy = {
    en: {
      demoLabel: "Demo checkout",
      title: "Complete your order",
      demoNote: "Demo only. No order will be sent, no payment will be taken, and your address will not be saved.",
      close: "Close checkout",
      closeMark: "×",
      contactHeading: "Contact and delivery",
      fullName: "Full name",
      phone: "Mobile number",
      governorate: "Governorate",
      area: "Area or district",
      address: "Street, building and apartment",
      directions: "Delivery directions (optional)",
      paymentHeading: "Payment method",
      paymob: "Paymob online payment",
      paymobNote: "Demo preview only — no card details or payment are collected.",
      cashOnDelivery: "Cash on delivery",
      cashNote: "Demo selection only — no order is submitted.",
      deliveryHeading: "Delivery time",
      deliverSoon: "As soon as possible",
      schedule: "Choose a delivery time",
      scheduleLabel: "Preferred date and time",
      scheduleHint: "Choose a future time in your device’s local time zone.",
      cancel: "Continue shopping",
      placeOrder: "Place demo order",
      summaryTitle: "Order summary",
      emptyCart: "Your cart is empty. Add a part before checkout.",
      subtotal: "Subtotal",
      deliveryFee: "Delivery fee",
      total: "Total",
      remove: "Remove",
      confirmationTitle: "Demo checkout complete",
      confirmationBody: "This was only a preview. No order was submitted, no payment was taken, and your address was not saved.",
      paymobSelected: "Selected method: Paymob demo. No payment was made.",
      cashSelected: "Selected method: cash on delivery demo. No order was sent.",
      trackDemoOrder: "View local demo tracking",
      trackingSaveError: "The demo order could not be saved for local tracking. Nothing was placed.",
      done: "Continue shopping",
      invalidSchedule: "Choose a delivery time in the future."
    },
    ar: {
      demoLabel: "تجربة إتمام الطلب",
      title: "أكمل طلبك",
      demoNote: "هذه تجربة فقط. لن يُرسل طلب، ولن يتم تحصيل أي مبلغ، ولن يُحفظ عنوانك.",
      close: "إغلاق إتمام الطلب",
      closeMark: "×",
      contactHeading: "بيانات التواصل والتوصيل",
      fullName: "الاسم بالكامل",
      phone: "رقم الهاتف المحمول",
      governorate: "المحافظة",
      area: "المنطقة أو الحي",
      address: "الشارع ورقم المبنى والشقة",
      directions: "إرشادات التوصيل (اختياري)",
      paymentHeading: "طريقة الدفع",
      paymob: "الدفع الإلكتروني عبر Paymob",
      paymobNote: "معاينة تجريبية فقط — لا يتم إدخال بيانات البطاقة أو تحصيل أي مبلغ.",
      cashOnDelivery: "الدفع نقدًا عند الاستلام",
      cashNote: "اختيار تجريبي فقط — لن يتم إرسال طلب.",
      deliveryHeading: "موعد التوصيل",
      deliverSoon: "في أقرب وقت ممكن",
      schedule: "اختيار موعد للتوصيل",
      scheduleLabel: "التاريخ والوقت المفضلان",
      scheduleHint: "اختر موعدًا في المستقبل حسب التوقيت المحلي لجهازك.",
      cancel: "متابعة التسوق",
      placeOrder: "إرسال طلب تجريبي",
      summaryTitle: "ملخص الطلب",
      emptyCart: "سلتك فارغة. أضف قطعة قبل إتمام الطلب.",
      subtotal: "المجموع الفرعي",
      deliveryFee: "رسوم التوصيل",
      total: "الإجمالي",
      remove: "إزالة",
      confirmationTitle: "اكتملت تجربة الطلب",
      confirmationBody: "كانت هذه معاينة فقط. لم يتم إرسال طلب أو تحصيل أي مبلغ، ولم يُحفظ عنوانك.",
      paymobSelected: "الطريقة المختارة: Paymob تجريبي. لم يتم الدفع.",
      cashSelected: "الطريقة المختارة: الدفع نقدًا عند الاستلام تجريبي. لم يُرسل طلب.",
      trackDemoOrder: "عرض تتبّع الطلب التجريبي المحلي",
      trackingSaveError: "تعذر حفظ الطلب التجريبي للتتبّع المحلي. لم يتم إنشاء الطلب.",
      done: "متابعة التسوق",
      invalidSchedule: "اختر موعد توصيل في المستقبل."
    }
  };

  let language = app.getLanguage();
  let previousFocus = null;
  let previousBodyOverflow = "";
  let isComplete = false;

  function t(key) {
    return copy[language][key] || copy.en[key] || key;
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0
    }).format(amount);
  }

  function applyLanguage() {
    language = app.getLanguage();
    elements.overlay.lang = language;
    elements.overlay.dir = language === "ar" ? "rtl" : "ltr";
    elements.overlay.querySelectorAll("[data-checkout-copy]").forEach((element) => {
      element.textContent = t(element.dataset.checkoutCopy);
    });
    elements.overlay.querySelectorAll("[data-checkout-aria]").forEach((element) => {
      element.setAttribute("aria-label", t(element.dataset.checkoutAria));
    });
    renderSummary();
  }

  function createItemRow(item, index) {
    const row = document.createElement("article");
    row.className = "checkout-item";
    const details = document.createElement("div");
    details.className = "checkout-item-copy";
    const name = document.createElement("strong");
    name.className = "checkout-item-name";
    name.textContent = item.part_name;
    const meta = document.createElement("span");
    meta.className = "checkout-item-meta";
    meta.textContent = [item.brand, item.model, item.price_tier, item.unit]
      .filter(Boolean)
      .join(" · ");
    details.append(name, meta);

    const price = document.createElement("span");
    price.className = "checkout-item-price";
    price.textContent = formatCurrency(Number(item.price_egp) || 0);

    const remove = document.createElement("button");
    remove.className = "checkout-item-remove";
    remove.type = "button";
    remove.textContent = t("remove");
    remove.setAttribute("aria-label", `${t("remove")}: ${item.part_name}`);
    remove.addEventListener("click", () => cart.remove(index));

    row.append(details, price, remove);
    return row;
  }

  function renderSummary() {
    if (isComplete || elements.overlay.hidden) return;
    const items = cart.getItems();
    const subtotal = items.reduce((sum, item) => sum + Number(item.price_egp || 0), 0);
    elements.items.replaceChildren(...items.map(createItemRow));
    elements.empty.hidden = items.length > 0;
    elements.submit.disabled = items.length === 0;
    elements.subtotal.textContent = formatCurrency(subtotal);
    elements.deliveryFee.textContent = formatCurrency(items.length ? DELIVERY_FEE : 0);
    elements.total.textContent = formatCurrency(subtotal + (items.length ? DELIVERY_FEE : 0));
  }

  function localDateTimeValue(date) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
  }

  function updateScheduleField() {
    const scheduled = elements.form.elements.delivery.value === "scheduled";
    elements.scheduleField.hidden = !scheduled;
    elements.deliveryAt.required = scheduled;
    elements.deliveryAt.setCustomValidity("");
    elements.deliveryAt.min = localDateTimeValue(new Date(Date.now() + 5 * 60 * 1000));
  }

  function openCheckout() {
    if (!elements.overlay.hidden) {
      renderSummary();
      return;
    }
    previousFocus = document.activeElement;
    previousBodyOverflow = document.body.style.overflow;
    isComplete = false;
    elements.form.hidden = false;
    elements.confirmation.hidden = true;
    elements.confirmationPayment.textContent = "";
    elements.confirmationOrder.textContent = "";
    delete elements.confirmationOrder.dataset.orderId;
    elements.storageError.hidden = true;
    elements.form.reset();
    updateScheduleField();
    elements.overlay.hidden = false;
    renderSummary();
    document.body.style.overflow = "hidden";
    elements.form.elements.fullName.focus();
  }

  function closeCheckout() {
    elements.overlay.hidden = true;
    document.body.style.overflow = previousBodyOverflow;
    elements.form.reset();
    updateScheduleField();
    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  }

  function completeDemoOrder(event) {
    event.preventDefault();
    if (!elements.form.reportValidity()) return;
    const items = cart.getItems();
    if (!items.length) {
      renderSummary();
      return;
    }

    const scheduled = elements.form.elements.delivery.value === "scheduled";
    if (scheduled) {
      const selectedTime = new Date(elements.deliveryAt.value);
      if (!elements.deliveryAt.value || !Number.isFinite(selectedTime.getTime()) || selectedTime.getTime() <= Date.now()) {
        elements.deliveryAt.setCustomValidity(t("invalidSchedule"));
        elements.deliveryAt.reportValidity();
        return;
      }
    }

    elements.deliveryAt.setCustomValidity("");
    const paymentMethod = elements.form.elements.payment.value;
    const subtotal = items.reduce((sum, item) => sum + Number(item.price_egp || 0), 0);
    let orderId;
    try {
      orderId = window.partPilotTools.saveDemoOrder({
        items,
        total: subtotal + DELIVERY_FEE,
        paymentMethod,
        deliveryMode: scheduled ? "scheduled" : "immediate"
      });
    } catch (error) {
      console.error("Could not save the demo order for local tracking.", error);
      elements.storageError.textContent = t("trackingSaveError");
      elements.storageError.hidden = false;
      return;
    }

    elements.confirmationPayment.textContent = t(
      paymentMethod === "paymob-demo" ? "paymobSelected" : "cashSelected"
    );
    elements.confirmationOrder.textContent = `${t("trackDemoOrder")}: ${orderId}`;
    elements.confirmationOrder.dataset.orderId = orderId;
    elements.form.reset();
    updateScheduleField();
    elements.form.hidden = true;
    elements.confirmation.hidden = false;
    isComplete = true;
    elements.confirmation.focus();
    cart.clear();
    window.dispatchEvent(new CustomEvent("partpilot:checkout-complete", {
      detail: { paymentMethod, deliveryMode: scheduled ? "scheduled" : "immediate", orderId }
    }));
  }

  elements.close.addEventListener("click", closeCheckout);
  elements.cancel.addEventListener("click", closeCheckout);
  elements.done.addEventListener("click", closeCheckout);
  elements.trackOrder.addEventListener("click", () => {
    const orderId = elements.confirmationOrder.dataset.orderId;
    closeCheckout();
    window.dispatchEvent(new CustomEvent("partpilot:open-tracking", { detail: { orderId } }));
  });
  elements.overlay.addEventListener("click", (event) => {
    if (event.target === elements.overlay) closeCheckout();
  });
  elements.overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeCheckout();
      return;
    }
    if (event.key === "Tab") {
      const focusable = [...elements.overlay.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      )].filter((element) => element.offsetParent !== null);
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
    }
  });
  elements.form.addEventListener("change", (event) => {
    if (event.target.name === "delivery") updateScheduleField();
  });
  elements.deliveryAt.addEventListener("input", () => elements.deliveryAt.setCustomValidity(""));
  elements.form.addEventListener("submit", completeDemoOrder);
  window.addEventListener("partpilot:open-checkout", openCheckout);
  window.addEventListener("partpilot:cart-updated", renderSummary);
  window.addEventListener("partpilot:language-changed", applyLanguage);

  applyLanguage();
})();
