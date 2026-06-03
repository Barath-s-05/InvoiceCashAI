import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { PhoneCall, Clock, Copy, Check, AlertTriangle } from 'lucide-react';
import { TableSkeleton } from '../components/LoadingSkeleton';
import toast from 'react-hot-toast';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Collections = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    axios.get(`${API}/collections`).then(({ data }) => {
      setItems(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const copyTemplate = async (item) => {
    try {
      await navigator.clipboard.writeText(item.email_template);
      setCopiedId(item.invoice_id);
      toast.success('Template copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const sendFollowup = async (item) => {
    try {
      await axios.post(`${API}/collections/send-followup`, {
        invoice_id: item.invoice_id,
        client_name: item.client_name,
        template: item.email_template,
        tone: item.tone,
      });
      toast.success(`Follow-up ${item.tone} reminder sent for ${item.invoice_number}`);
    } catch {
      toast.error('Failed to send follow-up');
    }
  };

  const toneColor = (tone) => {
    switch (tone) {
      case 'friendly': return 'text-green-400';
      case 'firm': return 'text-yellow-400';
      case 'final': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const toneBadge = (tone) => {
    switch (tone) {
      case 'friendly': return 'badge-green';
      case 'firm': return 'badge-yellow';
      case 'final': return 'badge-red';
      default: return 'badge-gray';
    }
  };

  if (loading) return <div className="p-6"><TableSkeleton rows={10} /></div>;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Collections & Follow-up</h1>
        <p className="text-gray-500 text-sm">Manage overdue invoices and send automated follow-up reminders</p>
      </div>

      {items.length === 0 ? (
        <div className="card text-center py-12">
          <Check size={48} className="mx-auto text-green-500 mb-3" />
          <p className="text-lg font-medium text-green-400">No overdue invoices</p>
          <p className="text-gray-500 text-sm">All invoices are up to date</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.invoice_id} className="card overflow-hidden">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className={`p-2.5 rounded-lg ${item.tone === 'final' ? 'bg-red-500/10' : item.tone === 'firm' ? 'bg-yellow-500/10' : 'bg-green-500/10'}`}>
                    <Clock size={20} className={toneColor(item.tone)} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{item.invoice_number}</p>
                      <span className={toneBadge(item.tone)}>{item.tone}</span>
                    </div>
                    <p className="text-sm text-gray-400">{item.client_name} — ${item.amount?.toLocaleString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-red-400">{item.days_overdue}d</p>
                  <p className="text-xs text-gray-500">overdue</p>
                </div>
              </div>

              <div className="p-3 bg-[#14161E] rounded-lg mb-4">
                <p className="text-sm text-gray-300 leading-relaxed">{item.email_template}</p>
              </div>

              <div className="flex items-center gap-2">
                <button onClick={() => copyTemplate(item)} className="btn-secondary text-sm flex items-center gap-2">
                  {copiedId === item.invoice_id ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                  {copiedId === item.invoice_id ? 'Copied' : 'Copy Template'}
                </button>
                <button onClick={() => sendFollowup(item)} className="btn-primary text-sm flex items-center gap-2">
                  <PhoneCall size={14} /> Send Follow-up
                </button>
              </div>

              {item.follow_up_history?.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#2A2D3A]">
                  <p className="text-xs text-gray-500 mb-2">Follow-up History ({item.follow_up_history.length})</p>
                  <div className="space-y-1">
                    {item.follow_up_history.slice(-3).map((h, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-gray-400">
                        <span className="capitalize">{h.tone} reminder</span>
                        <span>{new Date(h.sent_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Collections;
