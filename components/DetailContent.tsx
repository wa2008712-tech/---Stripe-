
import React from 'react';
import { Info, Calculator, TrendingUp } from 'lucide-react';
import { AnalysisResult } from '../types';
import { CONFIG } from '../constants';

interface DetailContentProps {
  row: AnalysisResult;
  gridClass?: string;
}

const DetailContent: React.FC<DetailContentProps> = ({ row, gridClass = "grid-cols-1 md:grid-cols-3" }) => {
  const getValueClass = (val: number | undefined | null, type: 'spread' | 'leverage' | 'premium') => {
    if (val === undefined || val === null || isNaN(val)) return "text-gray-400";
    switch(type) {
      case 'spread': return val > 0.02 ? "text-red-600 font-bold" : "text-slate-700";
      case 'leverage': return val < 0.003 ? "text-green-600 font-bold" : (val > 0.01 ? "text-red-600" : "text-slate-700");
      case 'premium': return val > 10 ? "text-red-600 font-bold" : (val > 5 ? "text-orange-500" : "text-slate-700");
      default: return "text-slate-700";
    }
  };

  return (
    <div className={`grid ${gridClass} gap-6 text-sm`}>
      <div className="space-y-3 bg-white p-4 rounded border border-slate-200 shadow-sm">
        <h4 className="font-bold text-slate-500 flex items-center gap-2 border-b pb-2 mb-2">
          <Info size={14}/> 市場報價結構
        </h4>
        <div className="grid grid-cols-2 gap-y-2">
          <div className="text-slate-500 text-xs">買價 (Bid):</div>
          <div className="font-mono text-right">{row.bid_price || '-'}</div>
          <div className="text-slate-500 text-xs">賣價 (Ask):</div>
          <div className="font-mono text-right">{row.ask_price || '-'}</div>
          <div className="text-slate-500 text-xs">買量:</div>
          <div className={`font-mono text-right ${row.bid_volume < 100 ? 'text-red-600 font-bold' : ''}`}>
            {row.bid_volume || 0}
          </div>
          <div className="text-slate-500 text-xs">賣量:</div>
          <div className="font-mono text-right">{row.ask_volume || 0}</div>
          <div className="text-slate-500 text-xs">價差比 (Spread):</div>
          <div className={`font-mono text-right ${getValueClass(row.computed?.spread_ratio, 'spread')}`}>
            {(row.computed?.spread_ratio ? row.computed.spread_ratio * 100 : 0).toFixed(2)}%
          </div>
        </div>
      </div>

      <div className="space-y-3 bg-white p-4 rounded border border-slate-200 shadow-sm">
        <h4 className="font-bold text-slate-500 flex items-center gap-2 border-b pb-2 mb-2">
          <Calculator size={14}/> 風險係數 (Greeks)
        </h4>
        <div className="grid grid-cols-2 gap-y-2">
          <div className="text-slate-500 text-xs">有效槓桿:</div>
          <div className="font-mono font-bold text-blue-600 text-right">{row.effective_leverage?.toFixed(2)}</div>
          
          <div className="text-slate-500 text-xs">SIV (賣出隱波):</div>
          <div className="font-mono text-right">{row.implied_volatility ? (row.implied_volatility * 100).toFixed(1) : '-'}%</div>

          <div className="text-slate-500 text-xs">歷史波動率 (HV):</div>
          <div className="font-mono text-right">{row.historical_volatility ? (row.historical_volatility * 100).toFixed(1) : '-'}%</div>

          <div className="text-slate-500 text-xs">Theta:</div>
          <div className={`font-mono text-right ${Math.abs(row.theta || 0) > CONFIG.THETA_WARNING ? 'text-red-600' : ''}`}>
            {row.theta ? row.theta.toFixed(4) : '-'}
          </div>
          
          <div className="text-slate-500 text-xs">Delta:</div>
          <div className="font-mono text-right">{row.delta ? row.delta.toFixed(4) : '-'}</div>
        </div>
      </div>

      <div className="space-y-3 bg-white p-4 rounded border border-slate-200 shadow-sm">
        <h4 className="font-bold text-slate-500 flex items-center gap-2 border-b pb-2 mb-2">
          <TrendingUp size={14}/> 核心評分指標
        </h4>
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-slate-500 text-xs">差槓比 (L/S Ratio):</span>
            <span className={`font-mono text-base ${getValueClass(row.computed?.leverage_spread_ratio, 'leverage')}`}>
              {row.computed?.leverage_spread_ratio?.toFixed(5)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500 text-xs">價內外程度:</span>
            <span className={`font-mono text-xs ${Math.abs(row.computed?.moneyness_pct || 0) > CONFIG.DEEP_OTM_PCT_LIMIT ? 'text-red-600 font-bold' : ''}`}>
              {row.computed?.moneyness_pct ? `${row.computed.moneyness_pct.toFixed(2)}%` : '-'}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500 text-xs">流通在外比率:</span>
            <span className={`font-mono text-xs ${row.circulation_ratio > 80 ? 'text-red-600 font-bold' : ''}`}>
              {row.circulation_ratio ? `${row.circulation_ratio.toFixed(1)}%` : '-'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DetailContent;
