export interface DatasetColumn {
  name: string;
  type: string;
  description: string;
}

export interface DatasetSpec {
  id: string;
  tableName: string;
  fileName: string;
  title: string;
  license: string;
  columns: DatasetColumn[];
}

export const DATASETS: Record<string, DatasetSpec> = {
  nyc_yellow_taxi: {
    id: 'nyc_yellow_taxi',
    tableName: 'nyc_yellow_taxi',
    fileName: 'nyc_yellow_taxi.parquet',
    title: 'NYC Yellow Taxi Trips (Jan 2024 Sample)',
    license: 'City of New York Terms of Use',
    columns: [
      { name: 'vendor_id', type: 'INTEGER', description: 'TPEP provider code (1 or 2)' },
      { name: 'pickup_at', type: 'TIMESTAMP', description: 'Trip meter start timestamp' },
      { name: 'dropoff_at', type: 'TIMESTAMP', description: 'Trip meter stop timestamp' },
      { name: 'passenger_count', type: 'INTEGER', description: 'Driver-entered passenger count' },
      { name: 'trip_distance', type: 'DOUBLE', description: 'Trip distance in miles' },
      { name: 'ratecode_id', type: 'INTEGER', description: 'Final rate code in effect' },
      { name: 'pu_location_id', type: 'INTEGER', description: 'Pickup TLC taxi zone ID' },
      { name: 'do_location_id', type: 'INTEGER', description: 'Dropoff TLC taxi zone ID' },
      {
        name: 'payment_type',
        type: 'INTEGER',
        description: '1=Card, 2=Cash, 3=No charge, 4=Dispute',
      },
      { name: 'fare_amount', type: 'DOUBLE', description: 'Base time-and-distance fare ($)' },
      { name: 'tip_amount', type: 'DOUBLE', description: 'Recorded tip amount ($)' },
      { name: 'tolls_amount', type: 'DOUBLE', description: 'Total tolls paid ($)' },
      { name: 'total_amount', type: 'DOUBLE', description: 'Total charged to passenger ($)' },
    ],
  },
  nyc_taxi_zones: {
    id: 'nyc_taxi_zones',
    tableName: 'nyc_taxi_zones',
    fileName: 'nyc_taxi_zones.parquet',
    title: 'NYC TLC Taxi Zone Lookup',
    license: 'City of New York Terms of Use',
    columns: [
      { name: 'location_id', type: 'INTEGER', description: 'Unique TLC zone identifier' },
      { name: 'borough', type: 'VARCHAR', description: 'NYC borough name' },
      { name: 'zone', type: 'VARCHAR', description: 'Neighborhood / zone name' },
      { name: 'service_zone', type: 'VARCHAR', description: 'TLC service zone category' },
    ],
  },
  usgs_earthquakes: {
    id: 'usgs_earthquakes',
    tableName: 'usgs_earthquakes',
    fileName: 'usgs_earthquakes.parquet',
    title: 'USGS Earthquake Catalog (Q1 2024, M>=2.5)',
    license: 'U.S. Public Domain',
    columns: [
      { name: 'id', type: 'VARCHAR', description: 'Unique USGS event ID' },
      { name: 'occurred_at', type: 'TIMESTAMP', description: 'UTC event timestamp' },
      { name: 'latitude', type: 'DOUBLE', description: 'Decimal latitude' },
      { name: 'longitude', type: 'DOUBLE', description: 'Decimal longitude' },
      { name: 'depth_km', type: 'DOUBLE', description: 'Event depth in kilometers' },
      { name: 'magnitude', type: 'DOUBLE', description: 'Reported earthquake magnitude' },
      { name: 'mag_type', type: 'VARCHAR', description: 'Magnitude calculation scale' },
      { name: 'place', type: 'VARCHAR', description: 'Nearest named geographic region' },
      { name: 'event_type', type: 'VARCHAR', description: 'Event classification' },
      { name: 'status', type: 'VARCHAR', description: 'Review status (reviewed or automatic)' },
    ],
  },
  open_meteo_weather: {
    id: 'open_meteo_weather',
    tableName: 'open_meteo_weather',
    fileName: 'open_meteo_weather.parquet',
    title: 'Open-Meteo Daily Weather (2024, 4 Cities)',
    license: 'CC BY 4.0',
    columns: [
      { name: 'city', type: 'VARCHAR', description: 'New York, London, Tokyo, or San Francisco' },
      { name: 'latitude', type: 'DOUBLE', description: 'Station grid latitude' },
      { name: 'longitude', type: 'DOUBLE', description: 'Station grid longitude' },
      { name: 'obs_date', type: 'DATE', description: 'Calendar observation date (UTC)' },
      { name: 'temp_max_c', type: 'DOUBLE', description: 'Daily maximum temperature (C)' },
      { name: 'temp_min_c', type: 'DOUBLE', description: 'Daily minimum temperature (C)' },
      { name: 'precip_mm', type: 'DOUBLE', description: 'Daily precipitation sum (mm)' },
      { name: 'wind_max_kmh', type: 'DOUBLE', description: 'Max 10m wind speed (km/h)' },
    ],
  },
  github_events: {
    id: 'github_events',
    tableName: 'github_events',
    fileName: 'github_events.parquet',
    title: 'GitHub Archive Public Event Stream (2024-01-15 Sample)',
    license: 'CC BY 4.0',
    columns: [
      { name: 'event_id', type: 'VARCHAR', description: 'Unique GitHub event identifier' },
      {
        name: 'event_type',
        type: 'VARCHAR',
        description: 'PushEvent, PullRequestEvent, IssuesEvent, etc.',
      },
      { name: 'created_at', type: 'TIMESTAMP', description: 'UTC event timestamp' },
      { name: 'actor_id', type: 'BIGINT', description: 'GitHub actor numeric ID' },
      { name: 'actor_login', type: 'VARCHAR', description: 'Actor GitHub username' },
      { name: 'repo_id', type: 'BIGINT', description: 'Target repository numeric ID' },
      { name: 'repo_name', type: 'VARCHAR', description: 'owner/repo slug' },
      {
        name: 'org_login',
        type: 'VARCHAR',
        description: 'Organization login when owned by an org (nullable)',
      },
      { name: 'is_public', type: 'BOOLEAN', description: 'Whether event is public' },
      {
        name: 'payload_action',
        type: 'VARCHAR',
        description: 'Action verb for PR/issue events (nullable)',
      },
      { name: 'commit_count', type: 'BIGINT', description: 'Push payload commit count (nullable)' },
      { name: 'ref_type', type: 'VARCHAR', description: 'Created/deleted ref kind (nullable)' },
    ],
  },
  wikimedia_pageviews: {
    id: 'wikimedia_pageviews',
    tableName: 'wikimedia_pageviews',
    fileName: 'wikimedia_pageviews.parquet',
    title: 'Wikimedia English Pageviews (2024-01-15 15:00 UTC Sample)',
    license: 'CC0 1.0 Public Domain',
    columns: [
      { name: 'hour_utc', type: 'TIMESTAMP', description: 'Hourly dump bucket timestamp (UTC)' },
      { name: 'project', type: 'VARCHAR', description: 'Wikipedia edition (en or en.m)' },
      { name: 'page_title', type: 'VARCHAR', description: 'URL-decoded page title slug' },
      { name: 'views', type: 'BIGINT', description: 'Hourly page view count (>= 40)' },
      {
        name: 'response_bytes',
        type: 'BIGINT',
        description: 'Legacy byte counter from dump format',
      },
    ],
  },
  world_bank_indicators: {
    id: 'world_bank_indicators',
    tableName: 'world_bank_indicators',
    fileName: 'world_bank_indicators.parquet',
    title: 'World Bank Country Indicators (2015-2023)',
    license: 'CC BY 4.0',
    columns: [
      { name: 'country_code', type: 'VARCHAR', description: 'ISO 3-letter country code' },
      { name: 'country_name', type: 'VARCHAR', description: 'Country display name' },
      { name: 'region', type: 'VARCHAR', description: 'World Bank geographic region' },
      { name: 'income_group', type: 'VARCHAR', description: 'World Bank income classification' },
      { name: 'year', type: 'BIGINT', description: 'Calendar year (2015 to 2023)' },
      { name: 'gdp_usd', type: 'DOUBLE', description: 'Nominal GDP in current USD (nullable)' },
      { name: 'population', type: 'BIGINT', description: 'Total population (nullable)' },
      {
        name: 'internet_users_pct',
        type: 'DOUBLE',
        description: 'Internet penetration % of population (nullable)',
      },
    ],
  },
  telco_customer_churn: {
    id: 'telco_customer_churn',
    tableName: 'telco_customer_churn',
    fileName: 'telco_customer_churn.parquet',
    title: 'IBM Telco Customer Churn Dataset',
    license: 'Apache 2.0',
    columns: [
      { name: 'customer_id', type: 'VARCHAR', description: 'Unique subscriber ID' },
      { name: 'gender', type: 'VARCHAR', description: 'Subscriber gender' },
      { name: 'senior_citizen', type: 'BOOLEAN', description: 'Whether age >= 65' },
      { name: 'partner', type: 'BOOLEAN', description: 'Has partner' },
      { name: 'dependents', type: 'BOOLEAN', description: 'Has dependents' },
      { name: 'tenure_months', type: 'BIGINT', description: 'Months subscribed' },
      { name: 'phone_service', type: 'BOOLEAN', description: 'Phone line enabled' },
      { name: 'internet_service', type: 'VARCHAR', description: 'DSL, Fiber optic, or No' },
      {
        name: 'contract_type',
        type: 'VARCHAR',
        description: 'Month-to-month, One year, or Two year',
      },
      { name: 'paperless_billing', type: 'BOOLEAN', description: 'Electronic billing enabled' },
      { name: 'payment_method', type: 'VARCHAR', description: 'Billing payment channel' },
      { name: 'monthly_charges', type: 'DOUBLE', description: 'Current monthly charge ($)' },
      {
        name: 'total_charges',
        type: 'DOUBLE',
        description: 'Cumulative lifetime charges (nullable)',
      },
      { name: 'churned', type: 'BOOLEAN', description: 'Whether customer churned' },
    ],
  },
  retail_customers: {
    id: 'retail_customers',
    tableName: 'retail_customers',
    fileName: 'retail_customers.parquet',
    title: 'Chinook Digital Store Customers',
    license: 'MIT',
    columns: [
      { name: 'customer_id', type: 'BIGINT', description: 'Primary key customer identifier' },
      { name: 'first_name', type: 'VARCHAR', description: 'Customer first name' },
      { name: 'last_name', type: 'VARCHAR', description: 'Customer last name' },
      { name: 'city', type: 'VARCHAR', description: 'Customer city' },
      { name: 'state', type: 'VARCHAR', description: 'State or province code (nullable)' },
      { name: 'country', type: 'VARCHAR', description: 'Customer country' },
      { name: 'support_rep_id', type: 'BIGINT', description: 'Assigned support agent employee ID' },
    ],
  },
  retail_orders: {
    id: 'retail_orders',
    tableName: 'retail_orders',
    fileName: 'retail_orders.parquet',
    title: 'Chinook Digital Store Invoices',
    license: 'MIT',
    columns: [
      { name: 'invoice_id', type: 'BIGINT', description: 'Primary key invoice identifier' },
      { name: 'customer_id', type: 'BIGINT', description: 'Foreign key to retail_customers' },
      { name: 'invoice_at', type: 'TIMESTAMP', description: 'Invoice timestamp' },
      { name: 'billing_city', type: 'VARCHAR', description: 'Billing city' },
      { name: 'billing_country', type: 'VARCHAR', description: 'Billing country' },
      { name: 'total', type: 'DOUBLE', description: 'Invoice total amount ($)' },
    ],
  },
  retail_order_items: {
    id: 'retail_order_items',
    tableName: 'retail_order_items',
    fileName: 'retail_order_items.parquet',
    title: 'Chinook Digital Store Invoice Line Items',
    license: 'MIT',
    columns: [
      { name: 'invoice_line_id', type: 'BIGINT', description: 'Primary key line-item identifier' },
      { name: 'invoice_id', type: 'BIGINT', description: 'Foreign key to retail_orders' },
      { name: 'track_id', type: 'BIGINT', description: 'Foreign key to retail_tracks' },
      { name: 'unit_price', type: 'DOUBLE', description: 'Track unit price at purchase ($)' },
      { name: 'quantity', type: 'BIGINT', description: 'Units purchased' },
    ],
  },
  retail_tracks: {
    id: 'retail_tracks',
    tableName: 'retail_tracks',
    fileName: 'retail_tracks.parquet',
    title: 'Chinook Digital Store Track Catalog',
    license: 'MIT',
    columns: [
      { name: 'track_id', type: 'BIGINT', description: 'Primary key track identifier' },
      { name: 'track_name', type: 'VARCHAR', description: 'Track title' },
      { name: 'album_id', type: 'BIGINT', description: 'Album identifier' },
      { name: 'album_title', type: 'VARCHAR', description: 'Album title' },
      { name: 'artist_id', type: 'BIGINT', description: 'Artist identifier' },
      { name: 'artist_name', type: 'VARCHAR', description: 'Artist name' },
      { name: 'genre_name', type: 'VARCHAR', description: 'Music or media genre name' },
      { name: 'media_type', type: 'VARCHAR', description: 'Audio/video encoding format' },
      { name: 'milliseconds', type: 'BIGINT', description: 'Track duration in milliseconds' },
      { name: 'bytes', type: 'BIGINT', description: 'Media size in bytes (nullable)' },
      { name: 'unit_price', type: 'DOUBLE', description: 'Catalog unit price ($)' },
    ],
  },
};

export function resolveDatasets(ids: string[]): DatasetSpec[] {
  return ids.map((id) => DATASETS[id]).filter((spec): spec is DatasetSpec => Boolean(spec));
}
