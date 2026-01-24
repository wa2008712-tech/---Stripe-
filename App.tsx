
import React, { useState, useMemo, useCallback, useRef } from 'react';
import { 
  Upload, Download, Search, AlertTriangle, CheckCircle, XCircle, 
  TrendingUp, Filter, Info, FileText, ChevronDown, ChevronUp,
  Eye, BarChart2, HelpCircle, Zap, Trophy 
} from 'lucide-react';
import { AnalysisResult, SortField, SortOrder, WarrantData } from './types';
import { analyzeRow, smartSortComparator } from './services/warrantAnalyzer';
import AnalysisTag from './components/AnalysisTag';
import DetailContent from './components/DetailContent';

const ScoreBadge: React.FC<{ score: number }> = ({ score }) => {
  let colorClass = "bg-gray-100 text-gray-600 border-gray-200";
  if (score >= 80) colorClass = "bg-green-100 text-green-700 border-green-200 ring-2 ring-green-50";
  else if (score >= 60) colorClass = "bg-yellow-50 text-yellow-700 border-yellow-200";
  else if (score > 0) colorClass = "bg-red-50 text-red-700 border-red-200";

  return (
    <div className={`w-12 h-12 rounded-full border-2 flex items-center justify-center font-bold text-lg shadow-sm ${colorClass}`}>
      {score}
    </div>
  );
};

const TopPickCard: React.FC<{ rank: number, warrant: AnalysisResult, expandedId: string | null, onToggle: (id: string) => void }> = ({ rank, warrant, expandedId, onToggle }) => {
  const isExpanded = expandedId === warrant.warrant_id;

  return (
    <div 
      className={`bg-white rounded-xl shadow-md border p-4 relative overflow-hidden transition-all cursor-pointer ${isExpanded ? 'border-blue-500 ring-1 ring-blue-200 shadow-lg' : 'border-slate-200 hover:shadow-lg hover:border-blue-300'}`}
      onClick={() => onToggle(warrant.warrant_id)}
    >
      <div className={`absolute top-0 right-0 px-3 py-1 text-xs font-bold text-white rounded-bl-xl ${
        rank === 1 ? "bg-yellow-500" : rank === 2 ? "bg-gray-400" : "bg-orange-400"
      }`}>
        TOP {rank}
      </div>
      
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-lg ${
          rank === 1 ? "bg-yellow-100 text-yellow-700" : rank === 2 ? "bg-gray-100 text-gray-600" : "bg-orange-100 text-orange-700"
        }`}>
          {rank}
        </div>
        <div>
          <div className="font-bold text-lg text-slate-800 font-mono">{String(warrant.warrant_id)}</div>
          <div className="text-[10px] text-slate-500 truncate w-32">{warrant.issuer}</div>
        </div>
        <div className="ml-auto text-slate-400">
           {isExpanded ? <ChevronUp size={20}/> : <ChevronDown size={20}/>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm mb-3 font-mono">
        <div className="bg-slate-50 p-2 rounded">
          <div className="text-[10px] text-slate-400">差槓比 (LSR)</div>
          <div className="font-bold text-green-600 text-xs truncate">{warrant.computed.leverage_spread_ratio?.toFixed(5) || '-'}</div>
        </div>
        <div className="bg-slate-50 p-2 rounded">
          <div className="text-[10px] text-slate-400">實質槓桿</div>
          <div className="font-bold text-blue-600">{warrant.effective_leverage?.toFixed(2)}</div>
        </div>
        <div className="bg-slate-50 p-2 rounded">
          <div className="text-[10px] text-slate-400">現價</div>
          <div className="">{warrant.price?.toFixed(2)}</div>
        </div>
        <div className="bg-slate-50 p-2 rounded">
          <div className="text-[10px] text-slate-400">成交量</div>
          <div className="">{warrant.total_volume}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {warrant.flags.slice(0, 2).map((f, i) => (
          <span key={i} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[10px] rounded border border-blue-100 flex items-center gap-1">
            <TrendingUp size={10} /> {f}
          </span>
        ))}
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-100 animate-in fade-in slide-in-from-top-2">
          <DetailContent row={warrant} gridClass="grid-cols-1" />
        </div>
      )}
    </div>
  );
};

const SortIcon: React.FC<{ field: SortField, currentSort: SortField, sortOrder: SortOrder }> = ({ field, currentSort, sortOrder }) => {
  if (currentSort !== field) return <div className="w-4 h-4 ml-1 opacity-20">⇅</div>;
  return sortOrder === "desc" ? <ChevronDown size={16} className="ml-1" /> : <ChevronUp size={16} className="ml-1" />;
};

export default function App() {
  const [data, setData] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  
  const [showOnlyPass, setShowOnlyPass] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<SortField>("smart");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc"); 
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const topPicks = useMemo(() => {
    const candidates = data.filter(d => d.status === "PASS");
    const sorted = [...candidates].sort(smartSortComparator);
    return sorted.slice(0, 3);
  }, [data]);

  const splitCSVLine = (line: string, delimiter: string) => {
    const cols = [];
    let currentVal = '';
    let inQuotes = false;
    for(let i=0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
            cols.push(currentVal.trim());
            currentVal = '';
            continue;
        }
        currentVal += char;
    }
    cols.push(currentVal.trim());
    return cols.map(c => {
       if (c.startsWith('"') && c.endsWith('"')) {
           return c.slice(1, -1).replace(/""/g, '"');
       }
       return c;
    });
  };

  const parseBrokerCSV = (text: string) => {
    const cleanText = text.replace(/^\uFEFF/, '');
    const lines = cleanText.split(/\r\n|\n|\r/).filter(l => l.trim());
    if (lines.length < 1) throw new Error("檔案內容為空");

    let headerIndex = -1;
    const keywords = ['代號', '代碼', '名稱', '權證', 'Warrant', '買量', '買價', '賣價', '成交', '漲跌', '商品'];
    
    for (let i = 0; i < Math.min(10, lines.length); i++) {
        const row = lines[i];
        if (keywords.some(k => row.includes(k))) {
            headerIndex = i;
            break;
        }
    }

    if (headerIndex === -1) {
       headerIndex = lines[0].includes('/') && lines[0].includes(':') ? 1 : 0;
    }

    const headerLine = lines[headerIndex];
    const delimiter = headerLine.includes('\t') ? '\t' : ',';
    const rawHeaders = splitCSVLine(headerLine, delimiter);
    const headers = rawHeaders.map(h => h.trim().replace(/<br\s*\/?>/gi, '').replace(/\(%\)/g, '').replace(/%/g, '').replace(/\s+/g, ''));
    
    const hasOrderBook = headers.some(h => h.includes('買量') || h.includes('賣量') || h.includes('委買') || h.includes('委賣'));

    const getCol = (rowCols: string[], ...possibleNames: string[]) => {
      for (const name of possibleNames) {
          const idx = headers.findIndex(h => h.includes(name));
          if (idx !== -1) return rowCols[idx];
      }
      return null;
    };

    const result: WarrantData[] = [];
    
    for (let i = headerIndex + 1; i < lines.length; i++) {
      const cols = splitCSVLine(lines[i], delimiter);
      if (cols.length < 2) continue;

      let rawId = getCol(cols, '代號', '代碼') || ''; 
      if (rawId.startsWith('=') && rawId.includes('"')) {
          rawId = rawId.replace(/="|"/g, '');
      }

      const name = getCol(cols, '名稱', '簡稱', '商品') || '';
      if (!rawId || !name) continue;

      const parseNum = (v: any) => {
         if (v === null || v === undefined) return 0;
         const s = String(v).trim();
         if (!s || s === '--' || s === 'N/A' || s === '-') return 0;
         const res = parseFloat(s.replace(/%|,/g, ''));
         return isNaN(res) ? 0 : res;
      };

      const rowData: WarrantData = {
        warrant_id: rawId,
        issuer: name,
        warrant_type: name.includes('購') ? 'CALL' : (name.includes('售') ? 'PUT' : 'UNKNOWN'),
        __noOrderBook: !hasOrderBook,
        bid_volume: parseNum(getCol(cols, '買量', '委買', '買進量', '買進張數')),
        bid_price: parseNum(getCol(cols, '買價', '買進')),
        ask_price: parseNum(getCol(cols, '賣價', '賣出')),
        ask_volume: parseNum(getCol(cols, '賣量', '委賣', '賣出量', '賣出張數')),
        price: 0,
        total_volume: parseNum(getCol(cols, '成交量', '總量')),
        exercise_price: parseNum(getCol(cols, '履約')),
        effective_leverage: parseNum(getCol(cols, '有效槓桿', '實質槓桿', '槓桿')),
        implied_volatility: 0,
        historical_volatility: parseNum(getCol(cols, 'BIV', '歷波', 'HV')) / 100,
        circulation_ratio: parseNum(getCol(cols, '流通在外', '流通比')),
        delta: parseNum(getCol(cols, 'Delta')),
        theta: parseNum(getCol(cols, 'Theta')),
        underlying_price: 0
      };

      let price = parseNum(getCol(cols, '成交價', '成交', '市價', '現價'));
      if (price === 0 && rowData.bid_price > 0 && rowData.ask_price > 0) {
        price = (rowData.bid_price + rowData.ask_price) / 2;
      }
      rowData.price = price;

      let siv = parseNum(getCol(cols, 'SIV', '隱波', '賣出隱波', '隱含波動率', '隱含波動率%'));
      if (siv > 10) siv = siv / 100; 
      rowData.implied_volatility = siv;

      const moneynessStr = getCol(cols, '價內外');
      let u_price = 0;
      if (moneynessStr) {
         if (!isNaN(parseFloat(moneynessStr)) && !moneynessStr.includes('價')) {
             const rawVal = parseFloat(moneynessStr);
             rowData.moneyness_raw_val = rawVal;
             const K = rowData.exercise_price;
             if (K) {
                 if (rowData.warrant_type === 'CALL') u_price = K * (1 + rawVal/100);
                 else u_price = K * (1 - rawVal/100);
             }
         } else {
             const match = moneynessStr.match(/([\d.]+)%(價內|價外)/);
             if (match) {
                const pct = parseFloat(match[1]);
                rowData.moneyness_val = pct; 
                rowData.moneyness_type = match[2];
                const K = rowData.exercise_price;
                if (K) {
                    if (rowData.warrant_type === 'CALL') u_price = (match[2] === '價內') ? K * (1 + pct/100) : K * (1 - pct/100);
                    else u_price = (match[2] === '價內') ? K * (1 - pct/100) : K * (1 + pct/100);
                }
             }
         }
      }
      rowData.underlying_price = u_price;

      result.push(rowData);
    }
    return result;
  };

  const processFile = (selectedFile: File) => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    setData([]);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        let text = "";
        let decoded = false;
        const encodings = ["utf-8", "big5", "utf-16le", "gb18030"];
        for (const enc of encodings) {
            try {
                const decoder = new TextDecoder(enc);
                const tempText = decoder.decode(buffer);
                if (tempText.includes('代號') || tempText.includes('代碼') || tempText.includes('權證') || tempText.includes('Warrant') || tempText.includes('買量')) {
                    text = tempText;
                    decoded = true;
                    break;
                }
            } catch (err) {}
        }
        if (!decoded) {
             try { text = new TextDecoder("big5").decode(buffer); } 
             catch { text = new TextDecoder("utf-8").decode(buffer); }
        }
        if (text.substring(0, 100).includes('\u0000')) {
             throw new Error("系統偵測到您上傳的可能是二進位檔，請另存為 CSV 格式後再上傳。");
        }
        const rawData = parseBrokerCSV(text);
        if (rawData.length === 0) throw new Error("解析後無資料，請確認 CSV 格式是否正確");
        
        setTimeout(() => {
          const processed = rawData.map(analyzeRow);
          setData(processed);
          setLoading(false);
        }, 500);
      } catch (err: any) {
        setError("讀取失敗: " + err.message);
        setLoading(false);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleDragEvents = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter') dragCounter.current += 1;
    if (e.type === 'dragleave') dragCounter.current -= 1;
    if (dragCounter.current > 0) setIsDragging(true);
    else setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleExport = () => {
    if (filteredData.length === 0) return;
    const headers = ["warrant_id", "issuer", "type", "final_score", "status", "recommendation", "spread_ratio", "leverage_spread_ratio", "total_volume", "warnings", "reject_reasons"];
    let csvContent = headers.join(",") + "\n";
    filteredData.forEach(row => {
      csvContent += [
        row.warrant_id, row.issuer, row.warrant_type, row.final_score, row.status, row.recommendation,
        row.computed.spread_ratio?.toFixed(4), row.computed.leverage_spread_ratio?.toFixed(5), row.total_volume,
        `"${row.warnings.join(';')}"`, `"${row.reject_reasons.join(';')}"`
      ].join(",") + "\n";
    });
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `warrant_screened_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder(["smart", "spread", "leverage"].includes(field) ? "asc" : "desc");
    }
  };

  const filteredData = useMemo(() => {
    let result = [...data];
    if (showOnlyPass) result = result.filter(d => d.status === "PASS");
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(d => d.warrant_id.includes(term) || d.issuer.toLowerCase().includes(term));
    }
    
    result.sort((a, b) => {
      let valA: number, valB: number;
      if (sortBy === "smart") {
          return sortOrder === "asc" ? smartSortComparator(a, b) : -smartSortComparator(a, b);
      }
      switch (sortBy) {
        case "score": valA = a.final_score; valB = b.final_score; break;
        case "spread": valA = a.computed.spread_ratio || 999; valB = b.computed.spread_ratio || 999; break;
        case "leverage": valA = a.computed.leverage_spread_ratio || 999; valB = b.computed.leverage_spread_ratio || 999; break;
        case "price": valA = a.price; valB = b.price; break;
        case "vol": valA = a.total_volume; valB = b.total_volume; break;
        default: valA = a.final_score; valB = b.final_score;
      }
      return sortOrder === "asc" ? valA - valB : valB - valA;
    });
    return result;
  }, [data, showOnlyPass, searchTerm, sortBy, sortOrder]);

  const toggleRow = (id: string) => setExpandedRowId(expandedRowId === id ? null : id);

  return (
    <div 
      className="min-h-screen bg-slate-50 text-slate-900 font-sans relative pb-10"
      onDragEnter={handleDragEvents}
      onDragOver={handleDragEvents}
      onDragLeave={handleDragEvents}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="fixed inset-0 bg-blue-500/10 z-[9999] flex items-center justify-center backdrop-blur-sm border-4 border-blue-500 border-dashed m-4 rounded-xl pointer-events-none">
          <div className="bg-white p-8 rounded-xl shadow-2xl flex flex-col items-center animate-bounce">
            <Upload size={64} className="text-blue-600 mb-4" />
            <h2 className="text-2xl font-bold text-blue-800">放開以開始分析</h2>
            <p className="text-blue-600">支援您的看盤軟體 CSV</p>
          </div>
        </div>
      )}

      <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <TrendingUp className="text-white" size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">台股權證量化篩選</h1>
              <p className="text-[10px] text-slate-400 font-mono tracking-wider opacity-60 uppercase">Pro Quant Screener</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="cursor-pointer bg-blue-600 hover:bg-blue-500 text-white px-3 py-2 rounded-lg flex items-center gap-2 transition-all shadow-md active:scale-95 text-sm font-medium">
              <Upload size={16} />
              <span className="hidden sm:inline">上傳 CSV</span>
              <input type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
            </label>
            {data.length > 0 && (
              <button onClick={handleExport} className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-2 rounded-lg flex items-center gap-2 transition-colors border border-slate-600 text-sm">
                <Download size={16} />
                <span className="hidden sm:inline">匯出</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r shadow-sm flex items-start gap-3 animate-fade-in">
            <AlertTriangle className="text-red-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-red-800">系統訊息</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          </div>
        )}

        {data.length === 0 && !loading && !error && (
          <div className="flex flex-col items-center justify-center py-32 bg-white rounded-2xl border-2 border-dashed border-slate-200">
            <FileText size={64} className="mb-4 text-slate-300" />
            <h2 className="text-xl font-bold text-slate-700">準備開始分析</h2>
            <p className="mt-2 text-sm text-slate-400 text-center max-w-sm px-6">
              直接拖曳您的看盤軟體 CSV 檔案至此<br/>支援欄位：權證名稱、買賣價、SIV、有效槓桿、價內外等
            </p>
            <div className="mt-8">
               <label className="cursor-pointer bg-white border border-slate-300 hover:border-blue-400 hover:text-blue-600 text-slate-600 px-6 py-2.5 rounded-xl flex items-center gap-2 transition-all shadow-sm">
                  <Upload size={18} />
                  選擇 CSV 檔案
                  <input type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
               </label>
            </div>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-40">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-6"></div>
            <p className="text-slate-600 font-semibold text-lg">正在進行量化運算...</p>
            <p className="text-xs text-slate-400 mt-2 font-mono uppercase">Analyzing Greeks & Liquidity structure</p>
          </div>
        )}

        {data.length > 0 && !loading && (
          <>
            {topPicks.length > 0 && (
              <section className="animate-fade-in">
                <div className="flex items-center gap-2 mb-4">
                  <Trophy className="text-yellow-500" size={24} />
                  <h2 className="text-xl font-bold text-slate-800">精選 (Top 3)</h2>
                  <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full font-medium">低差槓比 + 高流動性</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {topPicks.map((pick, idx) => (
                    <TopPickCard key={pick.warrant_id} rank={idx + 1} warrant={pick} expandedId={expandedRowId} onToggle={toggleRow} />
                  ))}
                </div>
              </section>
            )}

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col lg:flex-row gap-4 justify-between items-center sticky top-20 z-20">
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
                <div className="relative group w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={18} />
                  <input 
                    type="text" 
                    placeholder="搜尋代號或名稱..." 
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none bg-slate-50 hover:bg-slate-100 px-3 py-2 rounded-lg border border-slate-200 transition-colors w-full sm:w-auto">
                  <input type="checkbox" checked={showOnlyPass} onChange={() => setShowOnlyPass(!showOnlyPass)} className="w-4 h-4 text-blue-600 rounded" />
                  <span className="text-sm font-medium text-slate-700">只看合格 (PASS)</span>
                </label>
                <button onClick={() => handleSort("smart")} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all w-full sm:w-auto justify-center ${sortBy === "smart" ? "bg-purple-100 text-purple-700 border-purple-300 ring-2 ring-purple-50" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                  <Zap size={16} className={sortBy === "smart" ? "fill-current" : ""} />
                  智慧排序
                </button>
              </div>
              <div className="flex items-center gap-4 text-[10px] text-slate-400">
                 <span className="flex items-center gap-1"><Info size={12}/> 點擊行可展開明細</span>
                 <span className="flex items-center gap-1"><HelpCircle size={12}/> 懸停標籤可查看定義</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1000px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider border-b border-slate-200">
                      <th className="p-4 w-10"></th>
                      <th className="p-4 cursor-pointer hover:bg-slate-100" onClick={() => handleSort('score')}>
                        <div className="flex items-center">評分 <SortIcon field="score" currentSort={sortBy} sortOrder={sortOrder} /></div>
                      </th>
                      <th className="p-4">權證代號與名稱</th>
                      <th className="p-4 cursor-pointer hover:bg-slate-100" onClick={() => handleSort('price')}>
                        <div className="flex items-center">行情資訊 <SortIcon field="price" currentSort={sortBy} sortOrder={sortOrder} /></div>
                      </th>
                      <th className="p-4 cursor-pointer hover:bg-slate-100 text-right" onClick={() => handleSort('leverage')}>
                        <div className="flex items-center justify-end">槓桿/差槓比 <SortIcon field="leverage" currentSort={sortBy} sortOrder={sortOrder} /></div>
                      </th>
                      <th className="p-4">判定結果</th>
                      <th className="p-4 w-1/4">分析詳情</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredData.map((row) => (
                      <React.Fragment key={row.warrant_id}>
                        <tr 
                          className={`hover:bg-blue-50/40 transition-colors group cursor-pointer ${row.status === 'REJECT' ? 'bg-slate-50/50 opacity-60' : ''} ${expandedRowId === row.warrant_id ? 'bg-blue-50' : ''}`}
                          onClick={() => toggleRow(row.warrant_id)}
                        >
                          <td className="p-4 text-slate-300">
                            {expandedRowId === row.warrant_id ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                          </td>
                          <td className="p-4 text-center">
                             <ScoreBadge score={row.final_score} />
                             <div className={`mt-1 text-[9px] font-bold uppercase ${row.grade === 'A' ? 'text-green-600' : 'text-slate-400'}`}>等級 {row.grade}</div>
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-bold text-lg text-slate-800 font-mono tracking-tighter">{row.warrant_id}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.warrant_type === 'CALL' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                {row.warrant_type}
                              </span>
                            </div>
                            <div className="text-slate-500 text-xs font-medium truncate w-40">{row.issuer}</div>
                          </td>
                          <td className="p-4 text-xs font-mono space-y-1">
                            <div className="font-bold text-slate-800 text-sm">{row.price?.toFixed(2)}</div>
                            <div className={`flex items-center gap-2 ${row.total_volume === 0 ? 'text-red-500' : 'text-slate-400'}`}>
                               <span className="flex items-center gap-1"><BarChart2 size={10}/> {row.total_volume}</span>
                               <span className={row.implied_volatility > 1 ? 'text-red-500' : ''}>IV: {(row.implied_volatility * 100).toFixed(1)}%</span>
                            </div>
                          </td>
                          <td className="p-4 text-right font-mono">
                            <div className="text-xs text-slate-500">槓桿: {row.effective_leverage?.toFixed(1) || '-'}</div>
                            <div className={`text-base font-bold mt-1 ${row.computed.leverage_spread_ratio && row.computed.leverage_spread_ratio < 0.003 ? 'text-green-600' : 'text-slate-700'}`}>
                              {row.computed.leverage_spread_ratio?.toFixed(5)}
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex flex-col gap-1.5">
                              <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded w-fit ${row.status === 'PASS' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {row.status === 'PASS' ? <CheckCircle size={12}/> : <XCircle size={12}/>} {row.status}
                              </div>
                              {row.recommendation === "BUY" && <span className="text-[9px] bg-blue-600 text-white px-2 py-0.5 rounded shadow-sm font-bold w-fit">強烈推薦</span>}
                              {row.recommendation === "WATCH" && row.status === "PASS" && <span className="text-[9px] bg-yellow-400 text-yellow-900 px-2 py-0.5 rounded font-bold w-fit">觀察清單</span>}
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap gap-1.5 max-w-[300px]">
                              {row.reject_reasons.map((r, i) => <AnalysisTag key={`r-${i}`} text={r} type="reject" />)}
                              {row.warnings.map((w, i) => <AnalysisTag key={`w-${i}`} text={w} type="warning" />)}
                              {row.flags.map((f, i) => <AnalysisTag key={`f-${i}`} text={f} type="flag" />)}
                            </div>
                          </td>
                        </tr>
                        {expandedRowId === row.warrant_id && (
                          <tr className="bg-slate-50 border-b border-slate-200">
                            <td colSpan={7} className="p-4 animate-fade-in">
                              <DetailContent row={row} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredData.length === 0 && (
                <div className="p-16 text-center text-slate-300">
                  <Filter size={48} className="mx-auto mb-4 opacity-10" />
                  <p className="text-sm font-medium">找不到符合條件的權證</p>
                </div>
              )}
            </div>
          </>
        )}
      </main>
      
      <footer className="max-w-7xl mx-auto px-4 py-8 text-center">
          <p className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">
              Quantitative Screening Logic based on Transaction Cost Efficiency (LSR) & Risk Metrics
          </p>
      </footer>
    </div>
  );
}
