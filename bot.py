"""Telegram spare-parts finder for the AutoParts Egypt catalogue."""

import asyncio
import logging
import os
import re
from datetime import datetime, timedelta, timezone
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
from telegram.error import BadRequest


logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO,
)
LOGGER = logging.getLogger(__name__)

CSV_PATH = Path(__file__).resolve().with_name("parts_database.csv")
DELIVERY_FEE_EGP = 50.0
PARTS_PER_PAGE = 10
CALLBACK_MAX_AGE = timedelta(minutes=10)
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


def format_supplier_button(part: dict[str, Any]) -> str:
    marker = {"china": "🔵", "asia": "🟠", "other": "⚪"}[supplier_type(part)]
    return fit_button_label(
        f"{marker} {supplier_label(part)} — {format_price(float(part['price_egp']))}"
    )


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


def fit_button_label(label: str) -> str:
    limit = 64
    if len(label.encode("utf-16-le")) // 2 <= limit:
        return label
    shortened = label
    while shortened and len(f"{shortened}…".encode("utf-16-le")) // 2 > limit:
        shortened = shortened[:-1]
    return f"{shortened.rstrip()}…"


def keyboard_for_values(
    values: list[str], callback_prefix: str, *, columns: int = 1
) -> InlineKeyboardMarkup:
    rows = []
    for start in range(0, len(values), columns):
        rows.append(
            [
                InlineKeyboardButton(
                    fit_button_label(label),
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


def add_order_actions(keyboard: InlineKeyboardMarkup) -> InlineKeyboardMarkup:
    rows = list(keyboard.inline_keyboard)
    callbacks = {button.callback_data for row in rows for button in row}
    if "cart" not in callbacks:
        rows.append([InlineKeyboardButton("🧾 ملخص الطلب", callback_data="cart")])
    if "checkout" not in callbacks:
        rows.append([InlineKeyboardButton("✅ إنهاء الطلب", callback_data="checkout")])
    return InlineKeyboardMarkup(rows)


def add_back_button(keyboard: InlineKeyboardMarkup, target: str) -> InlineKeyboardMarkup:
    rows = list(keyboard.inline_keyboard)
    rows.append(
        [InlineKeyboardButton("⬅️ رجوع للقائمة السابقة", callback_data=f"back:{target}")]
    )
    return add_start_over(add_order_actions(InlineKeyboardMarkup(rows)))


def start_over_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [[InlineKeyboardButton("🆕 ابدأ جلسة جديدة", callback_data="reset")]]
    )


def callback_message_is_current(query: Any, session: dict[str, Any]) -> bool:
    message = query.message
    if message is None or message.message_id != session.get("active_message_id"):
        return False

    sent_at = message.date
    if not isinstance(sent_at, datetime):
        return False
    if sent_at.tzinfo is None:
        sent_at = sent_at.replace(tzinfo=timezone.utc)
    else:
        sent_at = sent_at.astimezone(timezone.utc)
    return datetime.now(timezone.utc) - sent_at <= CALLBACK_MAX_AGE


async def clear_active_keyboard(bot: Any, chat_id: int, session: dict[str, Any]) -> None:
    message_id = session.get("active_message_id")
    if message_id is None or not session.get("active_message_has_keyboard"):
        return
    try:
        await bot.edit_message_reply_markup(
            chat_id=chat_id,
            message_id=message_id,
            reply_markup=None,
        )
    except BadRequest as error:
        LOGGER.warning(
            "Could not remove stale keyboard for chat %s message %s: %s",
            chat_id,
            message_id,
            error,
        )
    session["active_message_has_keyboard"] = False


async def send_active_reply(
    message: Any,
    chat_id: int,
    text: str,
    reply_markup: InlineKeyboardMarkup,
) -> Any:
    session = session_for(chat_id)
    await clear_active_keyboard(message.get_bot(), chat_id, session)
    sent = await message.reply_text(text, reply_markup=reply_markup)
    session["active_message_id"] = sent.message_id
    session["active_message_has_keyboard"] = True
    return sent


async def send_active_menu(
    query: Any,
    chat_id: int,
    text: str,
    reply_markup: InlineKeyboardMarkup,
) -> None:
    session = session_for(chat_id)
    bot = query.get_bot()
    await clear_active_keyboard(bot, chat_id, session)
    sent = await bot.send_message(
        chat_id=chat_id,
        text=text,
        reply_markup=reply_markup,
    )
    session["active_message_id"] = sent.message_id
    session["active_message_has_keyboard"] = True


async def reject_callback(query: Any, message: str) -> None:
    await query.answer(message, show_alert=True)


async def send_new_session_prompt(
    context: ContextTypes.DEFAULT_TYPE,
    chat_id: int,
) -> None:
    session = SESSIONS.get(chat_id, {})
    await clear_active_keyboard(context.bot, chat_id, session)
    sent = await context.bot.send_message(
        chat_id=chat_id,
        text="القائمة أقدم من 10 دقائق أو مش آخر قائمة. اضغط لبدء جلسة جديدة:",
        reply_markup=start_over_keyboard(),
    )
    session = SESSIONS.setdefault(chat_id, {"step": "brand"})
    session["active_message_id"] = sent.message_id
    session["active_message_has_keyboard"] = True


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Begin the selection wizard."""
    if update.effective_chat is None or update.effective_message is None:
        return
    chat_id = update.effective_chat.id
    await clear_active_keyboard(context.bot, chat_id, SESSIONS.get(chat_id, {}))
    SESSIONS[chat_id] = {"step": "brand"}
    CARTS[chat_id] = []
    await show_brands(update.effective_message, chat_id)


async def show_brands(message: Any, chat_id: int) -> None:
    brands = unique_sorted(CATALOGUE["brand"]) if CATALOGUE is not None else []
    if not brands:
        text = "قاعدة بيانات قطع الغيار فاضية دلوقتي. ضيف بيانات صحيحة في ملف parts_database.csv وبعدها شغّل البوت تاني."
        if hasattr(message, "edit_message_text"):
            await send_active_menu(message, chat_id, text, start_over_keyboard())
        else:
            await send_active_reply(message, chat_id, text, start_over_keyboard())
        return
    session = session_for(chat_id)
    session["brands"] = brands
    session["step"] = "brand"
    text = "أهلاً بك في أوتو بارتس مصر! 🚗 يلا نلاقي قطعة الغيار بتاعتك. اختار ماركة العربية الأول:"
    keyboard = add_start_over(add_order_actions(keyboard_for_values(brands, "brand")))
    if hasattr(message, "edit_message_text"):
        await send_active_menu(message, chat_id, text, keyboard)
    else:
        await send_active_reply(message, chat_id, text, keyboard)


async def handle_brand_selection(query: Any, chat_id: int, index: int) -> None:
    session = session_for(chat_id)
    brands = session.get("brands") or (
        unique_sorted(CATALOGUE["brand"]) if CATALOGUE is not None else []
    )
    if index >= len(brands):
        await send_active_menu(
            query,
            chat_id,
            "الماركة دي مش متاحة دلوقتي. ابدأ من جديد.",
            start_over_keyboard(),
        )
        return

    brand = brands[index]
    for key in (
        "model", "year", "years", "region", "regions", "region_labels",
        "parts", "parts_page", "selected_part_group_index", "allow_more",
    ):
        session.pop(key, None)
    session.update({"brand": brand, "step": "model"})
    await show_models(query, chat_id)


async def show_models(query: Any, chat_id: int) -> None:
    session = session_for(chat_id)
    session["step"] = "model"
    models = unique_sorted(CATALOGUE.loc[CATALOGUE["brand"] == session["brand"], "model"])
    session["models"] = models
    await send_active_menu(
        query,
        chat_id,
        f"اختيار ممتاز! اختار موديل العربية:\nالماركة: {session['brand']}",
        reply_markup=add_back_button(keyboard_for_values(models, "model"), "brand"),
    )


async def handle_model_selection(query: Any, chat_id: int, index: int) -> None:
    session = session_for(chat_id)
    models = session.get("models", [])
    if index >= len(models) or "brand" not in session:
        await send_active_menu(
            query,
            chat_id,
            "الموديل ده مش متاح دلوقتي. ابدأ من جديد.",
            start_over_keyboard(),
        )
        return

    model = models[index]
    for key in (
        "year", "years", "region", "regions", "region_labels",
        "parts", "parts_page", "selected_part_group_index", "allow_more",
    ):
        session.pop(key, None)
    session.update({"model": model, "step": "year"})
    await show_years(query, chat_id)


async def show_years(query: Any, chat_id: int) -> None:
    session = session_for(chat_id)
    session["step"] = "year"
    rows = CATALOGUE.loc[
        (CATALOGUE["brand"] == session["brand"])
        & (CATALOGUE["model"] == session["model"])
    ]
    years: set[int] = set()
    for year_from, year_to in rows[["year_from", "year_to"]].itertuples(index=False, name=None):
        years.update(range(int(year_from), int(year_to) + 1))
    year_values = sorted(years, reverse=True)
    session["years"] = year_values
    year_labels = [str(year) for year in year_values]
    await send_active_menu(
        query,
        chat_id,
        f"اختار سنة الصنع (الموديل):\nالموديل: {session['model']}",
        add_back_button(keyboard_for_values(year_labels, "year"), "model"),
    )


async def handle_year_selection(query: Any, chat_id: int, index: int) -> None:
    session = session_for(chat_id)
    years = session.get("years", [])
    if index >= len(years):
        await send_active_menu(
            query,
            chat_id,
            "السنة دي مش متاحة دلوقتي. ابدأ من جديد.",
            start_over_keyboard(),
        )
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
    session.pop("selected_part_group_index", None)
    keyboard = add_back_button(keyboard_for_values(labels, "region"), "year")
    text = "القطعة دي موجودة فين في العربية؟"
    if hasattr(message_or_query, "edit_message_text"):
        await send_active_menu(message_or_query, chat_id, text, keyboard)
    else:
        await send_active_reply(message_or_query, chat_id, text, keyboard)


async def handle_region_selection(query: Any, chat_id: int, index: int) -> None:
    session = session_for(chat_id)
    regions = session.get("regions", [])
    if index >= len(regions):
        await send_active_menu(
            query,
            chat_id,
            "المنطقة دي مش متاحة دلوقتي. ابدأ من جديد.",
            start_over_keyboard(),
        )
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
        await send_active_menu(
            query,
            chat_id,
            "للأسف مفيش قطع غيار متاحة للاختيار ده. جرب تختار حاجة تانية.",
            add_order_actions(
                InlineKeyboardMarkup(
                    [
                        [InlineKeyboardButton("اختار منطقة تانية", callback_data="more")],
                        [InlineKeyboardButton("⬅️ رجوع للسنة", callback_data="back:year")],
                        [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
                    ]
                )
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
    session["step"] = "parts"
    lines: list[str] = ["اختار القطعة لعرض الموردين والأسعار:"]
    rows = []
    for group_index, group in enumerate(visible, start=start_index):
        part = group["part"]
        title = str(part["part_name"])
        unit = str(part.get("unit", "")).strip()
        if unit:
            title += f" ({unit})"
        lines.append(f"{group_index + 1}. {title}")
        rows.append(
            [
                InlineKeyboardButton(
                    fit_button_label(f"🧩 {title}"),
                    callback_data=f"part:{group_index}",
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
            [InlineKeyboardButton("⬅️ رجوع للمناطق", callback_data="back:region")],
            [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
        ]
    )
    header = (
        f"دي قطع الغيار المتاحة لاختيارك:\n"
        f"{session['brand']} {session['model']} ({session['year']}) — "
        f"{REGION_LABELS.get(session['region'], 'منطقة تانية')}:\n\n"
    )
    await send_active_menu(
        query,
        chat_id,
        header + "\n".join(lines),
        add_order_actions(InlineKeyboardMarkup(rows)),
    )


async def show_supplier_options(query: Any, chat_id: int, group_index: int) -> None:
    session = session_for(chat_id)
    groups = group_parts(session.get("parts", []))
    start_index = session.get("parts_page", 0) * PARTS_PER_PAGE
    visible_count = min(PARTS_PER_PAGE, max(0, len(groups) - start_index))
    if group_index < start_index or group_index >= start_index + visible_count:
        await send_active_menu(
            query,
            chat_id,
            "القطعة دي مش موجودة في الصفحة الحالية.",
            start_over_keyboard(),
        )
        return

    group = groups[group_index]
    session["selected_part_group_index"] = group_index
    session["step"] = "supplier"
    lines = [f"اختار المورد المناسب لقطعة: {group['part']['part_name']}", "", "المورد — السعر:"]
    rows = []
    for offer in group["offers"]:
        part = offer["part"]
        marker = {"china": "🔵", "asia": "🟠", "other": "⚪"}[supplier_type(part)]
        lines.append(
            f"{marker} {supplier_label(part)} — {format_price(float(part['price_egp']))}"
        )
        rows.append(
            [
                InlineKeyboardButton(
                    format_supplier_button(part),
                    callback_data=f"supplier:{offer['index']}",
                )
            ]
        )
    rows.extend(
        [
            [InlineKeyboardButton("⬅️ رجوع لقطع الغيار", callback_data="back:parts")],
            [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
        ]
    )
    await send_active_menu(
        query,
        chat_id,
        "\n".join(lines),
        add_order_actions(InlineKeyboardMarkup(rows)),
    )


async def handle_add_to_cart(query: Any, chat_id: int, index: int) -> None:
    session = session_for(chat_id)
    parts = session.get("parts", [])
    if index >= len(parts):
        await send_active_menu(
            query,
            chat_id,
            "القطعة دي مش متاحة دلوقتي. اختار قطعة تانية.",
            start_over_keyboard(),
        )
        return

    part = parts[index]
    CARTS.setdefault(chat_id, []).append(part)
    session["step"] = "cart"
    await send_active_menu(
        query,
        chat_id,
        f"تمت الإضافة للسلة! 🛒\n{format_part_label(part)} — {format_price(part['price_egp'])}",
        InlineKeyboardMarkup(
            [
                [InlineKeyboardButton("➕ ضيف قطع تانية", callback_data="more")],
                [InlineKeyboardButton("🛒 عرض السلة", callback_data="cart")],
                [InlineKeyboardButton("✅ إتمام الطلب", callback_data="checkout")],
                [InlineKeyboardButton("⬅️ رجوع لاختيار المورد", callback_data="back:supplier")],
            ]
        ),
    )


async def handle_checkout(query: Any, chat_id: int) -> None:
    if not CARTS.get(chat_id):
        await send_active_menu(
            query,
            chat_id,
            "السلة فاضية. اختار قطعة غيار عشان تضيفها.",
            InlineKeyboardMarkup(
                [
                    [InlineKeyboardButton("⬅️ رجوع للاختيارات", callback_data="resume")],
                    [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
                ]
            ),
        )
        return
    SESSIONS[chat_id]["step"] = "address"
    await send_active_menu(
        query,
        chat_id,
        "من فضلك اكتب عنوان التوصيل بالتفصيل (المنطقة، الشارع، رقم العمارة):",
        start_over_keyboard(),
    )


async def handle_address_input(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.effective_chat is None or update.effective_message is None:
        return
    chat_id = update.effective_chat.id
    session = SESSIONS.get(chat_id, {})
    address = (update.effective_message.text or "").strip()
    if session.get("step") != "address":
        await send_active_reply(
            update.effective_message,
            chat_id,
            "من فضلك استخدم الأزرار عشان تكمل الاختيار. ابعت /start لو عايز تبدأ من جديد.",
            start_over_keyboard(),
        )
        return
    if len(address) < 5:
        await send_active_reply(
            update.effective_message,
            chat_id,
            "العنوان محتاج تفاصيل أكتر. اكتب المنطقة والشارع ورقم العمارة:",
            start_over_keyboard(),
        )
        return

    cart = CARTS.get(chat_id, [])
    if not cart:
        session["step"] = "brand"
        await send_active_reply(
            update.effective_message,
            chat_id,
            "السلة فاضية. ابعت /start عشان تختار قطع الغيار.",
            start_over_keyboard(),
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
    await send_active_reply(
        update.effective_message,
        chat_id,
        "\n".join(receipt_lines),
        start_over_keyboard(),
    )
    await send_active_reply(
        update.effective_message,
        chat_id,
        "جاري البحث عن طيار قريب منك... 🏍️",
        start_over_keyboard(),
    )
    await asyncio.sleep(3)
    await send_active_reply(
        update.effective_message,
        chat_id,
        "تم العثور على طيار! أحمد هيسلمك قطع الغيار في خلال ساعة. تم تأكيد الأوردر! ✅",
        start_over_keyboard(),
    )
    active_message_id = SESSIONS[chat_id]["active_message_id"]
    CARTS[chat_id] = []
    SESSIONS[chat_id] = {
        "step": "brand",
        "active_message_id": active_message_id,
        "active_message_has_keyboard": True,
    }


async def handle_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or update.effective_chat is None:
        return
    chat_id = update.effective_chat.id
    data = query.data or ""
    session = SESSIONS.get(chat_id, {})
    if not callback_message_is_current(query, session):
        await reject_callback(
            query,
            "القائمة أقدم من 10 دقائق أو مش آخر قائمة. هتلاقي زرار لبدء جلسة جديدة.",
        )
        await send_new_session_prompt(context, chat_id)
        return

    if data == "reset":
        await query.answer()
        await clear_active_keyboard(query.get_bot(), chat_id, session)
        SESSIONS[chat_id] = {"step": "brand"}
        CARTS[chat_id] = []
        await show_brands(query, chat_id)
        return
    if data.startswith("back:"):
        target = data.partition(":")[2]
        previous_steps = {
            "brand": ("model",),
            "model": ("year",),
            "year": ("region",),
            "region": ("parts",),
            "parts": ("supplier",),
            "supplier": ("cart",),
        }
        session = session_for(chat_id)
        if target not in previous_steps or session.get("step") not in previous_steps[target]:
            await reject_callback(query, "الرجوع ده مش متاح في الاختيار الحالي.")
            return
        group_index = session.get("selected_part_group_index")
        groups = group_parts(session.get("parts", []))
        if target == "supplier" and (
            not isinstance(group_index, int)
            or group_index < 0
            or group_index >= len(groups)
        ):
            await reject_callback(query, "اختيار المورد مش متاح دلوقتي.")
            return
        await query.answer()
        if target == "brand":
            await show_brands(query, chat_id)
        elif target == "model":
            await show_models(query, chat_id)
        elif target == "year":
            await show_years(query, chat_id)
        elif target == "region":
            await show_regions(query, chat_id)
        elif target == "parts":
            session["step"] = "parts"
            session.pop("selected_part_group_index", None)
            await show_parts_page(query, chat_id, session.get("parts_page", 0))
        else:
            await show_supplier_options(query, chat_id, group_index)
        return
    if data == "more":
        if not all(key in session_for(chat_id) for key in ("brand", "model", "year")):
            await reject_callback(query, "ابعت /start عشان تبدأ اختيار جديد.")
            return
        await query.answer()
        await show_regions(query, chat_id)
        return
    if data == "cart":
        await query.answer()
        await show_cart(query, chat_id)
        return
    if data == "resume":
        await query.answer()
        await resume_selection(query, chat_id)
        return
    if data == "checkout":
        await query.answer()
        await handle_checkout(query, chat_id)
        return

    try:
        action, raw_index = data.split(":", 1)
        index = int(raw_index)
    except (ValueError, TypeError):
        await reject_callback(query, "الاختيار ده غير صحيح. ابعت /start وجرب تاني.")
        return

    session = session_for(chat_id)
    expected_step = {
        "brand": "brand",
        "model": "model",
        "year": "year",
        "region": "region",
        "part": "parts",
        "supplier": "supplier",
        "page": "parts",
    }.get(action)
    if expected_step is None or session.get("step") != expected_step or index < 0:
        await reject_callback(query, "الاختيار ده مش متاح في الرسالة الحالية.")
        return

    if action == "brand" and index >= 0:
        await query.answer()
        await handle_brand_selection(query, chat_id, index)
    elif action == "model" and index >= 0:
        await query.answer()
        await handle_model_selection(query, chat_id, index)
    elif action == "year" and index >= 0:
        await query.answer()
        await handle_year_selection(query, chat_id, index)
    elif action == "region" and index >= 0:
        await query.answer()
        await handle_region_selection(query, chat_id, index)
    elif action == "part":
        await query.answer()
        await show_supplier_options(query, chat_id, index)
    elif action == "supplier":
        group_index = session.get("selected_part_group_index")
        groups = group_parts(session.get("parts", []))
        if (
            not isinstance(group_index, int)
            or group_index < 0
            or group_index >= len(groups)
            or not any(
                offer["index"] == index
                for offer in groups[group_index]["offers"]
            )
        ):
            await reject_callback(query, "المورد ده مش متاح للقطعة المختارة.")
            return
        await query.answer()
        await handle_add_to_cart(query, chat_id, index)
    elif action == "page" and index >= 0:
        await query.answer()
        await show_parts_page(query, chat_id, index)
    else:
        await reject_callback(query, "الاختيار ده غير صحيح. ابعت /start وجرب تاني.")


async def show_cart(query: Any, chat_id: int) -> None:
    cart = CARTS.get(chat_id, [])
    if not cart:
        await send_active_menu(
            query,
            chat_id,
            "السلة فاضية. اختار قطعة غيار عشان تضيفها.",
            InlineKeyboardMarkup(
                [
                    [InlineKeyboardButton("⬅️ رجوع للاختيارات", callback_data="resume")],
                    [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
                ]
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
    await send_active_menu(
        query,
        chat_id,
        "\n".join(lines),
        InlineKeyboardMarkup(
            [
                [InlineKeyboardButton("⬅️ رجوع للاختيارات", callback_data="resume")],
                [InlineKeyboardButton("➕ ضيف قطع تانية", callback_data="more")],
                [InlineKeyboardButton("✅ إتمام الطلب", callback_data="checkout")],
                [InlineKeyboardButton("↩️ ابدأ من جديد", callback_data="reset")],
            ]
        ),
    )


async def resume_selection(query: Any, chat_id: int) -> None:
    session = session_for(chat_id)
    step = session.get("step")
    if step == "brand" or (step == "cart" and not session.get("parts")):
        await show_brands(query, chat_id)
    elif step == "model":
        await show_models(query, chat_id)
    elif step == "year":
        await show_years(query, chat_id)
    elif step == "region":
        await show_regions(query, chat_id)
    elif step in {"parts", "cart"}:
        session["step"] = "parts"
        await show_parts_page(query, chat_id, session.get("parts_page", 0))
    elif step == "supplier":
        group_index = session.get("selected_part_group_index")
        if not isinstance(group_index, int):
            await send_active_menu(
                query,
                chat_id,
                "اختيار المورد مش متاح دلوقتي. ابدأ الاختيار من جديد.",
                start_over_keyboard(),
            )
            return
        await show_supplier_options(query, chat_id, group_index)
    else:
        await send_active_menu(
            query,
            chat_id,
            "الرجوع للاختيارات مش متاح دلوقتي. ابدأ الاختيار من جديد.",
            start_over_keyboard(),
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
