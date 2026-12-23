-- Remove empty duplicate branch stock rows left behind by interbranch transfers.
--
-- Problem: the same item is often stored as two product records (for example
-- "KC ginger 250ml" id 51 and "KC Ginger 250ml" id 91). Past transfers sent
-- stock to the "other" record, so one branch listed the item twice: one row with
-- the stock and an empty twin at 0.
--
-- This removes only branch-list rows that are empty (quantity 0), have no
-- batch with remaining quantity, and whose twin row exists in the same branch.
-- Products, stock quantities, sales, batches and transfer history are NOT
-- changed. The removed rows are first copied to
-- public.removed_branch_stock_20261223.
--
-- Applied to the live database on 2026-12-23 (9 rows). Not removed, because
-- their price or cost differs and need a decision:
--   * Water 1 Ltr, branch 2: product 126 (price 80) vs product 121 (price 100)
--   * Viceroy 750ml, branch 2: product 123 (cost 1240) vs product 114 (cost 839)
--
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.removed_branch_stock_20261223
  (LIKE public.branch_product_stock INCLUDING DEFAULTS);
ALTER TABLE public.removed_branch_stock_20261223 ENABLE ROW LEVEL SECURITY;

WITH candidates (branch_id, product_id, keep_product_id) AS (
  VALUES (1,111,71),(1,83,33),(1,91,51),(1,116,37),(1,107,48),
         (1,106,47),(1,27,79),(2,90,57),(2,130,128)
),
removable AS (
  SELECT s.*
  FROM public.branch_product_stock s
  JOIN candidates c
    ON c.branch_id = s.branch_id AND c.product_id = s.product_id
  WHERE s.quantity = 0
    AND NOT EXISTS (
      SELECT 1 FROM public.stock_batches b
      WHERE b.branch_id = s.branch_id
        AND b.product_id = s.product_id
        AND b.remaining_quantity > 0
    )
    AND EXISTS (
      SELECT 1 FROM public.branch_product_stock k
      WHERE k.branch_id = c.branch_id
        AND k.product_id = c.keep_product_id
    )
),
archived AS (
  INSERT INTO public.removed_branch_stock_20261223
  SELECT * FROM removable
  RETURNING id
)
DELETE FROM public.branch_product_stock
WHERE id IN (SELECT id FROM archived);

-- To undo (puts the rows back with their original ids):
--   INSERT INTO public.branch_product_stock
--   SELECT * FROM public.removed_branch_stock_20261223 r
--   WHERE NOT EXISTS (SELECT 1 FROM public.branch_product_stock s WHERE s.id = r.id);
