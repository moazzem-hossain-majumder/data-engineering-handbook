SELECT
    CAST(invoice_line_id AS BIGINT) AS invoice_line_id,
    CAST(invoice_id AS BIGINT) AS invoice_id,
    CAST(track_id AS BIGINT) AS track_id,
    ROUND(CAST(unit_price AS DOUBLE), 2) AS unit_price,
    CAST(quantity AS BIGINT) AS quantity,
    ROUND(CAST(unit_price * quantity AS DOUBLE), 2) AS line_total
FROM read_parquet('{{ env_var("DATA_DIR", "/data") }}/retail_order_items.parquet')
