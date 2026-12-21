"""
Stock handling for online (customer storefront) orders.

Pickup and delivery orders placed on the website are fulfilled from a
single branch. By default that is branch ID 2; set ONLINE_ORDER_BRANCH_ID
to use a different branch without changing code.

Stock for these orders comes from BranchProductStock, the same quantity the
POS and branch inventory screens use. Product.stock (general inventory) is
not touched. Batch balances follow branch stock through the existing
reconcile_batch_balances_to_branch_stock() step that runs on POS sales.

Callers own the surrounding database transaction: nothing here commits.
"""

import logging
import os
from decimal import Decimal

from sqlalchemy import select

from extensions import db
from models.branch import Branch
from models.branch_product_stock import BranchProductStock


logger = logging.getLogger(__name__)

DEFAULT_ONLINE_BRANCH_ID = 2
QUANTITY_PLACES = Decimal("0.001")
ZERO = Decimal("0.000")


class OnlineStockError(ValueError):
    """A stock problem whose message is safe to show to the user."""


def get_online_branch_id():
    """Return the branch that fulfils online orders."""

    raw = os.getenv("ONLINE_ORDER_BRANCH_ID")

    if raw is None or not raw.strip():
        return DEFAULT_ONLINE_BRANCH_ID

    try:
        branch_id = int(raw.strip())
    except ValueError:
        branch_id = 0

    if branch_id <= 0:
        raise RuntimeError(
            "ONLINE_ORDER_BRANCH_ID must be a positive whole number."
        )

    return branch_id


def format_quantity(value):
    """Format a stock quantity without trailing zeros (5.000 -> 5)."""

    text = f"{Decimal(str(value)):f}"

    if "." in text:
        text = text.rstrip("0").rstrip(".")

    return text or "0"


def _to_decimal(value):
    return Decimal(str(value if value is not None else "0"))


def online_branch_is_available():
    """True when the online order branch exists and is active."""

    branch = db.session.get(Branch, get_online_branch_id())

    return branch is not None and bool(branch.is_active)


def get_online_stock_levels(product_ids=None):
    """
    Return {product_id: quantity} available to online orders.

    Used to show storefront availability. An inactive or missing online
    branch has no stock, so everything shows as unavailable.
    """

    branch = db.session.get(Branch, get_online_branch_id())

    if branch is None or not branch.is_active:
        return {}

    statement = select(
        BranchProductStock.product_id,
        BranchProductStock.quantity,
    ).where(BranchProductStock.branch_id == branch.id)

    if product_ids is not None:
        statement = statement.where(
            BranchProductStock.product_id.in_(list(product_ids))
        )

    return {
        product_id: _to_decimal(quantity)
        for product_id, quantity in db.session.execute(statement).all()
    }


def reserve_online_stock(requested_quantities, products_by_id):
    """
    Check and deduct stock for a new online order.

    requested_quantities: {product_id: whole-number quantity}
    products_by_id:       {product_id: Product}, used for error messages

    Every product is checked before anything is deducted, so a failure
    leaves branch stock unchanged. Returns the branch ID the stock was
    taken from; the caller stores it on the order so a cancellation can
    return the stock to the same place.
    """

    branch_id = get_online_branch_id()
    branch = db.session.get(Branch, branch_id)

    if branch is None or not branch.is_active:
        logger.error(
            "Online order branch %s is missing or inactive.", branch_id
        )
        raise OnlineStockError(
            "Online ordering is temporarily unavailable. "
            "Please try again later."
        )

    product_ids = sorted(requested_quantities)

    stock_rows = db.session.execute(
        select(BranchProductStock)
        .where(
            BranchProductStock.branch_id == branch_id,
            BranchProductStock.product_id.in_(product_ids),
        )
        .order_by(BranchProductStock.product_id)
        .with_for_update()
    ).scalars().all()

    rows_by_product = {row.product_id: row for row in stock_rows}

    for product_id in product_ids:
        needed = _to_decimal(requested_quantities[product_id])
        row = rows_by_product.get(product_id)
        available = _to_decimal(row.quantity) if row is not None else ZERO

        if available < needed:
            raise OnlineStockError(
                f"Not enough stock for {products_by_id[product_id].name}. "
                f"Available: {format_quantity(available)}."
            )

    for product_id in product_ids:
        row = rows_by_product[product_id]

        row.quantity = (
            _to_decimal(row.quantity)
            - _to_decimal(requested_quantities[product_id])
        ).quantize(QUANTITY_PLACES)

    return branch_id


def release_online_stock(branch_id, order_items):
    """
    Return a cancelled online order's stock to the branch it came from.

    order_items: the order's OrderItem rows.
    """

    quantities = {}

    for item in order_items:
        quantities[item.product_id] = (
            quantities.get(item.product_id, ZERO)
            + _to_decimal(item.quantity)
        )

    if not quantities:
        return

    stock_rows = db.session.execute(
        select(BranchProductStock)
        .where(
            BranchProductStock.branch_id == branch_id,
            BranchProductStock.product_id.in_(sorted(quantities)),
        )
        .order_by(BranchProductStock.product_id)
        .with_for_update()
    ).scalars().all()

    rows_by_product = {row.product_id: row for row in stock_rows}

    for product_id in quantities:
        if product_id not in rows_by_product:
            raise OnlineStockError(
                "Stock could not be restored because the branch has no "
                "stock record for a product in this order."
            )

    for product_id, quantity in quantities.items():
        row = rows_by_product[product_id]

        row.quantity = (
            _to_decimal(row.quantity) + quantity
        ).quantize(QUANTITY_PLACES)
