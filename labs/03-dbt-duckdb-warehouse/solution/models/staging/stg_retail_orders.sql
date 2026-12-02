SELECT
    CAST(invoice_id AS BIGINT) AS invoice_id,
    CAST(customer_id AS BIGINT) AS customer_id,
    CAST(invoice_at AS TIMESTAMP) AS invoice_at,
    billing_city,
    billing_country,
    ROUND(CAST(total AS DOUBLE), 2) AS total_amount
FROM read_parquet('{{ env_var("DATA_DIR", "/data") }}/retail_orders.parquet')
