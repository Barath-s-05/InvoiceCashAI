import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { DollarSign, FileText, Clock, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { CardSkeleton, ChartSkeleton } from '../components/LoadingSkeleton';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API}/dashboard/stats`).then(({ data }) => {
      setData(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => <CardSkeleton key={i} />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartSkeleton /> <ChartSkeleton />
      </div>
    </div>
  );

  if (!data) return <div className="p-6 text-gray-500">Failed to load dashboard data</div>;

  const stats = [
    { label: 'Total Invoices', value: data.total_invoices, icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Outstanding Amount', value: `$${data.total_outstanding.toLocaleString()}`, icon: DollarSign, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
    { label: 'Collected This Month', value: `$${data.collected_this_month.toLocaleString()}`, icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Overdue Invoices', value: data.overdue_count, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10' },
  ];

  const statusColors = { paid: '#22C55E', pending: '#F59E0B', overdue: '#EF4444' };
  const statusData = Object.entries(data.status_breakdown).map(([name, value]) => ({ name, value }));
  const statusPieColors = ['#22C55E', '#F59E0B', '#EF4444'];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-500 text-sm">Real-time overview of your Invoice-to-Cash pipeline</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="card-hover">
            <div className="flex items-center justify-between mb-3">
              <span className="text-gray-500 text-sm">{label}</span>
              <div className={`p-2 rounded-lg ${bg}`}><Icon size={18} className={color} /></div>
            </div>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card">
          <h3 className="font-semibold mb-4">Collection Trends (Last 6 Months)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.collection_trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2D3A" />
              <XAxis dataKey="month" stroke="#6B7280" tick={{ fontSize: 12 }} />
              <YAxis stroke="#6B7280" tick={{ fontSize: 12 }} />
              <Tooltip contentStyle={{ background: '#1A1D27', border: '1px solid #2A2D3A', borderRadius: '8px' }} />
              <Line type="monotone" dataKey="collected" stroke="#6366F1" strokeWidth={2} dot={{ fill: '#6366F1' }} name="Collected" />
              <Line type="monotone" dataKey="outstanding" stroke="#F59E0B" strokeWidth={2} dot={{ fill: '#F59E0B' }} name="Outstanding" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">Invoice Status</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={4} dataKey="value">
                {statusData.map((entry, index) => (
                  <Cell key={index} fill={statusPieColors[index]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: '#1A1D27', border: '1px solid #2A2D3A', borderRadius: '8px' }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-2 mt-2">
            {statusData.map((s, i) => (
              <div key={s.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: statusPieColors[i] }} />
                  <span className="capitalize text-gray-400">{s.name}</span>
                </span>
                <span className="font-medium">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Recent Activity</h3>
          <div className="space-y-2">
            {data.recent_activity.slice(0, 8).map((inv) => (
              <div key={inv._id} className="flex items-center justify-between py-2 border-b border-[#2A2D3A]/50 last:border-0">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${inv.status === 'paid' ? 'bg-green-500' : inv.status === 'overdue' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                  <div>
                    <p className="text-sm font-medium">{inv.client_name}</p>
                    <p className="text-xs text-gray-500">{inv.invoice_number}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">${inv.amount.toLocaleString()}</p>
                  <span className={`text-xs ${inv.status === 'paid' ? 'text-green-400' : inv.status === 'overdue' ? 'text-red-400' : 'text-yellow-400'}`}>
                    {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">High Risk Clients</h3>
          {data.high_risk_clients.length === 0 ? (
            <p className="text-gray-500 text-sm">No high risk clients</p>
          ) : (
            <div className="space-y-3">
              {data.high_risk_clients.map((c) => (
                <div key={c._id} className="flex items-center justify-between p-3 bg-red-500/5 rounded-lg border border-red-500/10">
                  <div>
                    <p className="font-medium text-sm">{c.name}</p>
                    <p className="text-xs text-gray-500">{c.industry}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-red-400 font-bold">{c.risk_score?.toFixed(1)}</span>
                    <p className="text-xs text-gray-500">Risk Score</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
