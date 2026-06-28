'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Key, Mail, AlertCircle, Sparkles } from 'lucide-react';


export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [port, setPort] = useState('3000');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPort(window.location.port || '3000');
    }
  }, []);

  // If already logged in, redirect based on role and port
  useEffect(() => {
    try {
      const port = window.location.port;
  const tokenKey = port === '3000' ? 'dict-starlink-user-token' : 'dict-starlink-admin-token';
  const stored = localStorage.getItem(tokenKey);
      if (stored) {
        const user = JSON.parse(stored);
        const port = window.location.port;
        if (user.role === 'Admin') {
          if (port === '3001') {
            router.push('/dashboard');
          } else {
            window.location.href = 'http://localhost:3001/dashboard';
          }
        } else {
          if (port === '3000' || port === '') {
            router.push('/');
          } else {
            window.location.href = 'http://localhost:3000/';
          }
        }
      }
    } catch (err) {
      console.error('Error auto-redirecting:', err);
    }
  }, [router]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const user = await response.json();
      if (user) {
        // Store session in localStorage
        localStorage.setItem(user.role === 'Admin' ? 'dict-starlink-admin-token' : 'dict-starlink-user-token', JSON.stringify(user));
        
        // Dispatch event so other components (like Header) sync up immediately
        window.dispatchEvent(new Event('auth-changed'));

        // Absolute cross-port redirects as required
        if (user.role === 'Admin') {
          window.location.href = 'http://localhost:3001/dashboard';
        } else {
          window.location.href = 'http://localhost:3000/';
        }
      } else {
        setError('Invalid email or password.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('An error occurred during sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 w-full min-h-[calc(100vh-70px)] bg-radial from-slate-900 via-slate-950 to-black flex items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative cyber grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0032a00d_1px,transparent_1px),linear-gradient(to_bottom,#0032a00d_1px,transparent_1px)] bg-[size:4rem_4rem]"></div>
      
      {/* Light glow effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#0032A0]/10 rounded-full blur-3xl -z-10"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-red-600/5 rounded-full blur-3xl -z-10"></div>

      {/* Main card */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        
        {/* Left Side: Brand Visuals */}
        <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left text-white px-4">
          
          {/* Logo badge in center */}
          <div className="w-44 h-44 md:w-52 md:h-52 relative mb-6 animate-[pulse_4s_infinite]">
            {/* Outer rotation line */}
            <div className="absolute inset-0 rounded-full border border-blue-500/20 border-dashed animate-[spin_60s_linear_infinite]"></div>
            
            <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_15px_rgba(0,50,160,0.3)]">
              <circle cx="50" cy="50" r="46" fill="#030712" stroke="#0032A0" strokeWidth="1.5" />
              <g clipPath="url(#login-logo-clip)">
                <clipPath id="login-logo-clip">
                  <circle cx="50" cy="50" r="41" />
                </clipPath>
                <circle cx="50" cy="50" r="41" fill="#0f172a" />
                <path d="M 50 50 L 91 50 A 41 41 0 0 0 50 9 Z" fill="#0032A0" opacity="0.8" />
                <path d="M 50 50 L 91 50 A 41 41 0 0 1 20 77 Z" fill="#CE1126" opacity="0.8" />
                
                {/* Micro tech grid */}
                <circle cx="50" cy="50" r="35" fill="none" stroke="#334155" strokeWidth="0.5" strokeDasharray="3 3" />
                <circle cx="50" cy="50" r="28" fill="none" stroke="#334155" strokeWidth="0.5" strokeDasharray="3 3" />
                <circle cx="50" cy="50" r="21" fill="none" stroke="#334155" strokeWidth="0.5" strokeDasharray="3 3" />
                
                {/* Gold geometric maps */}
                <polygon points="45,18 49,20 46,28 41,30 43,40 47,43 53,38 51,30 47,26 48,18" fill="#EAB308" />
                <polygon points="53,46 57,45 59,50 55,53 51,52 49,48" fill="#EAB308" />
                <polygon points="57,49 61,48 63,52 59,55 56,52" fill="#EAB308" />
                <polygon points="53,56 63,56 65,66 57,67 51,63 49,58" fill="#EAB308" />
                <polygon points="35,42 39,46 34,53 31,51" fill="#EAB308" />
                
                {/* Cyber network */}
                <g stroke="#ffffff" strokeWidth="0.75" opacity="0.9">
                  <line x1="45" y1="23" x2="43" y2="36" />
                  <line x1="43" y1="36" x2="48" y2="42" />
                  <line x1="48" y1="42" x2="55" y2="50" />
                  <line x1="55" y1="50" x2="56" y2="60" />
                  <line x1="56" y1="60" x2="50" y2="62" />
                  <line x1="43" y1="36" x2="35" y2="48" />
                  <line x1="48" y1="42" x2="59" y2="52" />
                  
                  <circle cx="45" cy="23" r="1.5" fill="#ffffff" />
                  <circle cx="43" cy="36" r="1.5" fill="#ffffff" />
                  <circle cx="48" cy="42" r="1.5" fill="#ffffff" />
                  <circle cx="35" cy="48" r="1.5" fill="#ffffff" />
                  <circle cx="55" cy="50" r="1.5" fill="#ffffff" />
                  <circle cx="59" cy="52" r="1.5" fill="#ffffff" />
                  <circle cx="56" cy="60" r="1.5" fill="#ffffff" />
                  <circle cx="50" cy="62" r="1.5" fill="#ffffff" />
                </g>
              </g>

              {/* Binary and Year Text paths */}
              <path id="loginPathTop" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
              <path id="loginPathBottom" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
              
              <text fontFamily="monospace" fontSize="4.2" fontWeight="bold" fill="#38bdf8">
                <textPath href="#loginPathTop" startOffset="50%" textAnchor="middle">
                  01000100 01001001 01000011 01010100
                </textPath>
              </text>
              
              <text fontFamily="sans-serif" fontSize="4.5" fontWeight="bold" fill="#38bdf8">
                <textPath href="#loginPathBottom" startOffset="50%" textAnchor="middle">
                  • 2016 •
                </textPath>
              </text>
            </svg>
          </div>

          <h1 className="text-4xl md:text-5xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-blue-200">
            RESERVE <span className="text-[#EAB308]">LEO</span>
          </h1>
          <p className="text-blue-400 text-xs font-bold tracking-widest uppercase mt-2">
            Low Earth Orbit Satellite Reservation Portal
          </p>
          <div className="h-1 w-20 bg-gradient-to-r from-[#0032A0] to-[#CE1126] rounded-full my-6 mx-auto lg:mx-0"></div>
          <p className="text-slate-400 text-sm max-w-md leading-relaxed">
            Provincial and regional network command terminal. Register new reservation deployments, inspect hardware conditions, and manage local assets.
          </p>
        </div>

        {/* Right Side: Login Form */}
        <div className="lg:col-span-5">
          <div className="bg-slate-900/60 backdrop-blur-md border border-slate-800 rounded-[32px] p-8 md:p-10 shadow-2xl relative">
            
            {/* Header info inside card */}
            <div className="mb-6 flex justify-between items-center">
              <span className="text-xs uppercase font-extrabold tracking-widest text-slate-400">Security Gate</span>
              <span className="text-[10px] py-1 px-2.5 bg-slate-800 text-blue-400 rounded-full font-bold flex items-center gap-1.5 border border-slate-700">
                <Sparkles className="w-3 h-3 text-amber-400 animate-spin" />
                DICT Region IV-A
              </span>
            </div>

            <h3 className="text-xl font-bold text-white mb-2">Account Login</h3>
            <p className="text-xs text-slate-400 mb-6">Enter your credentials to enter the satellite network</p>

            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              
              {/* Email Input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Office/Admin Email</label>
                <div className="relative">
                  <input
                    type="email"
                    id="login-email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="e.g. batangas@dict.gov.ph"
                    className="w-full pl-10 pr-4 py-3 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                  />
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                </div>
              </div>

              {/* Password Input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Access Password</label>
                <div className="relative">
                  <input
                    type="password"
                    id="login-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-3 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                  />
                  <Key className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                </div>
              </div>

              {/* Error box */}
              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl p-3.5 flex items-start gap-2.5 text-xs font-semibold mt-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Login Button */}
              <button
                type="submit"
                id="login-submit"
                disabled={loading}
                className="w-full py-3.5 mt-4 bg-gradient-to-r from-[#0032A0] to-[#002266] hover:from-[#002266] hover:to-[#0032A0] text-white rounded-xl text-sm font-bold tracking-wide transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Shield className="w-4 h-4" />
                    <span>Authorize Terminal</span>
                  </>
                )}
              </button>
            </form>



          </div>
          
          {/* Portal Switcher */}
          <div className="mt-4 text-center">
            {port === '3001' ? (
              <a 
                href="http://localhost:3000/login" 
                id="portal-switcher-to-user"
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors uppercase tracking-wider py-2 px-4 bg-slate-900/40 hover:bg-slate-900/80 border border-slate-800 rounded-xl"
              >
                Switch to User Portal
              </a>
            ) : (
              <a 
                href="http://localhost:3001/login" 
                id="portal-switcher-to-admin"
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors uppercase tracking-wider py-2 px-4 bg-slate-900/40 hover:bg-slate-900/80 border border-slate-800 rounded-xl"
              >
                Switch to Admin Portal
              </a>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
