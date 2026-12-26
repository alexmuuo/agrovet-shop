-- Remove the two same-branch duplicates the admin chose to drop (branch 2).
--
--   * Water 1 Ltr: product 126 (price 80) removed; product 121 (price 100) kept.
--     Product 126 had no stock, batches, movements, sales or transfers, so it is
--     also switched off (is_active = false, the same thing the app's delete
--     button does).
--   * Viceroy 750ml: the lower-cost record, product 114 (cost 839), removed from
--     branch 2's stock list; product 123 (cost 1240) kept. Product 114 itself is
--     NOT touched: it stays in branch 1 and all its sales, batches, movements and
--     transfer history are unchanged.
--
-- Only rows with quantity 0 and no batch with remaining quantity are removed.
-- The removed rows are first copied to public.removed_branch_stock_20261226.
--
-- Applied to the live database on 2026-12-26 (2 rows: branch_product_stock ids
-- 120 and 129). Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.removed_branch_stock_20261226
  (LIKE public.branch_product_stock INCLUDING DEFAULTS);
ALTER TABLE public.removed_branch_stock_20261226 ENABLE ROW LEVEL SECURITY;

WITH removable AS (
  SELECT s.*
  FROM public.branch_product_stock s
  WHERE s.branch_id = 2
    AND s.product_id IN (126, 114)
    AND s.quantity = 0
    AND NOT EXISTS (
      SELECT 1 FROM public.stock_batches b
      WHERE b.branch_id = s.branch_id
        AND b.product_id = s.product_id
        AND b.remaining_quantity > 0
    )
),
archived AS (
  INSERT INTO public.removed_branch_stock_20261226
  SELECT * FROM removable
  RETURNING id
)
DELETE FROM public.branch_product_stock
WHERE id IN (SELECT id FROM archived);

UPDATE public.products SET is_active = false WHERE id = 126;

-- To undo (puts the rows back with their original ids):
--   INSERT INTO public.branch_product_stock
--   SELECT * FROM public.removed_branch_stock_20261226 r
--   WHERE NOT EXISTS (SELECT 1 FROM public.branch_product_stock s WHERE s.id = r.id);
--   UPDATE public.products SET is_active = true WHERE id = 126;
