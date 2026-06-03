import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, Shield, Zap, TrendingUp, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const Landing = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
        toast.success('Welcome back!');
      } else {
        await register(name, email, password);
        toast.success('Account created successfully!');
      }
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Something went wrong');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0F1117] flex">
      <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 max-w-xl">
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 bg-accent/10 rounded-xl">
              <Receipt className="text-accent" size={28} />
            </div>
            <span className="text-2xl font-bold">Invoice<span className="text-accent">Cash</span></span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold leading-tight mb-3">
            AI-Powered<br />
            <span className="text-accent">Invoice-to-Cash</span>
          </h1>
          <p className="text-gray-400 text-lg">Automate your Invoice-to-Cash workflow with intelligent OCR, fraud detection, and predictive risk scoring.</p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-10">
          {[
            { icon: Zap, label: 'Auto Extraction', desc: 'PDF OCR parsing' },
            { icon: Shield, label: 'Fraud Detection', desc: 'ML anomaly detection' },
            { icon: TrendingUp, label: 'Risk Scoring', desc: 'Predictive analytics' },
            { icon: ArrowRight, label: 'Smart Collections', desc: 'Auto follow-ups' },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="glass rounded-xl p-4 hover:border-accent/30 transition-all">
              <Icon size={18} className="text-accent mb-2" />
              <p className="font-medium text-sm">{label}</p>
              <p className="text-gray-500 text-xs">{desc}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4 text-gray-500 text-sm">
          <span className="flex items-center gap-1"><TrendingUp size={14} /> 99.9% Uptime</span>
          <span className="w-1 h-1 rounded-full bg-gray-600" />
          <span className="flex items-center gap-1"><Shield size={14} /> SOC 2 Compliant</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-8">
        <div className="w-full max-w-md">
          <div className="card p-8">
            <h2 className="text-2xl font-bold mb-1">{isLogin ? 'Welcome back' : 'Create account'}</h2>
            <p className="text-gray-500 text-sm mb-6">{isLogin ? 'Sign in to your account' : 'Get started with your free account'}</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1.5">Full Name</label>
                  <input type="text" className="input-field" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
              )}
              <div>
                <label className="block text-sm text-gray-400 mb-1.5">Email</label>
                <input type="email" className="input-field" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1.5">Password</label>
                <input type="password" className="input-field" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div className="mt-6 text-center">
              <button onClick={() => setIsLogin(!isLogin)} className="text-sm text-accent hover:text-accent-light transition-colors">
                {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Landing;
