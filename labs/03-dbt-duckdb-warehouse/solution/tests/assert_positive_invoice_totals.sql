-- Fail if any invoice header total diverges from rolled-up order line items by > 0.01
SELECT
    invoice_id,
    total_amount,
    calculated_line_total
FROM {{ ref('fct_orders') }}
WHERE ABS(total_amount - calculated_line_total) > 0.01
