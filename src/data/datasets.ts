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
};

export function resolveDatasets(ids: string[]): DatasetSpec[] {
  return ids.map((id) => DATASETS[id]).filter((spec): spec is DatasetSpec => Boolean(spec));
}
