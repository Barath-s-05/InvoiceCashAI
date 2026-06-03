import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldAlert, AlertTriangle, Info, RefreshCw } from 'lucide-react';
import { TableSkeleton } from '../components/LoadingSkeleton';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const FraudDetection = () => {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFlags = () => {
    setLoading(true);
    axios.get(`${API}/fraud-detect`).then(({ data }) => {
      setFlags(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => { fetchFlags(); }, []);

  const severityIcon = (sev) => {
    switch (sev) {
      case 'High': return <AlertTriangle size={16} className="text-red-400" />;
      case 'Medium': return <AlertTriangle size={16} className="text-yellow-400" />;
      default: return <Info size={16} className="text-blue-400" />;
    }
  };

  const severityBadge = (sev) => {
    switch (sev) {
      case 'High': return 'badge-red';
      case 'Medium': return 'badge-yellow';
      default: return 'badge-blue';
    }
  };

  if (loading) return <div className="p-6"><TableSkeleton rows={10} /></div>;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Fraud Detection</h1>
          <p className="text-gray-500 text-sm">AI-powered anomaly detection using Isolation Forest algorithm</p>
        </div>
        <button onClick={fetchFlags} className="btn-secondary text-sm flex items-center gap-2">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Flagged', value: flags.length, color: 'text-red-400', bg: 'bg-red-500/10' },
          { label: 'High Severity', value: flags.filter(f => f.severity === 'High').length, color: 'text-red-400', bg: 'bg-red-500/10' },
          { label: 'Medium Severity', value: flags.filter(f => f.severity === 'Medium').length, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className="card">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${bg}`}><ShieldAlert size={20} className={color} /></div>
              <div>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-gray-500 text-sm">{label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {flags.length === 0 ? (
        <div className="card text-center py-12">
          <ShieldAlert size={48} className="mx-auto text-green-500 mb-3" />
          <p className="text-lg font-medium text-green-400">No suspicious activity detected</p>
          <p className="text-gray-500 text-sm">All invoices pass anomaly checks</p>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2A2D3A] bg-[#14161E]">
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Invoice #</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Client</th>
                  <th className="text-right px-4 py-3 text-gray-500 font-medium">Amount</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Issue Date</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Flags</th>
                  <th className="text-center px-4 py-3 text-gray-500 font-medium">Severity</th>
                  <th className="text-right px-4 py-3 text-gray-500 font-medium">Score</th>
                </tr>
              </thead>
              <tbody>
                {flags.map((f, i) => (
                  <tr key={i} className="border-b border-[#2A2D3A]/30 hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-medium">{f.invoice_number}</td>
                    <td className="px-4 py-3">{f.client_name}</td>
                    <td className="px-4 py-3 text-right">${f.amount?.toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-400">{f.issue_date}</td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        {f.flags.map((flag, fi) => (
                          <div key={fi} className="flex items-start gap-1.5 text-xs">
                            {severityIcon(f.severity)}
                            <span className="text-gray-300">{flag}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center"><span className={severityBadge(f.severity)}>{f.severity}</span></td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{f.anomaly_score?.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default FraudDetection;
