{% snapshot snap_customers %}

{{
    config(
      target_schema='snapshots',
      unique_key='customer_id',
      strategy='check',
      check_cols=['city', 'country']
    )
}}

SELECT
    customer_id,
    first_name,
    last_name,
    city,
    country
FROM {{ ref('stg_retail_customers') }}

{% endsnapshot %}
