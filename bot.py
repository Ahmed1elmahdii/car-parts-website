"""Telegram spare-parts finder for the AutoParts Egypt catalogue."""

import asyncio
import logging
import os
import re
from pathlib import Path
from typing import Any

import pandas as pd
from telegram import (
    ReplyKeyboardMarkup,
    KeyboardButton,
    InlineKeyboardMarkup,
    InlineKeyboardButton,
    Update,
)
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)


logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO,
)
LOGGER = logging.getLogger(__name__)

CSV_PATH = Path(__file__).resolve().with_name("parts_database.csv")
DELIVERY_FEE_EGP = 50.0
PARTS_PER_PAGE = 10
REGION_LABELS = {
    "engine": "الموتور",
    "front": "المقدمة",
    "rear": "المؤخرة",
    "left_side": "الجنب الشمال",
    "right_side": "الجنب اليمين",
    "wheels": "العجل",
    "interior": "الصالون",
    "electrical": "الكهرباء",
    "front_suspension": "العفشة الأمامية",
    "rear_suspension": "العفشة الخلفية",
}
REQUIRED_COLUMNS = {
    "brand",
    "model",
    "year_from",
    "year_to",
    "region",
    "part_name",
    "part_number",
    "price_egp",
    "stock_status",
    "description",
}

# Wizard state, selections, result pages, and carts are stored per chat.
SESSIONS: dict[int, dict[str, Any]] = {}
CARTS: dict[int, list[dict[str, Any]]] = {}
CATALOGUE: pd.DataFrame | None = None


def load_catalogue() -> pd.DataFrame:
    """Load and normalize the shared CSV catalogue."""
    if not CSV_PATH.is_file():
        raise FileNotFoundError(f"Catalogue file not found: {CSV_PATH}")

    frame = pd.read_csv(CSV_PATH, dtype=str, keep_default_na=False, encoding="utf-8-sig")
    frame.columns = [str(column).strip().lower() for column in frame.columns]
    missing_columns = REQUIRED_COLUMNS.difference(frame.columns)
    if missing_columns:
        raise ValueError(
            "parts_database.csv is missing columns: "
            + ", ".join(sorted(missing_columns))
        )

    for column in REQUIRED_COLUMNS:
        frame[column] = frame[column].astype(str).str.strip()

    frame["year_from"] = pd.to_numeric(frame["year_from"], errors="coerce")
    frame["year_to"] = pd.to_numeric(frame["year_to"], errors="coerce")
    frame["price_egp"] = frame["price_egp"].map(parse_price)
    frame["region_key"] = frame["region"].map(normalize_region)

    valid_rows = (
        frame["brand"].ne("")
        & frame["model"].ne("")
        & frame["part_name"].ne("")
        & frame["year_from"].notna()
        & frame["year_to"].notna()
        & frame["price_egp"].notna()
        & frame["year_from"].le(frame["year_to"])
    )
    rejected = int((~valid_rows).sum())
    if rejected:
        LOGGER.warning("Ignoring %s invalid catalogue row(s).", rejected)
    return frame.loc[valid_rows].reset_index(drop=True)


def parse_price(value: Any) -> float | None:
    """Parse common numeric price forms, including comma separators and EGP."""
    if pd.isna(value):
        return None
    cleaned = re.sub(r"[^0-9.\-]", "", str(value).replace(",", ""))
    try:
        price = float(cleaned)
    except ValueError:
        return None
    return price if price >= 0 else None


def normalize_region(value: Any) -> str:
    """Normalize spaces and hyphens so CSV region variants match buttons."""
    return re.sub(r"[\s-]+", "_", str(value).strip().lower())


def format_price(price: float) -> str:
    return f"{price:,.2f} EGP"


def format_part_label(part: dict[str, Any]) -> str:
    label = str(part["part_name"])
    supplier = supplier_label(part)
    unit = str(part.get("unit", "")).strip()
    source_part_number = str(part.get("source_part_number", "")).strip()
    if supplier:
        label = f"{label} — {supplier}"
    if unit:
        label = f"{label} ({unit})"
    if source_part_number:
        label = f"{label} [{source_part_number}]"
    return label


def format_part_button(part: dict[str, Any]) -> str:
    supplier_kind = supplier_type(part)
    marker = {"china": "🔵", "asia": "🟠", "other": "⚪"}[supplier_kind]
    return f"{marker} ضيف {part['part_name']} — {supplier_label(part)}"[:60]


def supplier_type(part: dict[str, Any]) -> str:
    tier = str(part.get("price_tier", "")).strip().lower()
    if "صيني" in tier or "china" in tier:
        return "china"
    if any(label in tier for label in ("ياباني", "كوري", "japan", "korea")):
        return "asia"
    return "other"


def supplier_label(part: dict[str, Any]) -> str:
    return {
        "china": "صيني",
        "asia": "ياباني/كوري",
        "other": "مورد آخر",
    }[supplier_type(part)]


def group_parts(parts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups: dict[str, dict[str, Any]] = {}
    for index, part in enumerate(parts):
        source_number = str(part.get("source_part_number", "")).strip()
        group_key = (
            f"{source_number}:{part.get('part_name', '')}"
            if source_number
            else f"{part.get('part_name', '')}:{part.get('unit', '')}"
        )
        if group_key not in groups:
            groups[group_key] = {"part": part, "offers": []}
        groups[group_key]["offers"].append({"index": index, "part": part})

    priority = {"china": 0, "asia": 1, "other": 2}
    for group in groups.values():
        group["offers"].sort(
            key=lambda offer: priority[supplier_type(offer["part"])]
        )
    return list(groups.values())


def session_for(chat_id: int) -> dict[str, Any]:
    return SESSIONS.setdefault(chat_id, {"step": "brand"})


def unique_sorted(values: pd.Series) -> list[str]:
    return sorted({str(value).strip() for value in values if str(value).strip()}, key=str.casefold)


def model_year_label(brand: str, model: str) -> str:
    rows = CATALOGUE.loc[
        (CATALOGUE["brand"] == brand) & (CATALOGUE["model"] == model)
    ]
    if rows.empty:
        return model
    year_from = int(rows["year_from"].min())
    year_to = int(rows["year_to"].max())
    return f"{model}\nسنوات الموديل: {year_from}-{year_to}"


def keyboard_for_values(
    values: list[str], callback_prefix: str, *, columns: int = 1
) -> InlineKeyboardMarkup:
    rows = []
    for start in range(0, len(values), columns):
        rows.append(
            [
                InlineKeyboardButton(
                    label,
                    callback_data=f"{callback_prefix}:{index}",
                )
                for index, label in enumerate(values[start : start + columns], start)
            ]
        )
    return InlineKeyboardMarkup(rows)


def add_start_over(keyboard: InlineKeyboardMarkup | None = None) -> InlineKeyboardMarkup:
    rows = list(keyboard.inline_keyboard) if keyboard else []
    rows.append([InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")])
    return InlineKeyboardMarkup(rows)


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Begin the selection wizard."""
    if update.effective_chat is None or update.effective_message is None:
        return
    chat_id = update.effective_chat.id
    SESSIONS[chat_id] = {"step": "brand"}
    CARTS[chat_id] = []
    await show_brands(update.effective_message, chat_id)


async def show_brands(message: Any, chat_id: int) -> None:
    brands = unique_sorted(CATALOGUE["brand"]) if CATALOGUE is not None else []
    if not brands:
        await message.reply_text(
            "قاعدة بيانات قطع الغيار فاضية دلوقتي. ضيف بيانات صحيحة في ملف parts_database.csv وبعدها شغّل البوت تاني."
        )
        return
    SESSIONS[chat_id]["brands"] = brands
    await message.reply_text(
        "أهلاً بك في أوتو بارتس مصر! 🚗 يلا نلاقي قطعة الغيار بتاعتك. اختار ماركة العربية الأول:",
        reply_markup=add_start_over(keyboard_for_values(brands, "brand")),
    )


async def handle_brand_selection(
    query: Any, context: ContextTypes.DEFAULT_TYPE, chat_id: int, index: int
) -> None:
    session = session_for(chat_id)
    brands = session.get("brands") or (
        unique_sorted(CATALOGUE["brand"]) if CATALOGUE is not None else []
    )
    if index >= len(brands):
        await query.edit_message_text("الماركة دي مش متاحة دلوقتي. ابعت /start وابدأ من جديد.")
        return

    brand = brands[index]
    session.update({"brand": brand, "step": "model"})
    models = unique_sorted(CATALOGUE.loc[CATALOGUE["brand"] == brand, "model"])
    session["models"] = models
    model_labels = [model_year_label(brand, model) for model in models]
    await query.edit_message_text(
        f"اختيار ممتاز! اختار موديل العربية:\nالماركة: {brand}",
        reply_markup=add_start_over(keyboard_for_values(model_labels, "model")),
    )


async def handle_model_selection(
    query: Any, context: ContextTypes.DEFAULT_TYPE, chat_id: int, index: int
) -> None:
    session = session_for(chat_id)
    models = session.get("models", [])
    if index >= len(models) or "brand" not in session:
        await query.edit_message_text("الموديل ده مش متاح دلوقتي. ابعت /start وابدأ من جديد.")
        return

    model = models[index]
    session.update({"model": model, "step": "year"})
    rows = CATALOGUE.loc[
        (CATALOGUE["brand"] == session["brand"]) & (CATALOGUE["model"] == model)
    ]
    years: set[int] = set()
    for year_from, year_to in rows[["year_from", "year_to"]].itertuples(index=False, name=None):
        years.update(range(int(year_from), int(year_to) + 1))
    year_values = sorted(years, reverse=True)
    session["years"] = year_values
    year_labels = [str(year) for year in year_values]
    await query.edit_message_text(
        f"اختار سنة الصنع (الموديل):\nالموديل: {model}",
        reply_markup=add_start_over(keyboard_for_values(year_labels, "year")),
    )


async def handle_year_selection(
    query: Any, context: ContextTypes.DEFAULT_TYPE, chat_id: int, index: int
) -> None:
    session = session_for(chat_id)
    years = session.get("years", [])
    if index >= len(years):
        await query.edit_message_text("السنة دي مش متاحة دلوقتي. ابعت /start وابدأ من جديد.")
        return
    session.update({"year": years[index], "step": "region"})
    await show_regions(query, chat_id)


async def show_regions(message_or_query: Any, chat_id: int) -> None:
    session = session_for(chat_id)
    rows = CATALOGUE.loc[
        (CATALOGUE["brand"] == session["brand"])
        & (CATALOGUE["model"] == session["model"])
        & (CATALOGUE["year_from"] <= session["year"])
        & (CATALOGUE["year_to"] >= session["year"])
    ]
    found = {normalize_region(value) for value in rows["region"].tolist()}
    # Keep the requested eight standard options and include any extra regions present in the CSV.
    regions = [key for key in REGION_LABELS if key in found]
    regions.extend(sorted(found.difference(REGION_LABELS), key=str.casefold))
    labels = [REGION_LABELS.get(region, "منطقة تانية") for region in regions]
    session.update({"regions": regions, "region_labels": labels, "step": "region"})
    keyboard = add_start_over(keyboard_for_values(labels, "region"))
    text = "القطعة دي موجودة فين في العربية؟"
    if hasattr(message_or_query, "edit_message_text"):
        await message_or_query.edit_message_text(text, reply_markup=keyboard)
    else:
        await message_or_query.reply_text(text, reply_markup=keyboard)


async def handle_region_selection(
    query: Any, context: ContextTypes.DEFAULT_TYPE, chat_id: int, index: int
) -> None:
    session = session_for(chat_id)
    regions = session.get("regions", [])
    if index >= len(regions):
        await query.edit_message_text("المنطقة دي مش متاحة دلوقتي. ابعت /start وابدأ من جديد.")
        return
    session.update({"region": regions[index], "step": "parts", "parts_page": 0})
    await show_parts(query, chat_id)


async def show_parts(query: Any, chat_id: int) -> None:
    session = session_for(chat_id)
    matches = CATALOGUE.loc[
        (CATALOGUE["brand"] == session["brand"])
        & (CATALOGUE["model"] == session["model"])
        & (CATALOGUE["year_from"] <= session["year"])
        & (CATALOGUE["year_to"] >= session["year"])
        & (CATALOGUE["region_key"] == session["region"])
    ].to_dict("records")
    session["parts"] = matches

    if not matches:
        session["step"] = "region"
        await query.edit_message_text(
            "للأسف مفيش قطع غيار متاحة للاختيار ده. جرب تختار حاجة تانية.",
            reply_markup=InlineKeyboardMarkup(
                [
                    [InlineKeyboardButton("اختار منطقة تانية", callback_data="more")],
                    [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
                ]
            ),
        )
        return
    await show_parts_page(query, chat_id, 0)


async def show_parts_page(query: Any, chat_id: int, page: int) -> None:
    session = session_for(chat_id)
    parts = session.get("parts", [])
    groups = group_parts(parts)
    start_index = page * PARTS_PER_PAGE
    visible = groups[start_index : start_index + PARTS_PER_PAGE]
    session["parts_page"] = page
    lines: list[str] = []
    rows = []
    for group in visible:
        lines.append(f"• {group['part']['part_name']}")
        for offer in group["offers"]:
            part = offer["part"]
            marker = {"china": "🔵", "asia": "🟠", "other": "⚪"}[supplier_type(part)]
            lines.append(
                f"  {marker} {supplier_label(part)} — {format_price(part['price_egp'])}"
            )
            rows.append(
                [
                    InlineKeyboardButton(
                        format_part_button(part),
                        callback_data=f"add:{offer['index']}",
                    )
                ]
            )
    page_buttons = []
    if page > 0:
        page_buttons.append(InlineKeyboardButton("⬅️ السابق", callback_data=f"page:{page - 1}"))
    if start_index + PARTS_PER_PAGE < len(groups):
        page_buttons.append(InlineKeyboardButton("قطع أكتر ➡️", callback_data=f"page:{page + 1}"))
    if page_buttons:
        rows.append(page_buttons)
    rows.extend(
        [
            [InlineKeyboardButton("🛒 عرض السلة", callback_data="cart")],
            [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
        ]
    )
    header = (
        f"دي قطع الغيار المتاحة لاختيارك:\n"
        f"{session['brand']} {session['model']} ({session['year']}) — "
        f"{REGION_LABELS.get(session['region'], 'منطقة تانية')}:\n\n"
    )
    await query.edit_message_text(
        header + "\n".join(lines),
        reply_markup=InlineKeyboardMarkup(rows),
    )


async def handle_add_to_cart(
    query: Any, context: ContextTypes.DEFAULT_TYPE, chat_id: int, index: int
) -> None:
    session = session_for(chat_id)
    parts = session.get("parts", [])
    if index >= len(parts):
        await query.edit_message_text("القطعة دي مش متاحة دلوقتي. اختار قطعة تانية.")
        return

    part = parts[index]
    CARTS.setdefault(chat_id, []).append(part)
    session["step"] = "cart"
    await query.edit_message_text(
        f"تمت الإضافة للسلة! 🛒\n{format_part_label(part)} — {format_price(part['price_egp'])}",
        reply_markup=InlineKeyboardMarkup(
            [
                [InlineKeyboardButton("➕ ضيف قطع تانية", callback_data="more")],
                [InlineKeyboardButton("🛒 عرض السلة", callback_data="cart")],
                [InlineKeyboardButton("✅ إتمام الطلب", callback_data="checkout")],
            ]
        ),
    )


async def handle_checkout(query: Any, context: ContextTypes.DEFAULT_TYPE, chat_id: int) -> None:
    if not CARTS.get(chat_id):
        await query.edit_message_text(
            "السلة فاضية. اختار قطعة غيار عشان تضيفها.",
            reply_markup=InlineKeyboardMarkup(
                [[InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")]]
            ),
        )
        return
    SESSIONS[chat_id]["step"] = "address"
    await query.edit_message_text(
        "من فضلك اكتب عنوان التوصيل بالتفصيل (المنطقة، الشارع، رقم العمارة):"
    )


async def handle_address_input(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.effective_chat is None or update.effective_message is None:
        return
    chat_id = update.effective_chat.id
    session = SESSIONS.get(chat_id, {})
    address = (update.effective_message.text or "").strip()
    if session.get("step") != "address":
        await update.effective_message.reply_text(
            "من فضلك استخدم الأزرار عشان تكمل الاختيار. ابعت /start لو عايز تبدأ من جديد."
        )
        return
    if len(address) < 5:
        await update.effective_message.reply_text(
            "العنوان محتاج تفاصيل أكتر. اكتب المنطقة والشارع ورقم العمارة:"
        )
        return

    cart = CARTS.get(chat_id, [])
    if not cart:
        session["step"] = "brand"
        await update.effective_message.reply_text(
            "السلة فاضية. ابعت /start عشان تختار قطع الغيار."
        )
        return

    subtotal = sum(float(part["price_egp"]) for part in cart)
    total = subtotal + DELIVERY_FEE_EGP
    receipt_lines = ["🧾 فاتورة الطلب"]
    receipt_lines.extend(
        f"• {format_part_label(part)} — {format_price(float(part['price_egp']))}"
        for part in cart
    )
    receipt_lines.extend(
        [
            "",
            f"المجموع الفرعي: {format_price(subtotal)}",
            f"رسوم التوصيل: {format_price(DELIVERY_FEE_EGP)}",
            f"الإجمالي: {format_price(total)}",
            f"عنوان التوصيل: {address}",
        ]
    )
    await update.effective_message.reply_text("\n".join(receipt_lines))
    await update.effective_message.reply_text("جاري البحث عن طيار قريب منك... 🏍️")
    await asyncio.sleep(3)
    await update.effective_message.reply_text(
        "تم العثور على طيار! أحمد هيسلمك قطع الغيار في خلال ساعة. تم تأكيد الأوردر! ✅"
    )
    CARTS[chat_id] = []
    SESSIONS[chat_id] = {"step": "brand"}


async def handle_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or update.effective_chat is None:
        return
    await query.answer()
    chat_id = update.effective_chat.id
    data = query.data or ""

    if data == "reset":
        SESSIONS[chat_id] = {"step": "brand"}
        CARTS[chat_id] = []
        await show_brands(query.message, chat_id)
        return
    if data == "more":
        if not all(key in session_for(chat_id) for key in ("brand", "model", "year")):
            await query.edit_message_text("ابعت /start عشان تبدأ اختيار جديد.")
            return
        await show_regions(query, chat_id)
        return
    if data == "cart":
        await show_cart(query, chat_id)
        return
    if data == "checkout":
        await handle_checkout(query, context, chat_id)
        return

    try:
        action, raw_index = data.split(":", 1)
        index = int(raw_index)
    except (ValueError, TypeError):
        await query.edit_message_text("الاختيار ده غير صحيح. ابعت /start وجرب تاني.")
        return

    if action == "brand" and index >= 0:
        await handle_brand_selection(query, context, chat_id, index)
    elif action == "model" and index >= 0:
        await handle_model_selection(query, context, chat_id, index)
    elif action == "year" and index >= 0:
        await handle_year_selection(query, context, chat_id, index)
    elif action == "region" and index >= 0:
        await handle_region_selection(query, context, chat_id, index)
    elif action == "add" and index >= 0:
        await handle_add_to_cart(query, context, chat_id, index)
    elif action == "page" and index >= 0:
        await show_parts_page(query, chat_id, index)
    else:
        await query.edit_message_text("الاختيار ده غير صحيح. ابعت /start وجرب تاني.")


async def show_cart(query: Any, chat_id: int) -> None:
    cart = CARTS.get(chat_id, [])
    if not cart:
        await query.edit_message_text(
            "السلة فاضية. اختار قطعة غيار عشان تضيفها.",
            reply_markup=InlineKeyboardMarkup(
                [[InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")]]
            ),
        )
        return
    subtotal = sum(float(part["price_egp"]) for part in cart)
    lines = ["🛒 سلتك:"]
    lines.extend(
        f"• {format_part_label(part)} — {format_price(float(part['price_egp']))}"
        for part in cart
    )
    lines.extend(["", f"المجموع الفرعي: {format_price(subtotal)}"])
    await query.edit_message_text(
        "\n".join(lines),
        reply_markup=InlineKeyboardMarkup(
            [
                [InlineKeyboardButton("➕ ضيف قطع تانية", callback_data="more")],
                [InlineKeyboardButton("✅ إتمام الطلب", callback_data="checkout")],
            ]
        ),
    )


async def post_init(application: Application) -> None:
    global CATALOGUE
    try:
        CATALOGUE = load_catalogue()
        LOGGER.info("Loaded %s valid catalogue rows from %s", len(CATALOGUE), CSV_PATH)
        if CATALOGUE.empty:
            LOGGER.warning("The catalogue contains no valid data rows yet.")
    except (OSError, ValueError, pd.errors.ParserError) as error:
        LOGGER.error("Could not load catalogue: %s", error)
        raise


def main() -> None:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        raise RuntimeError(
            "Set the TELEGRAM_BOT_TOKEN environment variable before starting the bot."
        )

    application = Application.builder().token(token).post_init(post_init).build()
    application.add_handler(CommandHandler("start", start))
    application.add_handler(CallbackQueryHandler(handle_callback))
    application.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_address_input))
    application.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
