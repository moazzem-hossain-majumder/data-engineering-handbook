{{
  config(
    materialized='incremental',
    unique_key='invoice_id',
    incremental_strategy='delete+insert'
  )
}}

WITH item_rollups AS (
    SELECT
        invoice_id,
        SUM(quantity) AS total_units,
        ROUND(SUM(line_total), 2) AS calculated_line_total
    FROM {{ ref('stg_retail_order_items') }}
    GROUP BY invoice_id
)
SELECT
    o.invoice_id,
    o.customer_id,
    o.invoice_at,
    o.billing_country,
    o.total_amount,
    COALESCE(i.total_units, 0) AS total_units,
    COALESCE(i.calculated_line_total, 0.0) AS calculated_line_total
FROM {{ ref('stg_retail_orders') }} o
LEFT JOIN item_rollups i ON o.invoice_id = i.invoice_id
{% if is_incremental() %}
WHERE o.invoice_at >= (SELECT MAX(invoice_at) - INTERVAL '3 days' FROM {{ this }})
{% endif %}
