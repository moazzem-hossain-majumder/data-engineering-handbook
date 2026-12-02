-- TODO: Configure materialized='incremental', unique_key='invoice_id', incremental_strategy='delete+insert'
-- and add an incremental lookback filter block so reruns are idempotent.
SELECT
    o.invoice_id,
    o.customer_id,
    o.invoice_at,
    o.billing_country,
    o.total_amount
FROM {{ ref('stg_retail_orders') }} o
