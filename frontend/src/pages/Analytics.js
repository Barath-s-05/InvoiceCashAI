import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, FileText } from 'lucide-react';
import { ChartSkeleton, TableSkeleton } from '../components/LoadingSkeleton';
import toast from 'react-hot-toast';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Analytics = () => {
  const [aging, setAging] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [clientPerf, setClientPerf] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get(`${API}/analytics/aging`),
      axios.get(`${API}/analytics/monthly`),
      axios.get(`${API}/analytics/client-performance`),
    ]).then(([a, m, c]) => {
      setAging(a.data);
      setMonthly(m.data);
      setClientPerf(c.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const exportReport = async (fmt) => {
    try {
      const { data } = await axios.get(`${API}/analytics/export`, {
        params: { format: fmt },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice_report.${fmt}`;
      a.click();
      toast.success(`Report exported as ${fmt.toUpperCase()}`);
    } catch {
      toast.error('Export failed');
    }
  };

  if (loading) return (
    <div className="p-6 space-y-6">
      <ChartSkeleton />
      <ChartSkeleton />
      <TableSkeleton rows={8} />
    </div>
  );

  const bucketColors = ['#6366F1', '#F59E0B', '#EF4444', '#DC2626'];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analytics & Reports</h1>
          <p className="text-gray-500 text-sm">Comprehensive reporting and aging analysis</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => exportReport('csv')} className="btn-secondary text-sm flex items-center gap-2">
            <Download size={14} /> CSV
          </button>
          <button onClick={() => exportReport('pdf')} className="btn-primary text-sm flex items-center gap-2">
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Aging Report</h3>
          <div className="space-y-3">
            {aging?.buckets?.map((b, i) => (
              <div key={b.label} className="p-3 bg-[#14161E] rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: bucketColors[i] }} />
                    <span className="font-medium text-sm">{b.label} days</span>
                  </div>
                  <span className="font-bold">${b.amount.toLocaleString()}</span>
                </div>
                <div className="h-1.5 bg-[#2A2D3A] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (b.amount / (aging?.buckets?.[0]?.amount || 1)) * 100)}%`, background: bucketColors[i] }} />
                </div>
                <p className="text-xs text-gray-500 mt-1">{b.invoices.length} invoices</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">Revenue vs Outstanding (Monthly)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2D3A" />
              <XAxis dataKey="month" stroke="#6B7280" tick={{ fontSize: 11 }} />
              <YAxis stroke="#6B7280" tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1A1D27', border: '1px solid #2A2D3A', borderRadius: '8px' }} />
              <Bar dataKey="collected" fill="#6366F1" name="Collected" radius={[4, 4, 0, 0]} />
              <Bar dataKey="outstanding" fill="#F59E0B" name="Outstanding" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4">Client Payment Performance</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2A2D3A]">
                <th className="text-left py-3 text-gray-500 font-medium">Client</th>
                <th className="text-right py-3 text-gray-500 font-medium">Total Invoiced</th>
                <th className="text-right py-3 text-gray-500 font-medium">Total Paid</th>
                <th className="text-right py-3 text-gray-500 font-medium">Outstanding</th>
                <th className="text-center py-3 text-gray-500 font-medium">Payment Rate</th>
                <th className="text-center py-3 text-gray-500 font-medium">Risk Score</th>
              </tr>
            </thead>
            <tbody>
              {clientPerf.map((c) => (
                <tr key={c.client_id} className="border-b border-[#2A2D3A]/30">
                  <td className="py-3 font-medium">{c.client_name}</td>
                  <td className="py-3 text-right">${c.total_invoiced?.toLocaleString()}</td>
                  <td className="py-3 text-right text-green-400">${c.total_paid?.toLocaleString()}</td>
                  <td className="py-3 text-right text-yellow-400">${c.outstanding?.toLocaleString()}</td>
                  <td className="py-3 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-20 h-2 bg-[#2A2D3A] rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full" style={{ width: `${c.payment_rate}%` }} />
                      </div>
                      <span className="text-xs">{c.payment_rate}%</span>
                    </div>
                  </td>
                  <td className="py-3 text-center">
                    <span className={`badge ${c.risk_score >= 60 ? 'badge-red' : c.risk_score >= 30 ? 'badge-yellow' : 'badge-green'}`}>
                      {c.risk_score?.toFixed(0)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
