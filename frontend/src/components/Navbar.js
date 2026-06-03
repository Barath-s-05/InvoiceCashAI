import React, { useState, useEffect, useRef } from 'react';
import { Bell, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Navbar = () => {
  const [notifs, setNotifs] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [search, setSearch] = useState('');
  const notifRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchNotifs = () => {
      axios.get(`${API}/notifications`).then(({ data }) => setNotifs(data)).catch(() => {});
    };
    fetchNotifs();
    const iv = setInterval(fetchNotifs, 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (search.trim()) navigate(`/invoices?search=${search}`);
  };

  const severityColor = (sev) => {
    switch (sev) {
      case 'critical': return 'border-l-red-500';
      case 'warning': return 'border-l-yellow-500';
      case 'success': return 'border-l-green-500';
      default: return 'border-l-blue-500';
    }
  };

  const unread = notifs.length;

  return (
    <header className="h-16 bg-[#1A1D27]/80 backdrop-blur-xl border-b border-[#2A2D3A] flex items-center justify-between px-6 sticky top-0 z-30">
      <form onSubmit={handleSearch} className="relative w-80">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          type="text"
          placeholder="Search invoices..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field pl-10 pr-4"
        />
      </form>

      <div className="relative" ref={notifRef}>
        <button onClick={() => setShowNotifs(!showNotifs)} className="relative p-2 rounded-lg hover:bg-white/5 transition-colors">
          <Bell size={20} className="text-gray-400" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>

        {showNotifs && (
          <div className="absolute right-0 top-full mt-2 w-96 max-h-96 overflow-y-auto card shadow-2xl border-accent/20 z-50">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#2A2D3A]">
              <h3 className="font-semibold text-sm">Notifications</h3>
              <button onClick={() => setShowNotifs(false)}><X size={14} className="text-gray-500" /></button>
            </div>
            {notifs.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-4">No notifications</p>
            ) : (
              notifs.map((n, i) => (
                <div key={i} className={`text-sm py-2.5 px-3 border-l-2 ${severityColor(n.severity)} mb-1 rounded-r-lg hover:bg-white/5 transition-colors`}>
                  <p className="text-gray-200">{n.message}</p>
                  {n.date && <p className="text-gray-500 text-xs mt-0.5">{n.date}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
