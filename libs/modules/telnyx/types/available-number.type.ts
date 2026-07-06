export interface TelnyxCostInformation {
  upfront_cost: string;
  monthly_cost: string;
  currency: string;
}

export interface TelnyxFeature {
  name: string;
}

export interface TelnyxRegionInformation {
  region_type: 'country_code' | 'rate_center' | 'state' | 'location';
  region_name: string;
}

export interface TelnyxAvailableNumber {
  best_effort: boolean;
  record_type: 'available_phone_number';
  phone_number_type: string;
  quickship: boolean;
  vanity_format: string | null;
  region_information: TelnyxRegionInformation[];
  cost_information: TelnyxCostInformation;
  features: TelnyxFeature[];
  reservable: boolean;
  phone_number: string;
}

export interface TelnyxAvailableNumbersMeta {
  total_results: number;
  best_effort_results: number;
}

export interface TelnyxAvailableNumbersResponse {
  data: TelnyxAvailableNumber[];
  meta: TelnyxAvailableNumbersMeta;
  metadata: TelnyxAvailableNumbersMeta;
}
