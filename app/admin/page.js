'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminRedirect() {
  const router = useRouter();

  useEffect(() => {
    try {
      // Use consistent admin token
      const tokenKey = 'dict-starlink-admin-token';
      const stored = localStorage.getItem(tokenKey);
      if (!stored) {
        router.push('/login');
        return;
      }
      const user = JSON.parse(stored);
      if (user.role === 'Admin') {
        router.push('/dashboard');
      } else {
        // Non-admin should not be here; redirect to user portal login
        router.push('/login');
      }
    } catch (err) {
      console.error('Admin redirect error:', err);
    }
  }, [router]);

  return (
    <div className="flex-1 flex items-center justify-center bg-slate-50 min-h-[calc(100vh-70px)]">
      <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}
