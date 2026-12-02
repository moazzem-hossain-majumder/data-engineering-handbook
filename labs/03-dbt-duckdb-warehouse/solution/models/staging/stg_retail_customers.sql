SELECT
    CAST(customer_id AS BIGINT) AS customer_id,
    first_name,
    last_name,
    city,
    state,
    country,
    CAST(support_rep_id AS BIGINT) AS support_rep_id
FROM read_parquet('{{ env_var("DATA_DIR", "/data") }}/retail_customers.parquet')
