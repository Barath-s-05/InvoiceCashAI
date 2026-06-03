import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, Search, X } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { CardSkeleton, TableSkeleton } from '../components/LoadingSkeleton';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const ClientRisk = () => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [clientDetail, setClientDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    axios.get(`${API}/clients`).then(({ data }) => {
      setClients(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const viewClient = async (c) => {
    setSelected(c);
    setDetailLoading(true);
    const { data } = await axios.get(`${API}/clients/${c._id}`);
    setClientDetail(data);
    setDetailLoading(false);
  };

  const riskColor = (score) => {
    if (score >= 60) return 'text-red-400';
    if (score >= 30) return 'text-yellow-400';
    return 'text-green-400';
  };

  const riskBarColor = (score) => {
    if (score >= 60) return 'bg-red-500';
    if (score >= 30) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const riskLabel = (score) => {
    if (score >= 60) return 'High';
    if (score >= 30) return 'Medium';
    return 'Low';
  };

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return (
    <div className="p-6 space-y-6">
      <CardSkeleton />
      <TableSkeleton rows={10} />
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Client Risk Scoring</h1>
        <p className="text-gray-500 text-sm">AI-generated risk scores based on payment history and behavior</p>
      </div>

      <div className="relative w-80">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input type="text" placeholder="Search clients..." value={search} onChange={(e) => setSearch(e.target.value)} className="input-field pl-10" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2A2D3A] bg-[#14161E]">
                    <th className="text-left px-4 py-3 text-gray-500 font-medium">Client</th>
                    <th className="text-left px-4 py-3 text-gray-500 font-medium">Industry</th>
                    <th className="text-center px-4 py-3 text-gray-500 font-medium">Risk Score</th>
                    <th className="text-center px-4 py-3 text-gray-500 font-medium">Label</th>
                    <th className="text-right px-4 py-3 text-gray-500 font-medium">Avg Days to Pay</th>
                    <th className="text-right px-4 py-3 text-gray-500 font-medium">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c._id} onClick={() => viewClient(c)} className="hover:bg-white/[0.02] cursor-pointer transition-colors border-b border-[#2A2D3A]/30">
                      <td className="px-4 py-3 font-medium">{c.name}</td>
                      <td className="px-4 py-3 text-gray-400">{c.industry}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-[#2A2D3A] rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${riskBarColor(c.risk_score)}`} style={{ width: `${c.risk_score || 0}%` }} />
                          </div>
                          <span className={`text-xs font-bold w-10 text-right ${riskColor(c.risk_score)}`}>{c.risk_score?.toFixed(1)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`badge ${c.risk_score >= 60 ? 'badge-red' : c.risk_score >= 30 ? 'badge-yellow' : 'badge-green'}`}>
                          {riskLabel(c.risk_score)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">{c.avg_days_to_pay != null ? `${c.avg_days_to_pay}d` : '—'}</td>
                      <td className="px-4 py-3 text-right font-medium">${c.total_outstanding?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {selected && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">{selected.name}</h3>
              <button onClick={() => { setSelected(null); setClientDetail(null); }} className="text-gray-500 hover:text-white"><X size={16} /></button>
            </div>

            {detailLoading ? (
              <div className="space-y-3"><CardSkeleton /><CardSkeleton /></div>
            ) : clientDetail ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3 bg-[#14161E] rounded-lg">
                  <div className={`p-2 rounded-full ${clientDetail.risk_score >= 60 ? 'bg-red-500/20' : clientDetail.risk_score >= 30 ? 'bg-yellow-500/20' : 'bg-green-500/20'}`}>
                    <Users size={20} className={riskColor(clientDetail.risk_score)} />
                  </div>
                  <div>
                    <p className="text-lg font-bold">{clientDetail.risk_score?.toFixed(1)}</p>
                    <p className={`text-xs ${riskColor(clientDetail.risk_score)}`}>{riskLabel(clientDetail.risk_score)} Risk</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="p-2 bg-[#14161E] rounded">
                    <p className="text-gray-500 text-xs">Industry</p>
                    <p className="font-medium">{clientDetail.industry}</p>
                  </div>
                  <div className="p-2 bg-[#14161E] rounded">
                    <p className="text-gray-500 text-xs">Avg Days to Pay</p>
                    <p className="font-medium">{clientDetail.avg_days_to_pay != null ? `${clientDetail.avg_days_to_pay}d` : '—'}</p>
                  </div>
                  <div className="p-2 bg-[#14161E] rounded">
                    <p className="text-gray-500 text-xs">Invoices</p>
                    <p className="font-medium">{clientDetail.invoices?.length || 0}</p>
                  </div>
                  <div className="p-2 bg-[#14161E] rounded">
                    <p className="text-gray-500 text-xs">Outstanding</p>
                    <p className="font-medium">${clientDetail.total_outstanding?.toLocaleString()}</p>
                  </div>
                </div>

                {clientDetail.payment_trend?.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 mb-2">Payment vs Outstanding Trend</p>
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={clientDetail.payment_trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#2A2D3A" />
                        <XAxis dataKey="month" stroke="#6B7280" tick={{ fontSize: 10 }} />
                        <YAxis stroke="#6B7280" tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ background: '#1A1D27', border: '1px solid #2A2D3A', borderRadius: '8px' }} />
                        <Bar dataKey="paid" fill="#22C55E" name="Paid" />
                        <Bar dataKey="outstanding" fill="#F59E0B" name="Outstanding" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div>
                  <p className="text-xs text-gray-500 mb-2">Invoice History</p>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {clientDetail.invoices?.slice(0, 10).map((inv) => (
                      <div key={inv._id} className="flex justify-between items-center text-xs p-2 bg-[#14161E] rounded">
                        <div>
                          <p className="font-medium">{inv.invoice_number}</p>
                          <p className="text-gray-500">{inv.issue_date}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">${inv.amount?.toLocaleString()}</p>
                          <span className={`${inv.status === 'paid' ? 'text-green-400' : inv.status === 'overdue' ? 'text-red-400' : 'text-yellow-400'}`}>{inv.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientRisk;
