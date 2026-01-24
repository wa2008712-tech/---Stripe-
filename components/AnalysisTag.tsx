
import React, { useState } from 'react';
import { AlertTriangle, TrendingUp, XCircle } from 'lucide-react';
import { TAG_DESCRIPTIONS } from '../constants';

interface AnalysisTagProps {
  text: string;
  type?: 'default' | 'warning' | 'reject' | 'flag';
}

const AnalysisTag: React.FC<AnalysisTagProps> = ({ text, type = 'default' }) => {
  const [isHovered, setIsHovered] = useState(false);

  let bgClass = "bg-gray-100 text-gray-600 border-gray-200";
  if (type === "warning") bgClass = "bg-orange-50 text-orange-700 border-orange-200";
  if (type === "reject") bgClass = "bg-red-50 text-red-700 border-red-200";
  if (type === "flag") bgClass = "bg-blue-50 text-blue-700 border-blue-200";
  if (text.includes("優質")) bgClass = "bg-green-50 text-green-700 border-green-200 font-bold";

  const description = TAG_DESCRIPTIONS[text] || "無詳細說明";

  return (
    <div 
      className="relative inline-flex items-center"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span className={`px-2 py-1 text-[11px] rounded border flex items-center gap-1 cursor-help select-none whitespace-nowrap ${bgClass}`}>
        {type === "warning" && <AlertTriangle size={10} />}
        {type === "flag" && <TrendingUp size={10} />}
        {type === "reject" && <XCircle size={10} />}
        {text}
      </span>
      
      {isHovered && (
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900/95 text-white text-xs rounded-lg shadow-xl w-48 z-[9999] text-center pointer-events-none backdrop-blur-sm border border-slate-700 animate-in fade-in zoom-in-95 duration-100">
          <div className="relative">
            <p className="leading-relaxed">{description}</p>
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-[1px] border-4 border-transparent border-t-slate-900/95"></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalysisTag;
