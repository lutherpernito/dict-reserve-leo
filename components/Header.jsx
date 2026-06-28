'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, User, Shield } from 'lucide-react';
import { getCurrentPortal } from '@/lib/routing';

export default function Header() {
  const router = useRouter();
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Check user session
    const loadSession = () => {
      try {
        const currentPortal = getCurrentPortal();
        const tokenKey = currentPortal === 'admin' ? 'dict-starlink-admin-token' : 'dict-starlink-user-token';
  const stored = localStorage.getItem(tokenKey);
  if (stored) {
    setUser(JSON.parse(stored));
  } else {
    setUser(null);
  }
      } catch (err) {
        console.error('Error loading session in header:', err);
      }
    };

    loadSession();
    
    // Listen for custom login/logout events to keep header in sync
    window.addEventListener('auth-changed', loadSession);
    return () => window.removeEventListener('auth-changed', loadSession);
  }, []);

  const handleLogout = () => {
    const currentPortal = getCurrentPortal();
    const tokenKey = currentPortal === 'admin' ? 'dict-starlink-admin-token' : 'dict-starlink-user-token';
    localStorage.removeItem(tokenKey);
    window.dispatchEvent(new Event('auth-changed'));
    router.push('/login');
  };

  return (
    <header className="w-full bg-white border-b border-gray-200 py-3 px-6 md:px-12 flex justify-between items-center shadow-xs sticky top-0 z-50">
      <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
        {/* Official DICT SVG Logo - Premium High-Fidelity */}
        <div className="w-11 h-11 relative flex-shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {/* Outer ring */}
            <circle cx="50" cy="50" r="47" fill="#ffffff" stroke="#0032A0" strokeWidth="2" />
            
            {/* Inner clip region */}
            <g clipPath="url(#header-logo-clip)">
              <clipPath id="header-logo-clip">
                <circle cx="50" cy="50" r="41" />
              </clipPath>
              
              {/* White background left */}
              <rect x="0" y="0" width="100" height="100" fill="#f8fafc" />
              
              {/* Blue sector (top-right) */}
              <path d="M 50 50 L 92 50 A 42 42 0 0 0 50 8 Z" fill="#0032A0" />
              
              {/* Red sector (bottom) */}
              <path d="M 50 50 L 92 50 A 42 42 0 0 1 20 78 Z" fill="#CE1126" />
              
              {/* Concentric grid lines for technology badge */}
              <circle cx="50" cy="50" r="36" fill="none" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="2 2" />
              <circle cx="50" cy="50" r="30" fill="none" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="2 2" />
              <circle cx="50" cy="50" r="24" fill="none" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="2 2" />
              <circle cx="50" cy="50" r="18" fill="none" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="2 2" />

              {/* Stylized geometric Map of the Philippines */}
              {/* Luzon */}
              <polygon points="45,18 49,20 46,28 41,30 43,40 47,43 53,38 51,30 47,26 48,18" fill="#EAB308" />
              {/* Visayas */}
              <polygon points="53,46 57,45 59,50 55,53 51,52 49,48" fill="#EAB308" />
              <polygon points="57,49 61,48 63,52 59,55 56,52" fill="#EAB308" />
              {/* Mindanao */}
              <polygon points="53,56 63,56 65,66 57,67 51,63 49,58" fill="#EAB308" />
              {/* Palawan */}
              <polygon points="35,42 39,46 34,53 31,51" fill="#EAB308" />
              
              {/* Network Graph Overlay */}
              <g stroke="#ffffff" strokeWidth="0.75" opacity="0.95">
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
            <path id="hdrPathTop" d="M 11 50 A 39 39 0 0 1 89 50" fill="none" />
            <path id="hdrPathBottom" d="M 89 50 A 39 39 0 0 1 11 50" fill="none" />
            
            <text fontFamily="monospace" fontSize="4.2" fontWeight="bold" fill="#0032A0">
              <textPath href="#hdrPathTop" startOffset="50%" textAnchor="middle">
                01000100 01001001 01000011 01010100
              </textPath>
            </text>
            
            <text fontFamily="sans-serif" fontSize="4.5" fontWeight="bold" fill="#0032A0">
              <textPath href="#hdrPathBottom" startOffset="50%" textAnchor="middle">
                • 2016 •
              </textPath>
            </text>
          </svg>
        </div>
        
        {/* Logo Text */}
        <div className="flex flex-col">
          <span className="text-2xl font-black tracking-tight text-[#0032A0] leading-none">DICT</span>
          <span className="text-[9px] font-semibold text-[#CE1126] tracking-wider uppercase leading-none mt-0.5">REGION IV-A</span>
        </div>
      </Link>
      
      {/* Session User / Logout Area */}
      {user ? (
        <div className="flex items-center gap-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="hidden sm:flex flex-col items-end text-right">
            <span className="text-xs font-bold text-gray-700 flex items-center gap-1">
              {user.role === 'Admin' ? (
                <Shield className="w-3.5 h-3.5 text-[#0032A0]" />
              ) : (
                <User className="w-3.5 h-3.5 text-gray-500" />
              )}
              <span>{user.first_name} {user.last_name}</span>
            </span>
            <span className="text-[10px] text-gray-400 font-medium">
              {user.role === 'Admin' ? 'DICT Regional Admin' : `${user.department || 'Provincial Coordinator'}`}
            </span>
          </div>
          <div className="h-8 w-px bg-gray-200"></div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 py-1.5 px-3 bg-slate-50 border border-gray-200 text-gray-600 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 rounded-lg text-xs font-semibold transition-all active:scale-95 cursor-pointer"
            id="btn-logout"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Log Out</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <Link
            href="/login"
            className="py-1.5 px-4 bg-[#0032A0] hover:bg-[#002266] text-white rounded-lg text-xs font-bold transition-all active:scale-95 shadow-sm"
          >
            Sign In
          </Link>
        </div>
      )}
    </header>
  );
}
