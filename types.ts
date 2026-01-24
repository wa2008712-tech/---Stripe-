
export interface WarrantData {
  warrant_id: string;
  issuer: string;
  warrant_type: 'CALL' | 'PUT' | 'UNKNOWN';
  price: number;
  bid_price: number;
  ask_price: number;
  bid_volume: number;
  ask_volume: number;
  total_volume: number;
  underlying_price: number;
  exercise_price: number;
  effective_leverage: number;
  delta: number | null;
  theta: number | null;
  implied_volatility: number;
  historical_volatility: number | null;
  circulation_ratio: number;
  moneyness_pct?: number;
  moneyness_raw_val?: number;
  moneyness_val?: number;
  moneyness_type?: string;
  __noOrderBook?: boolean;
}

export interface AnalysisResult extends WarrantData {
  status: 'PASS' | 'REJECT';
  final_score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  recommendation: 'BUY' | 'WATCH' | 'REJECT';
  flags: string[];
  warnings: string[];
  reject_reasons: string[];
  computed: {
    moneyness_pct?: number;
    spread_ratio?: number;
    leverage_spread_ratio?: number;
    premium_ratio?: number;
  };
}

export type SortField = 'score' | 'smart' | 'spread' | 'leverage' | 'price' | 'vol';
export type SortOrder = 'asc' | 'desc';
