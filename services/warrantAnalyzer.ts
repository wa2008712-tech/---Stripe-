
import { WarrantData, AnalysisResult } from '../types';
import { CONFIG } from '../constants';

export const analyzeRow = (row: WarrantData): AnalysisResult => {
  const result: AnalysisResult = {
    ...row,
    warrant_id: String(row.warrant_id).trim(),
    price: parseFloat(String(row.price || 0)),
    bid_price: parseFloat(String(row.bid_price || 0)),
    ask_price: parseFloat(String(row.ask_price || 0)),
    bid_volume: parseFloat(String(row.bid_volume || 0)),
    ask_volume: parseFloat(String(row.ask_volume || 0)),
    total_volume: parseFloat(String(row.total_volume || 0)),
    underlying_price: parseFloat(String(row.underlying_price || 0)),
    exercise_price: parseFloat(String(row.exercise_price || 0)),
    effective_leverage: parseFloat(String(row.effective_leverage || 0)),
    circulation_ratio: parseFloat(String(row.circulation_ratio || 0)),
    delta: row.delta ? parseFloat(String(row.delta)) : null,
    theta: row.theta ? parseFloat(String(row.theta)) : null,
    implied_volatility: parseFloat(String(row.implied_volatility || 0)),
    historical_volatility: row.historical_volatility ? parseFloat(String(row.historical_volatility)) : null,
    
    status: "PASS",
    final_score: CONFIG.BASE_SCORE,
    grade: "B",
    recommendation: "WATCH",
    flags: [],
    warnings: [],
    reject_reasons: [],
    computed: {}
  };

  const { issuer, bid_volume, ask_volume, bid_price, ask_price, total_volume } = result;

  // Module 1: 流動性檢查
  if (!row.__noOrderBook) {
    let minBidVol = 100;
    if (issuer?.includes("元大")) minBidVol = 200;
    if (issuer?.includes("統一")) minBidVol = 168;

    if (bid_volume < minBidVol) {
        if (bid_volume === 0 && total_volume > 0) {
            result.warnings.push("無掛單資料（僅有成交量）");
        } else if (bid_volume === 0 && total_volume === 0) {
            result.status = "REJECT";
            result.reject_reasons.push("造市量不足 (無掛單且無成交)");
        } else {
             result.status = "REJECT";
             result.reject_reasons.push(`造市量不足 (${bid_volume}<${minBidVol})`);
        }
    }

    if (ask_volume > bid_volume * 3 && bid_volume > 0) {
      result.warnings.push("賣壓過大");
      result.final_score -= CONFIG.SCORE_DEDUCTION.MED;
    }
  }

  if (result.circulation_ratio > 80) {
      result.warnings.push("流通比過高");
      result.final_score -= CONFIG.SCORE_DEDUCTION.HIGH;
  }

  // Module 2: Moneyness
  let moneyness_pct = row.moneyness_pct || 0;
  if (row.moneyness_raw_val !== undefined) {
      moneyness_pct = row.moneyness_raw_val; 
  } else if (row.moneyness_type === '價外') {
      moneyness_pct = -parseFloat(String(row.moneyness_val || 0));
  } else if (row.moneyness_type === '價內') {
      moneyness_pct = parseFloat(String(row.moneyness_val || 0));
  } else if (result.underlying_price > 0 && result.exercise_price > 0) {
      if (result.warrant_type === 'CALL') {
          moneyness_pct = ((result.underlying_price - result.exercise_price) / result.exercise_price) * 100;
      } else {
          moneyness_pct = ((result.exercise_price - result.underlying_price) / result.exercise_price) * 100;
      }
  }
  result.computed.moneyness_pct = moneyness_pct;
  
  if (moneyness_pct < -CONFIG.DEEP_OTM_PCT_LIMIT) {
      result.status = "REJECT";
      result.reject_reasons.push(`深度價外 (${Math.abs(moneyness_pct).toFixed(1)}%)`);
  }

  // Module 3: LSR Calculation
  let spread_ratio = 999;
  if (ask_price <= 0 || bid_price < 0) {
    if (ask_price === 0 && bid_price > 0) {
       result.warnings.push("無賣單報價");
       spread_ratio = 0;
    } else {
       if (bid_volume === 0 && total_volume > 0) {
           spread_ratio = 0; 
       } else {
           if (!row.__noOrderBook) {
             result.status = "REJECT";
             result.reject_reasons.push("報價異常");
           } else {
             spread_ratio = 0;
           }
       }
    }
  } else {
    spread_ratio = (ask_price - bid_price) / ask_price;
  }
  result.computed.spread_ratio = spread_ratio;

  const eff_lev = result.effective_leverage;
  let ls_ratio = 999;
  
  if (!eff_lev || eff_lev <= 0) {
    result.status = "REJECT";
    result.reject_reasons.push("槓桿異常");
  } else {
    ls_ratio = spread_ratio / eff_lev;
  }
  result.computed.leverage_spread_ratio = ls_ratio;

  if (ls_ratio < CONFIG.LSR_EXCELLENT) {
    result.final_score += 10;
    result.flags.push("優質差槓比");
  } else if (ls_ratio > CONFIG.LSR_REJECT) {
    if (bid_volume > 0 || !row.__noOrderBook) {
        result.status = "REJECT";
        result.reject_reasons.push(`差槓比過高 (${ls_ratio.toFixed(4)})`);
    }
  } else if (ls_ratio < 0.01) {
    result.final_score += 2;
  }

  if (eff_lev < 3 && eff_lev > 0) {
      result.warnings.push("實質槓桿過低");
      result.final_score -= CONFIG.SCORE_DEDUCTION.MED;
  }

  // Module 4: Volatility
  if (result.historical_volatility && result.historical_volatility > 0 && result.implied_volatility > 0) {
      const iv_hv_ratio = result.implied_volatility / result.historical_volatility;
      if (iv_hv_ratio > CONFIG.IV_HV_RATIO_REJECT) {
          result.warnings.push("隱波過高");
          result.final_score -= CONFIG.SCORE_DEDUCTION.HIGH;
      } else if (iv_hv_ratio > CONFIG.IV_HV_RATIO_WARN) {
          result.warnings.push("隱波偏高");
          result.final_score -= CONFIG.SCORE_DEDUCTION.MED;
      } else {
          result.flags.push("隱波合理");
          result.final_score += 2;
      }
  }

  if (CONFIG.BAD_ISSUERS.some(bi => issuer?.includes(bi))) {
    result.status = "REJECT";
    result.reject_reasons.push("黑名單券商");
  }

  // Module 5: Theta
  if (result.theta !== null) {
      const absTheta = Math.abs(result.theta);
      if (absTheta > CONFIG.THETA_WARNING) {
          result.warnings.push("Theta偏大"); 
          result.final_score -= CONFIG.SCORE_DEDUCTION.MED;
          if (absTheta > 0.05) {
             result.warnings.push("時間價值流失極快");
             result.final_score -= CONFIG.SCORE_DEDUCTION.HIGH;
          }
      }
  }

  // Module 6: Premium
  let prem_ratio = 999;
  if (result.underlying_price > 0 && result.price > 0) {
    if (result.warrant_type === 'CALL') {
       prem_ratio = ((result.price + result.exercise_price - result.underlying_price) / result.underlying_price) * 100;
    } 
  }
  
  if (prem_ratio !== 999) {
    result.computed.premium_ratio = parseFloat(prem_ratio.toFixed(2));
    if (prem_ratio > 10) {
      result.warnings.push("溢價過高");
      result.final_score -= CONFIG.SCORE_DEDUCTION.MED;
    } 
  }

  // Final Grade Logic
  if (result.status === "REJECT") {
    result.final_score = 0;
    result.grade = "D";
    result.recommendation = "REJECT";
  } else {
    result.final_score = Math.max(0, Math.min(100, result.final_score));
    if (result.final_score >= 85) result.grade = "A";
    else if (result.final_score >= 70) result.grade = "B";
    else if (result.final_score >= 50) result.grade = "C";
    else result.grade = "D";

    if (result.grade === "A" && (result.computed.leverage_spread_ratio || 1) < 0.005) {
        result.recommendation = "BUY";
    } else {
        result.recommendation = "WATCH";
    }
    if (result.warnings.length >= 2) result.recommendation = "WATCH";
  }

  return result;
};

export const smartSortComparator = (a: AnalysisResult, b: AnalysisResult) => {
    if (a.status === "PASS" && b.status !== "PASS") return -1;
    if (a.status !== "PASS" && b.status === "PASS") return 1;

    const lsrA = a.computed?.leverage_spread_ratio || 999;
    const lsrB = b.computed?.leverage_spread_ratio || 999;
    if (Math.abs(lsrA - lsrB) > 0.0002) { 
        return lsrA - lsrB; 
    }

    if (a.total_volume !== b.total_volume) {
        return b.total_volume - a.total_volume;
    }

    return (a.implied_volatility || 999) - (b.implied_volatility || 999);
};
