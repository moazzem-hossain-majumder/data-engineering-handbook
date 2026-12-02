WITH order_totals AS (
    SELECT
        customer_id,
        COUNT(*) AS lifetime_orders,
        ROUND(SUM(total_amount), 2) AS lifetime_spend,
        MIN(invoice_at) AS first_order_at,
        MAX(invoice_at) AS latest_order_at
    FROM {{ ref('stg_retail_orders') }}
    GROUP BY customer_id
)
SELECT
    c.customer_id,
    c.first_name,
    c.last_name,
    c.city,
    c.country,
    COALESCE(o.lifetime_orders, 0) AS lifetime_orders,
    COALESCE(o.lifetime_spend, 0.0) AS lifetime_spend,
    o.first_order_at,
    o.latest_order_at
FROM {{ ref('stg_retail_customers') }} c
LEFT JOIN order_totals o ON c.customer_id = o.customer_id
