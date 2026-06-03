import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Bell, AlertTriangle, CheckCircle, Info, RefreshCw } from 'lucide-react';
import { CardSkeleton } from '../components/LoadingSkeleton';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Notifications = () => {
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifs = () => {
    setLoading(true);
    axios.get(`${API}/notifications`).then(({ data }) => {
      setNotifs(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => { fetchNotifs(); }, []);

  const severityIcon = (sev) => {
    switch (sev) {
      case 'critical': return <AlertTriangle size={18} className="text-red-400" />;
      case 'warning': return <AlertTriangle size={18} className="text-yellow-400" />;
      case 'success': return <CheckCircle size={18} className="text-green-400" />;
      default: return <Info size={18} className="text-blue-400" />;
    }
  };

  const severityBorder = (sev) => {
    switch (sev) {
      case 'critical': return 'border-l-red-500';
      case 'warning': return 'border-l-yellow-500';
      case 'success': return 'border-l-green-500';
      default: return 'border-l-blue-500';
    }
  };

  const typeLabel = (type) => {
    switch (type) {
      case 'due_soon': return 'Due Soon';
      case 'fraud_alert': return 'Fraud Alert';
      case 'high_risk': return 'High Risk';
      case 'paid': return 'Payment Received';
      default: return 'Notification';
    }
  };

  if (loading) return <div className="p-6 space-y-4"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-gray-500 text-sm">{notifs.length} notifications</p>
        </div>
        <button onClick={fetchNotifs} className="btn-secondary text-sm flex items-center gap-2">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Due Soon', count: notifs.filter(n => n.type === 'due_soon').length, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
          { label: 'Fraud Alerts', count: notifs.filter(n => n.type === 'fraud_alert').length, color: 'text-red-400', bg: 'bg-red-500/10' },
          { label: 'High Risk', count: notifs.filter(n => n.type === 'high_risk').length, color: 'text-red-400', bg: 'bg-red-500/10' },
          { label: 'Payments', count: notifs.filter(n => n.type === 'paid').length, color: 'text-green-400', bg: 'bg-green-500/10' },
        ].map(({ label, count, color, bg }) => (
          <div key={label} className="card">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${bg}`}><Bell size={20} className={color} /></div>
              <div>
                <p className="text-2xl font-bold">{count}</p>
                <p className="text-gray-500 text-sm">{label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {notifs.length === 0 ? (
        <div className="card text-center py-12">
          <Bell size={48} className="mx-auto text-gray-500 mb-3" />
          <p className="text-lg font-medium text-gray-400">No notifications</p>
          <p className="text-gray-500 text-sm">You're all caught up!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifs.map((n, i) => (
            <div key={i} className={`card flex items-start gap-4 border-l-4 ${severityBorder(n.severity)}`}>
              <div className="mt-0.5">{severityIcon(n.severity)}</div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-gray-400">{typeLabel(n.type)}</span>
                  <span className={`badge ${n.severity === 'critical' ? 'badge-red' : n.severity === 'warning' ? 'badge-yellow' : n.severity === 'success' ? 'badge-green' : 'badge-blue'}`}>
                    {n.severity}
                  </span>
                </div>
                <p className="text-sm text-gray-200">{n.message}</p>
                {n.date && <p className="text-xs text-gray-500 mt-1">{n.date}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;
