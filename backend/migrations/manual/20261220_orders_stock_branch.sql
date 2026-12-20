-- Online orders are fulfilled from one branch (branch 2 by default).
-- orders.stock_branch_id records which branch an order's stock was taken
-- from, so cancelling the order returns the stock to the same place.
--
-- Existing orders keep NULL: they were taken from general inventory
-- (products.stock) and are restored there if cancelled, as before.
--
-- Safe to run in the Supabase SQL Editor, and safe to run twice.
-- RUN THIS BEFORE DEPLOYING THE BACKEND CHANGE: the app reads this column
-- on every orders query and will error until it exists.

BEGIN;

ALTER TABLE IF EXISTS public.orders
    ADD COLUMN IF NOT EXISTS stock_branch_id INTEGER
    REFERENCES public.branches (id) ON DELETE SET NULL;

COMMIT;

-- Verify:
SELECT
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'orders'
  AND column_name = 'stock_branch_id';

-- Check that branch 2 exists, is active, and has stock rows:
SELECT b.id, b.name, b.code, b.is_active, COUNT(s.id) AS products_with_stock
FROM public.branches b
LEFT JOIN public.branch_product_stock s ON s.branch_id = b.id
WHERE b.id = 2
GROUP BY b.id, b.name, b.code, b.is_active;
