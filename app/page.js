'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import BranchCarousel from '@/components/BranchCarousel';

// Import FullCalendar dynamically to avoid SSR "window is not defined" issues
const SidebarCalendar = dynamic(() => import('@/components/SidebarCalendar'), {
  ssr: false,
  loading: () => (
    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col justify-center items-center h-[350px]">
      <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
      <p className="text-gray-400 text-xs mt-3">Loading Calendar...</p>
    </div>
  ),
});

export default function Home() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    try {
      // Use consistent token key for user portal
      const tokenKey = 'dict-starlink-user-token';
      const stored = localStorage.getItem(tokenKey);
      if (!stored) {
        window.location.href = '/login';
        return;
      }
      // Parse user session
      const user = JSON.parse(stored);
      // Mark as authorized for any valid user token
      setAuthorized(true);
    } catch (err) {
      console.error('Auth check error in user portal:', err);
    }
  }, [router]);

  if (!authorized) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 min-h-[calc(100vh-70px)]">
        <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row p-6 md:p-12 gap-8 items-stretch max-w-[1400px] mx-auto w-full">
      {/* Sidebar - Left */}
      <aside className="w-full md:w-[360px] flex-shrink-0 flex flex-col justify-between gap-6">
        <div className="flex-1">
          <SidebarCalendar />
        </div>
        
        {/* Return Process Button */}
        <Link 
          href="/return"
          className="w-full bg-[#E2E8F0] border border-gray-300 rounded-2xl p-4 flex items-center justify-center gap-3 text-gray-700 font-bold hover:bg-gray-200 transition-all shadow-sm active:scale-[0.98]"
          id="btn-return-process"
        >
          <RefreshCw className="w-5 h-5" />
          <span>Return Process</span>
        </Link>
      </aside>

      {/* Main Content Area - Right */}
      <main className="flex-1 bg-white/60 backdrop-blur-sm rounded-[32px] p-8 md:p-12 border border-white flex flex-col justify-center shadow-lg relative min-h-[500px]">
        <BranchCarousel />
        
        {/* Admin portal shortcut removed to sandbox admin portal. */}
      </main>
    </div>
  );
}
