import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Search, Filter, X, ChevronLeft, ChevronRight, ExternalLink, DollarSign, Calendar } from 'lucide-react';
import { TableSkeleton } from '../components/LoadingSkeleton';
import toast from 'react-hot-toast';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const InvoiceManagement = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({
    status: searchParams.get('status') || '',
    client: searchParams.get('client') || '',
    search: searchParams.get('search') || '',
    date_from: '',
    date_to: '',
    amount_min: '',
    amount_max: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, per_page: 15 };
      Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v; });
      const { data } = await axios.get(`${API}/invoices`, { params });
      setInvoices(data.items);
      setTotalPages(data.pages);
      setTotal(data.total);
    } catch (err) {
      toast.error('Failed to load invoices');
    }
    setLoading(false);
  }, [page, filters]);

  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  const handleFilter = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ status: '', client: '', search: '', date_from: '', date_to: '', amount_min: '', amount_max: '' });
    setPage(1);
    setSearchParams({});
  };

  const rowStyle = (inv) => {
    if (inv.status === 'overdue') return 'bg-red-500/5 border-l-2 border-l-red-500';
    if (inv.status === 'paid') return 'border-l-2 border-l-green-500';
    const due = new Date(inv.due_date);
    const now = new Date();
    const daysLeft = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 7 && daysLeft >= 0) return 'bg-yellow-500/5 border-l-2 border-l-yellow-500';
    return 'border-l-2 border-l-transparent';
  };

  const colorForStatus = (s) => {
    if (s === 'paid') return 'badge-green';
    if (s === 'overdue') return 'badge-red';
    return 'badge-yellow';
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Invoices</h1>
          <p className="text-gray-500 text-sm">{total} total invoices</p>
        </div>
        <button onClick={() => setShowFilters(!showFilters)} className={`btn-secondary text-sm flex items-center gap-2 ${showFilters ? 'border-accent' : ''}`}>
          <Filter size={14} /> Filters
        </button>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text" placeholder="Search by invoice # or client..."
              value={filters.search} onChange={(e) => handleFilter('search', e.target.value)}
              className="input-field pl-10 text-sm"
            />
          </div>
          <select value={filters.status} onChange={(e) => handleFilter('status', e.target.value)} className="input-field w-32 text-sm">
            <option value="">All Status</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
          </select>
          <input type="date" value={filters.date_from} onChange={(e) => handleFilter('date_from', e.target.value)} className="input-field w-40 text-sm" placeholder="From" />
          <input type="date" value={filters.date_to} onChange={(e) => handleFilter('date_to', e.target.value)} className="input-field w-40 text-sm" placeholder="To" />
          <input type="number" value={filters.amount_min} onChange={(e) => handleFilter('amount_min', e.target.value)} className="input-field w-28 text-sm" placeholder="Min $" />
          <input type="number" value={filters.amount_max} onChange={(e) => handleFilter('amount_max', e.target.value)} className="input-field w-28 text-sm" placeholder="Max $" />
          {(filters.status || filters.search || filters.date_from) && (
            <button onClick={clearFilters} className="text-sm text-gray-500 hover:text-white flex items-center gap-1"><X size={14} /> Clear</button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${selected ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
          {loading ? <TableSkeleton rows={8} /> : (
            <div className="card overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#2A2D3A] bg-[#14161E]">
                      <th className="text-left px-4 py-3 text-gray-500 font-medium">Invoice #</th>
                      <th className="text-left px-4 py-3 text-gray-500 font-medium">Client</th>
                      <th className="text-right px-4 py-3 text-gray-500 font-medium">Amount</th>
                      <th className="text-left px-4 py-3 text-gray-500 font-medium">Issue Date</th>
                      <th className="text-left px-4 py-3 text-gray-500 font-medium">Due Date</th>
                      <th className="text-center px-4 py-3 text-gray-500 font-medium">Status</th>
                      <th className="text-center px-4 py-3 text-gray-500 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv._id} className={`${rowStyle(inv)} hover:bg-white/[0.02] cursor-pointer transition-colors`} onClick={() => setSelected(inv)}>
                        <td className="px-4 py-3 font-medium">{inv.invoice_number}</td>
                        <td className="px-4 py-3">{inv.client_name}</td>
                        <td className="px-4 py-3 text-right font-medium">${inv.amount?.toLocaleString()}</td>
                        <td className="px-4 py-3 text-gray-400">{inv.issue_date}</td>
                        <td className="px-4 py-3 text-gray-400">{inv.due_date}</td>
                        <td className="px-4 py-3 text-center"><span className={colorForStatus(inv.status)}>{inv.status}</span></td>
                        <td className="px-4 py-3 text-center"><ExternalLink size={14} className="text-gray-500" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between px-4 py-3 border-t border-[#2A2D3A]">
                <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
                <div className="flex gap-2">
                  <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="btn-secondary text-xs px-3 py-1.5 disabled:opacity-30"><ChevronLeft size={14} /></button>
                  <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="btn-secondary text-xs px-3 py-1.5 disabled:opacity-30"><ChevronRight size={14} /></button>
                </div>
              </div>
            </div>
          )}
        </div>

        {selected && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Invoice Details</h3>
              <button onClick={() => setSelected(null)} className="text-gray-500 hover:text-white"><X size={16} /></button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-[#14161E] rounded-lg">
                <span className="text-gray-500 text-sm">Status</span>
                <span className={colorForStatus(selected.status)}>{selected.status}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Invoice #', value: selected.invoice_number },
                  { label: 'Client', value: selected.client_name },
                  { label: 'Amount', value: `$${selected.amount?.toLocaleString()}` },
                  { label: 'Issue Date', value: selected.issue_date },
                  { label: 'Due Date', value: selected.due_date },
                  { label: 'Paid Date', value: selected.paid_date || '—' },
                ].map(({ label, value }) => (
                  <div key={label} className="p-2">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="text-sm font-medium">{value}</p>
                  </div>
                ))}
              </div>
              {selected.description && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Description</p>
                  <p className="text-sm text-gray-300">{selected.description}</p>
                </div>
              )}
              {selected.line_items?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-2">Line Items</p>
                  <div className="space-y-1">
                    {selected.line_items.map((item, i) => (
                      <div key={i} className="flex justify-between text-sm p-1.5 bg-[#14161E] rounded">
                        <span className="text-gray-400">{item.description}</span>
                        <span className="font-medium">${item.amount?.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoiceManagement;
