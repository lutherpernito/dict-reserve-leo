'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import nextDynamic from 'next/dynamic';

const SidebarCalendar = nextDynamic(() => import('@/components/SidebarCalendar'), {
  ssr: false,
  loading: () => (
    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col justify-center items-center h-[350px]">
      <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
      <p className="text-gray-400 text-xs mt-3">Loading Calendar...</p>
    </div>
  ),
});

import { 
  ShieldAlert, 
  Calendar, 
  CheckCircle, 
  XCircle, 
  Play, 
  RefreshCw, 
  HardDrive, 
  FileText, 
  Search,
  Users,
  UserPlus,
  LayoutDashboard,
  LogOut,
  MapPin,
  ClipboardList,
  AlertCircle,
  Plus,
  Download
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { getCurrentPortal, redirectToPortal } from '@/lib/routing';

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch (err) {
    return dateStr;
  }
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return 'N/A';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (err) {
    return dateStr;
  }
};

const getAssetSerialNumber = (logItem, unitsList) => {
  if (logItem.starlink_unit_id) {
    const u = unitsList.find(unit => String(unit.id) === String(logItem.starlink_unit_id));
    if (u) return u.serial_number;
  }
  const match = logItem.purpose?.match(/\(Unit:\s*([^)]+)\)/);
  if (match && match[1]) {
    return match[1].trim();
  }
  return 'N/A';
};

const cleanPurpose = (purposeStr) => {
  if (!purposeStr) return '';
  return purposeStr.replace(/\s*\(Unit:\s*[^)]+\)/, '').trim();
};

const isPlanExpiringSoon = (dateStr) => {
  if (!dateStr) return false;
  try {
    const expiryDate = new Date(dateStr);
    if (isNaN(expiryDate.getTime())) return false;
    const today = new Date();
    const diffTime = expiryDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  } catch (err) {
    return false;
  }
};

export default function DashboardClient() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  
  // Data States
  const [reservations, setReservations] = useState([]);
  const [units, setUnits] = useState([]);
  const [logs, setLogs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [securityLogs, setSecurityLogs] = useState([]);
  
  // Search / filter states for security logs
  const [securitySearchQuery, setSecuritySearchQuery] = useState('');
  const [securityStatusFilter, setSecurityStatusFilter] = useState('all');
  const [securityMonthFilter, setSecurityMonthFilter] = useState('all');

  const [editingDates, setEditingDates] = useState({});

  const toDateInputString = (dateStr) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '';
      return date.toISOString().split('T')[0];
    } catch {
      return '';
    }
  };

  const handleDateChange = (unitId, field, val) => {
    setEditingDates(prev => ({
      ...prev,
      [unitId]: {
        ...(prev[unitId] || {
          start: toDateInputString(units.find(u => u.id === unitId)?.plan_start_date),
          expiry: toDateInputString(units.find(u => u.id === unitId)?.plan_expiry_date)
        }),
        [field]: val
      }
    }));
  };

  const handleUpdatePlan = async (unitId, startDate, expiryDate) => {
    try {
      const res = await fetch('/api/admin/units/update-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId, planStartDate: startDate, planExpiryDate: expiryDate })
      });
      if (res.ok) {
        setSuccessMsg('Plan timeline updated successfully.');
        setTimeout(() => setSuccessMsg(''), 3000);
        handleRefresh();
      } else {
        setErrorMsg('Failed to update plan dates.');
        setTimeout(() => setErrorMsg(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Error updating plan dates.');
      setTimeout(() => setErrorMsg(''), 3000);
    }
  };
  
  // Navigation State
  const [activeModule, setActiveModule] = useState('dashboard'); // dashboard, approval, fleet, staff, accounts
  const [activeTab, setActiveTab] = useState('all'); // all, Pending, Approved, Ongoing, Completed
  
  // UI States
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');


  // Form States - Account Management
  const [newAccount, setNewAccount] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    gmail: '',
    contactNumber: '',
    department: '',
    position: '',
    password: '',
    confirmPassword: '',
    role: 'User'
  });

  // Form States - Fleet Operations Hub
  const [newUnitSerial, setNewUnitSerial] = useState('');

  // Enforce auth check and load data
  useEffect(() => {
    try {
      const currentPortal = getCurrentPortal();
      const tokenKey = currentPortal === 'admin' ? 'dict-starlink-admin-token' : 'dict-starlink-user-token';
      const stored = localStorage.getItem(tokenKey);
      if (!stored) {
        redirectToPortal('Admin', '/login');
        return;
      }
      
      const sessionUser = JSON.parse(stored);
      // Only permit admins on admin portal
      if (sessionUser.role !== 'Admin') {
        redirectToPortal('User');
        return;
      }

      setUser(sessionUser);
    } catch (err) {
      console.error('Session guard error:', err);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    async function loadAdminData() {
      setLoading(true);
      try {
        const res = await fetch('/api/admin/pending');
        const data = await res.json();
        setReservations(data.reservations || []);
        setUnits(data.units || []);
        setLogs(data.logs || []);
        setStaff(data.staff || []);
        setAccounts(data.accounts || []);

        const logsRes = await fetch('/api/admin/logs');
        const logsData = await logsRes.json();
        setSecurityLogs(logsData || []);
      } catch (error) {
        console.error('Error loading admin dashboard data:', error);
      } finally {
        setLoading(false);
      }
    }
    loadAdminData();
  }, [refreshTrigger, user]);

  const handleRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  const handleLogout = () => {
    const currentPortal = getCurrentPortal();
    const tokenKey = currentPortal === 'admin' ? 'dict-starlink-admin-token' : 'dict-starlink-user-token';
    localStorage.removeItem(tokenKey);
    window.dispatchEvent(new Event('auth-changed'));
    window.location.href = '/login';
  };

  // Approval Center actions
  const handleStatusUpdate = async (resId, newStatus) => {
    try {
      await fetch(`/api/admin/reservations/${resId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      
      // Dispatch event to update calendar
      window.dispatchEvent(new Event('reservation-updated'));
      handleRefresh();
    } catch (error) {
      console.error('Error updating reservation status:', error);
    }
  };

  // Fleet Operations Hub actions
  const handleUnitStatusToggle = async (unitId, currentStatus) => {
    try {
      const nextStatus = currentStatus === 'Available' ? 'Maintenance' : 'Available';
      await fetch(`/api/admin/units/${unitId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      handleRefresh();
    } catch (error) {
      console.error('Error toggling unit status:', error);
    }
  };

  const handleAddUnit = async (e) => {
    e.preventDefault();
    if (!newUnitSerial.trim()) return;

    try {
      await fetch('/api/admin/units', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serial_number: newUnitSerial.trim(),
          current_status: 'Available'
        })
      });
      setNewUnitSerial('');
      setSuccessMsg('Starlink unit added successfully.');
      setTimeout(() => setSuccessMsg(''), 3000);
      handleRefresh();
    } catch (err) {
      console.error(err);
    }
  };


  const handleDeleteStaff = async (id) => {
    try {
      await fetch(`/api/admin/staff/${id}`, {
        method: 'DELETE'
      });
      handleRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteAccount = async (account) => {
    const confirmDelete = window.confirm(`Are you sure you want to permanently delete the account for "${account.username}"? This action cannot be undone.`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/admin/accounts/${account.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setStaff(prevStaff => prevStaff.filter(person => person.id !== account.id));
        setAccounts(prevAccounts => prevAccounts.filter(acc => acc.id !== account.id));
        setSuccessMsg('Account deleted successfully.');
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setErrorMsg('Failed to delete account.');
        setTimeout(() => setErrorMsg(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Error deleting account.');
      setTimeout(() => setErrorMsg(''), 3000);
    }
  };

  // Account Management actions
  const handleAddAccount = async (e) => {
    e.preventDefault();
    if (
      !newAccount.firstName || 
      !newAccount.lastName || 
      !newAccount.dob || 
      !newAccount.gmail || 
      !newAccount.contactNumber || 
      !newAccount.department || 
      !newAccount.position || 
      !newAccount.password || 
      !newAccount.confirmPassword ||
      !newAccount.role
    ) {
      setErrorMsg('Please fill in all details.');
      return;
    }

    if (newAccount.password !== newAccount.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    try {
      await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newAccount.gmail,
          password: newAccount.password,
          first_name: newAccount.firstName,
          last_name: newAccount.lastName,
          dob: newAccount.dob,
          department: newAccount.department,
          position: newAccount.position,
          role: newAccount.role,
          contact_number: newAccount.contactNumber
        })
      });

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.8 }
      });

      setNewAccount({
        firstName: '',
        lastName: '',
        dob: '',
        gmail: '',
        contactNumber: '',
        department: '',
        position: '',
        password: '',
        confirmPassword: '',
        role: 'User'
      });
      setSuccessMsg('Account created successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
      setErrorMsg('');
      handleRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to generate account.');
    }
  };

  // Calculations
  const stats = {
    total: reservations.length,
    pending: reservations.filter(r => r.status === 'Pending').length,
    active: reservations.filter(r => r.status === 'Ongoing').length,
    maintenance: units.filter(u => u.current_status === 'Maintenance').length
  };

  // Filter reservations based on active tab and search query
  const filteredReservations = reservations
    .filter(res => {
      if (activeTab !== 'all' && res.status !== activeTab) return false;
      
      const query = searchQuery.toLowerCase();
      return (
        res.requestor.toLowerCase().includes(query) ||
        res.office_name.toLowerCase().includes(query) ||
        res.purpose.toLowerCase().includes(query) ||
        res.location.toLowerCase().includes(query)
      );
    });

  if (!user) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900 text-white min-h-screen">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex bg-slate-50 text-slate-900 min-h-screen">
      
      {/* 1. PROFESSIONAL ADMIN SIDEBAR */}
      <aside className="w-64 bg-slate-900 text-slate-200 flex flex-col justify-between flex-shrink-0 shadow-lg border-r border-slate-800">
        <div>
          {/* Sidebar Branding Header */}
          <div className="p-6 border-b border-slate-800 flex items-center gap-3">
            <div className="w-8 h-8 relative flex-shrink-0 bg-white rounded-full p-0.5">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <circle cx="50" cy="50" r="48" fill="#0032A0" />
                <path d="M 20 80 Q 50 20 80 80" fill="none" stroke="#EAB308" strokeWidth="6" />
                <circle cx="50" cy="45" r="8" fill="#ffffff" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-black text-white tracking-tight leading-none">DICT</span>
              <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">COMMAND CENTER</span>
            </div>
          </div>

          {/* Active Session Info */}
          <div className="mx-4 my-5 p-3.5 bg-slate-950/40 border border-slate-800 rounded-2xl">
            <p className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">Active Terminal</p>
            <p className="text-xs font-bold text-slate-200 mt-1 truncate">{user.first_name} {user.last_name}</p>
            <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-[#0032A0]/20 text-[#0032A0] border border-[#0032A0]/30 font-extrabold text-[8px] uppercase tracking-wider">
              {user.role} Privilege
            </span>
          </div>

          {/* Navigation Menu Links */}
          <nav className="px-4 flex flex-col gap-1">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'approval', label: 'Approval Center', icon: ClipboardList },
              { id: 'fleet', label: 'Fleet Operations Hub', icon: HardDrive },
              { id: 'staff', label: '👥 Account List', icon: Users },
              { id: 'accounts', label: '➕ Account Management', icon: UserPlus },
              { id: 'security', label: 'Security & System Logs', icon: ShieldAlert },
            ].map(item => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveModule(item.id);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all ${
                    isActive 
                      ? 'bg-[#0032A0] text-white shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Logout */}
        <div className="p-4 border-t border-slate-800 flex flex-col gap-2">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl text-xs font-bold border border-rose-500/20 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout Terminal</span>
          </button>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE AREA */}
      <main className="flex-1 flex flex-col min-w-0">
        
        {/* Top Navbar */}
        <header className="bg-white border-b border-gray-200 py-4 px-8 flex justify-between items-center h-16">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">System environment</span>
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded text-[10px] font-bold tracking-wider">
              ONLINE ADMIN PORTAL
            </span>
          </div>
          
          <button
            onClick={handleRefresh}
            className="flex items-center gap-1.5 py-1.5 px-3 border border-gray-200 rounded-lg bg-white hover:bg-gray-50 text-xs font-bold text-gray-600 transition-all shadow-xs active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Workspace</span>
          </button>
        </header>

        {/* Workspace Views */}
        <div className="flex-1 p-8 md:p-12 overflow-y-auto max-w-[1400px] w-full mx-auto">
          
          {/* Notifications */}
          {successMsg && (
            <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl p-4 text-xs font-bold flex items-center gap-2 animate-[slideDown_0.2s_ease-out]">
              <CheckCircle className="w-4 h-4" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="mb-6 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-xs font-bold flex items-center gap-2 animate-[slideDown_0.2s_ease-out]">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* MODULE VIEW 1: DASHBOARD OVERVIEW */}
          {activeModule === 'dashboard' && (
            <div className="flex flex-col gap-8">
              
              <div>
                <h2 className="text-3xl font-extrabold text-[#0032A0] tracking-tight">Command Center Dashboard</h2>
                <p className="text-gray-500 text-xs mt-1 uppercase tracking-wider">DICT Region IV-A Starlink Terminal Infrastructure Overview</p>
              </div>

              {/* Stats Cards Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Requests', val: stats.total, color: 'bg-blue-50 text-blue-700 border-blue-100', icon: ClipboardList, target: 'approval' },
                  { label: 'Pending Approvals', val: stats.pending, color: 'bg-amber-50 text-amber-700 border-amber-100', icon: Calendar, target: 'approval' },
                  { label: 'Active Deployments', val: stats.active, color: 'bg-emerald-50 text-emerald-700 border-emerald-100', icon: Play, target: 'approval' },
                  { label: 'Units in Maintenance', val: stats.maintenance, color: 'bg-rose-50 text-rose-700 border-rose-100', icon: HardDrive, target: 'fleet' }
                ].map((stat, i) => (
                  <button 
                    key={i} 
                    onClick={() => setActiveModule(stat.target)}
                    className={`p-5 rounded-2xl border ${stat.color} shadow-xs flex justify-between items-center bg-white hover:shadow-md transition-all text-left w-full cursor-pointer`}
                  >
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-wider opacity-70 mb-1">{stat.label}</p>
                      <h4 className="text-3xl font-extrabold">{stat.val}</h4>
                    </div>
                    <stat.icon className="w-8 h-8 opacity-40" />
                  </button>
                ))}
              </div>

              {/* Central Grid Modules */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { id: 'approval', title: 'Approval Center', desc: 'Review, approve, and deploy incoming Starlink reservation forms.', icon: ClipboardList, color: 'border-blue-100 bg-blue-50/20' },
                  { id: 'fleet', title: 'Fleet Operations Hub', desc: 'Inspect current hardware status, toggle maintenance logs, and audit deployment units.', icon: HardDrive, color: 'border-emerald-100 bg-emerald-50/20' },
                  { id: 'staff', title: '👥 Account List', desc: 'Inspect and coordinate registered user and administrator accounts.', icon: Users, color: 'border-purple-100 bg-purple-50/20' },
                  { id: 'accounts', title: '➕ Account Management', desc: 'Generate provincial credential credentials to secure regional reservations.', icon: UserPlus, color: 'border-amber-100 bg-amber-50/20' }

                ].map(mod => {
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.id}
                      onClick={() => setActiveModule(mod.id)}
                      className={`p-6 rounded-[24px] border ${mod.color} hover:bg-white transition-all text-left shadow-sm hover:shadow-md cursor-pointer flex gap-4`}
                    >
                      <div className="p-3 bg-white rounded-xl shadow-xs border border-gray-100 text-[#0032A0] flex-shrink-0 h-fit">
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-800 text-base mb-1">{mod.title}</h4>
                        <p className="text-gray-500 text-xs leading-relaxed">{mod.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Audits & Active Fleet Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Units */}
                <div className="lg:col-span-1 bg-white p-6 rounded-[24px] border border-gray-200/60 shadow-xs flex flex-col gap-4">
                  <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-[#0032A0]" />
                    <span>Hardware Fleet Registry</span>
                  </h4>
                  <div className="flex flex-col gap-2 max-h-[250px] overflow-y-auto pr-1">
                    {units.slice(0, 4).map(unit => (
                      <div key={unit.id} className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-700">{unit.serial_number}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          unit.current_status === 'Available' ? 'bg-emerald-50 text-emerald-700' :
                          unit.current_status === 'Deployed' ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
                        }`}>
                          {unit.current_status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Audit logs */}
                <div className="lg:col-span-2 bg-white p-6 rounded-[24px] border border-gray-200/60 shadow-xs flex flex-col gap-4">
                  <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0032A0]" />
                    <span>Recent Return Logs Audit</span>
                  </h4>
                  <div className="flex flex-col gap-3 max-h-[250px] overflow-y-auto pr-1">
                    {logs.length === 0 ? (
                      <p className="text-gray-400 italic text-xs text-center py-8">No return logs recorded.</p>
                    ) : (
                      logs.slice(0, 3).map(log => (
                        <div key={log.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs flex justify-between items-center">
                          <div>
                            <span className="font-bold text-slate-700">{log.type} Log</span>
                            <p className="text-[10px] text-gray-400 mt-0.5">Condition: {log.device_condition}</p>
                          </div>
                          <span className="text-[10px] text-gray-400">{new Date(log.timestamp).toLocaleDateString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* MODULE VIEW 2: APPROVAL CENTER */}
          {activeModule === 'approval' && (
            <div className="flex flex-col gap-6">
              
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h2 className="text-3xl font-extrabold text-[#0032A0] tracking-tight">Approval Center</h2>
                  <p className="text-gray-500 text-xs mt-1 uppercase tracking-wider">Review, authorize, or reject incoming regional Starlink reservation forms</p>
                </div>
                
                <div className="relative w-full md:w-64">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search requests..."
                    className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0032A0]"
                  />
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
                  <button
                    onClick={handleRefresh}
                    className="ml-2 py-1 px-2 bg-[#0032A0] hover:bg-[#002266] text-white rounded text-xs font-bold"
                  >
                    Refresh List
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                {['all', 'Pending', 'Approved', 'Ongoing', 'Completed'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      activeTab === tab 
                        ? 'bg-[#0032A0] text-white shadow-sm' 
                        : 'text-gray-500 hover:bg-slate-100'
                    }`}
                  >
                    {tab === 'all' ? 'All Requests' : tab}
                  </button>
                ))}
              </div>

              {/* Table */}
              <div className="bg-white rounded-[24px] border border-gray-200/60 overflow-hidden shadow-xs">
                {loading ? (
                  <div className="flex justify-center items-center py-20">
                    <div className="w-6 h-6 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : filteredReservations.length === 0 ? (
                  <div className="text-gray-400 text-center py-16 italic text-xs">
                    No reservations found matching the selected filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-gray-200/60 text-slate-500 font-bold uppercase tracking-wider">
                          <th className="p-4">Branch</th>
                          <th className="p-4">Requester</th>
                          <th className="p-4">Purpose</th>
                          <th className="p-4">Duration</th>
                          <th className="p-4">Status</th>
                          <th className="p-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredReservations.map(res => (
                          <tr key={res.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="p-4">
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0032A0] font-bold">
                                {res.office_name}
                              </span>
                            </td>
                            <td className="p-4 font-bold text-gray-800">{res.requestor}</td>
                            <td className="p-4">
                              <div className="max-w-xs truncate" title={res.purpose}>{res.purpose}</div>
                              <span className="text-[10px] text-gray-400 block mt-0.5">{res.location}</span>
                            </td>
                            <td className="p-4 font-medium text-slate-600">{res.start_date} to {res.end_date}</td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                res.status === 'Pending' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                res.status === 'Approved' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                res.status === 'Ongoing' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                'bg-slate-100 text-slate-700 border-slate-200'
                              }`}>
                                {res.status}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              <div className="flex justify-end gap-1.5">
                                {res.status === 'Pending' && (
                                  <>
                                    <button
                                      onClick={() => handleStatusUpdate(res.id, 'Approved')}
                                      className="flex items-center gap-1 py-1 px-2.5 bg-[#0032A0] hover:bg-[#002266] text-white rounded text-[10px] font-bold shadow-xs cursor-pointer"
                                    >
                                      <CheckCircle className="w-3 h-3" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      onClick={() => handleStatusUpdate(res.id, 'Rejected')}
                                      className="flex items-center gap-1 py-1 px-2.5 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded text-[10px] font-bold cursor-pointer"
                                    >
                                      <XCircle className="w-3 h-3" />
                                      <span>Reject</span>
                                    </button>
                                  </>
                                )}

                                {res.status === 'Approved' && (
                                  <button
                                    onClick={() => handleStatusUpdate(res.id, 'Ongoing')}
                                    className="flex items-center gap-1 py-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold shadow-xs cursor-pointer"
                                  >
                                    <Play className="w-3 h-3" />
                                    <span>Deploy LEO</span>
                                  </button>
                                )}

                                {res.status === 'Ongoing' && (
                                  <span className="text-[11px] text-gray-400 italic">Deploy Active (In Field)</span>
                                )}

                                {res.status === 'Completed' && (
                                  <span className="text-[11px] text-gray-400 italic">Archived</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* MODULE VIEW 3: FLEET OPERATIONS HUB */}
          {activeModule === 'fleet' && (
            <div className="flex flex-col gap-6">
              
              <div>
                <h2 className="text-3xl font-extrabold text-[#0032A0] tracking-tight">Fleet Operations Hub</h2>
                <p className="text-gray-500 text-xs mt-1 uppercase tracking-wider">Monitor active hardware inventory, register new terminal serials, and toggle maintenance states</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* Left side: Fleet Registry table */}
                <div className="lg:col-span-2 bg-white p-6 rounded-[24px] border border-gray-200/60 shadow-xs flex flex-col gap-4">
                  <h3 className="font-bold text-gray-800 text-sm">Active Hardware Registry</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-gray-200/60 text-slate-500 font-bold uppercase tracking-wider">
                          <th className="p-3">Serial Number</th>
                          <th className="p-3">Current Status</th>
                          <th className="p-3">Plan Start</th>
                          <th className="p-3">Plan Expiry</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {units.map(unit => {
                          const currentDates = editingDates[unit.id] || {
                            start: toDateInputString(unit.plan_start_date),
                            expiry: toDateInputString(unit.plan_expiry_date)
                          };

                          return (
                            <tr key={unit.id} className="hover:bg-slate-50/20">
                              <td className="p-3 font-semibold text-slate-700">{unit.serial_number}</td>
                              <td className="p-3">
                                <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-bold ${
                                  unit.current_status === 'Available' ? 'bg-emerald-50 text-emerald-700' :
                                  unit.current_status === 'Deployed' ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
                                }`}>
                                  {unit.current_status}
                                </span>
                              </td>
                              <td className="p-3">
                                <input
                                  type="date"
                                  id={`plan-start-${unit.id}`}
                                  value={currentDates.start}
                                  onChange={(e) => handleDateChange(unit.id, 'start', e.target.value)}
                                  className="px-2 py-1 border border-slate-200 rounded text-xs bg-white text-slate-700 outline-none focus:border-[#0032A0]"
                                />
                              </td>
                              <td className="p-3">
                                <div className="flex flex-col gap-1.5">
                                  <input
                                    type="date"
                                    id={`plan-expiry-${unit.id}`}
                                    value={currentDates.expiry}
                                    onChange={(e) => handleDateChange(unit.id, 'expiry', e.target.value)}
                                    className="px-2 py-1 border border-slate-200 rounded text-xs bg-white text-slate-700 outline-none focus:border-[#0032A0]"
                                  />
                                  {isPlanExpiringSoon(unit.plan_expiry_date) && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 animate-pulse text-[8px] font-extrabold w-fit uppercase tracking-wider">
                                      Expiring Soon
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="p-3 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    onClick={() => handleUpdatePlan(unit.id, currentDates.start, currentDates.expiry)}
                                    id={`update-plan-${unit.id}`}
                                    className="py-1.5 px-3 bg-[#0032A0] hover:bg-[#002266] text-white rounded text-[10px] font-bold transition-all cursor-pointer"
                                  >
                                    Update Plan
                                  </button>
                                  <button
                                    onClick={() => handleUnitStatusToggle(unit.id, unit.current_status)}
                                    disabled={unit.current_status === 'Deployed'}
                                    className={`py-1.5 px-3 border rounded text-[10px] font-bold transition-all ${
                                      unit.current_status === 'Deployed' 
                                        ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                                        : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer'
                                    }`}
                                  >
                                    Toggle Maint.
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Right side: Add unit */}
                <div className="bg-white p-6 rounded-[24px] border border-gray-200/60 shadow-xs h-fit flex flex-col gap-4">
                  <h3 className="font-bold text-gray-800 text-sm">Add Starlink Terminal</h3>
                  <p className="text-gray-400 text-[10px] leading-relaxed">Register new low earth orbit satellite kit serials into the Region IV-A database.</p>
                  
                  <form onSubmit={handleAddUnit} className="flex flex-col gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-700 uppercase mb-1">Serial Number</label>
                      <input 
                        type="text"
                        value={newUnitSerial}
                        onChange={(e) => setNewUnitSerial(e.target.value)}
                        placeholder="e.g. STAR-LINK-4482-BAT"
                        required
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0032A0]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 bg-[#0032A0] hover:bg-[#002266] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Register Kit</span>
                    </button>
                  </form>
                </div>

              </div>

              {/* Monitoring & Live Deployment Map Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* 1. READ-ONLY LIVE CALENDAR */}
                <div className="bg-white p-6 rounded-[24px] border border-gray-200/60 shadow-xs flex flex-col h-[480px]">
                  <h3 className="font-bold text-gray-800 text-sm mb-4">Live Deployment Schedule</h3>
                  <div className="flex-1 min-h-0 overflow-y-auto">
                    <SidebarCalendar />
                  </div>
                </div>

                {/* 2. REGION IV-A DEVICE MAP */}
                <LiveDeviceMap units={units} reservations={reservations} />
              </div>

            </div>
          )}

          {/* MODULE VIEW 4: ACCOUNT LIST */}
          {activeModule === 'staff' && (
            <div className="flex flex-col gap-6">
              
              <div>
                <h2 className="text-3xl font-extrabold text-[#0032A0] tracking-tight">Account List</h2>
                <p className="text-gray-500 text-xs mt-1 uppercase tracking-wider">Inspect and coordinate registered user and administrator accounts</p>
              </div>

              <div className="w-full">
                
                {/* Directory Table */}
                <div className="w-full bg-white p-6 rounded-[24px] border border-gray-200/60 shadow-xs flex flex-col gap-4">
                  <h3 className="font-bold text-gray-800 text-sm">Registered Accounts</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-gray-200/60 text-slate-500 font-bold uppercase tracking-wider">
                          <th className="p-3">ID</th>
                          <th className="p-3">Username</th>
                          <th className="p-3">Gmail Address</th>
                          <th className="p-3">Contact Number</th>
                          <th className="p-3">Role</th>
                          <th className="p-3">Department</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {staff.map(person => (
                          <tr key={person.id} className="hover:bg-slate-50/20">
                            <td className="p-3 font-mono text-slate-500">{person.id}</td>
                            <td className="p-3 font-bold text-slate-800">{person.username}</td>
                            <td className="p-3 font-mono text-slate-600">{person.email}</td>
                            <td className="p-3 font-mono text-slate-700">{person.contact_number || 'N/A'}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                person.role === 'Admin' ? 'bg-blue-50 text-[#0032A0]' : 'bg-slate-100 text-slate-700'
                              }`}>
                                {person.role === 'Provincial_User' ? 'User' : person.role}
                              </span>
                            </td>
                            <td className="p-3 text-slate-500">{person.department}</td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => handleDeleteAccount(person)}
                                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[10px] font-bold cursor-pointer transition-all active:scale-95 shadow-xs"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* MODULE VIEW 5: ACCOUNT MANAGEMENT */}
          {activeModule === 'accounts' && (
            <div className="flex flex-col gap-6">
              
              <div>
                <h2 className="text-3xl font-extrabold text-[#0032A0] tracking-tight">Account Management</h2>
                <p className="text-gray-500 text-xs mt-1 uppercase tracking-wider">Create and audit login credentials for provincial office coordinates</p>
              </div>

              <div className="max-w-3xl mx-auto w-full">
                
                {/* Create account form */}
                <div className="bg-white rounded-[24px] p-8 border border-gray-200/60 shadow-xs flex flex-col gap-6">
                  <h3 className="font-extrabold text-gray-800 text-lg border-b border-slate-100 pb-2">Create account</h3>
                  
                  <form onSubmit={handleAddAccount} className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                    
                    {/* First Name */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-gray-600 uppercase">First name</label>
                      <input 
                        type="text"
                        value={newAccount.firstName}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, firstName: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Department Dropdown */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="account-department" className="text-[10px] font-bold text-gray-600 uppercase">Department</label>
                      <select 
                        id="account-department"
                        value={newAccount.department}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, department: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      >
                        <option value="">Select Department</option>
                        <option value="Batangas HQ">Batangas HQ</option>
                        <option value="Cavite Branch">Cavite Branch</option>
                        <option value="Laguna Sub-Office">Laguna Sub-Office</option>
                        <option value="Rizal Extension">Rizal Extension</option>
                        <option value="Quezon Pivot">Quezon Pivot</option>
                        <option value="IT & Communications Support">IT & Communications Support</option>
                      </select>
                    </div>

                    {/* Last Name */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-gray-600 uppercase">Last name</label>
                      <input 
                        type="text"
                        value={newAccount.lastName}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, lastName: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Position */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-gray-600 uppercase">Position</label>
                      <input 
                        type="text"
                        value={newAccount.position}
                        placeholder="e.g. Provincial Coordinator"
                        onChange={(e) => setNewAccount(prev => ({ ...prev, position: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Date of Birth */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-gray-600 uppercase">Date of birth (MM/DD/YY)</label>
                      <input 
                        type="date"
                        value={newAccount.dob}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, dob: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Password */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-gray-600 uppercase">Password</label>
                      <input 
                        type="password"
                        value={newAccount.password}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, password: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Contact Number */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="account-contact-number" className="text-[10px] font-bold text-gray-600 uppercase">Contact Number</label>
                      <input 
                        type="tel"
                        id="account-contact-number"
                        value={newAccount.contactNumber}
                        placeholder="e.g. 0917-123-4567"
                        onChange={(e) => setNewAccount(prev => ({ ...prev, contactNumber: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Confirm Password */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-gray-600 uppercase">Confirm password</label>
                      <input 
                        type="password"
                        value={newAccount.confirmPassword}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Gmail Address */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="account-gmail-address" className="text-[10px] font-bold text-gray-600 uppercase">Gmail Address</label>
                      <input 
                        type="email"
                        id="account-gmail-address"
                        value={newAccount.gmail}
                        placeholder="e.g. tagaytay@dict.gov.ph"
                        onChange={(e) => setNewAccount(prev => ({ ...prev, gmail: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      />
                    </div>

                    {/* Privilege Role Selection Dropdown */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="account-role" className="text-[10px] font-bold text-gray-600 uppercase">Privilege Role</label>
                      <select
                        id="account-role"
                        value={newAccount.role}
                        onChange={(e) => setNewAccount(prev => ({ ...prev, role: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-[#0032A0]"
                      >
                        <option value="Admin">Admin</option>
                        <option value="User">User</option>
                      </select>
                    </div>

                    {/* Button Row */}
                    <div className="md:col-span-2 flex justify-end gap-3 mt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setNewAccount({
                            firstName: '',
                            lastName: '',
                            dob: '',
                            gmail: '',
                            contactNumber: '',
                            department: '',
                            position: '',
                            password: '',
                            confirmPassword: '',
                            role: 'User'
                          });
                          setActiveModule('dashboard');
                        }}
                        className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold cursor-pointer transition-all active:scale-95 text-center"
                      >
                        Exit
                      </button>
                      <button
                        type="submit"
                        className="px-8 py-2.5 bg-[#0032A0] hover:bg-[#002266] text-white rounded-xl font-bold cursor-pointer transition-all active:scale-95"
                      >
                        Create account
                      </button>
                    </div>

                  </form>
                </div>

              </div>

            </div>
          )}

          {/* MODULE VIEW 6: SECURITY LOGS */}
          {activeModule === 'security' && (() => {
            const MONTH_NAMES = [
              'January', 'February', 'March', 'April', 'May', 'June',
              'July', 'August', 'September', 'October', 'November', 'December'
            ];

            const filteredSecurityLogs = securityLogs.filter(log => {
              if (securityStatusFilter !== 'all' && log.status !== securityStatusFilter) {
                return false;
              }
              if (securityMonthFilter !== 'all') {
                if (!log.created_at) return false;
                const logDate = new Date(log.created_at);
                if (isNaN(logDate.getTime())) return false;
                if (logDate.getFullYear() !== 2026 || logDate.getMonth() !== parseInt(securityMonthFilter, 10)) {
                  return false;
                }
              }
              const query = securitySearchQuery.toLowerCase();
              if (!query) return true;
              return (
                (log.requestor && log.requestor.toLowerCase().includes(query)) ||
                (log.office_name && log.office_name.toLowerCase().includes(query)) ||
                (log.purpose && log.purpose.toLowerCase().includes(query))
              );
            });

            const exportToCSV = () => {
              const headers = ['Timestamp', 'Requestor', 'Office/Branch', 'Starlink Unit Serial', 'Duration', 'Purpose', 'Status'];
              const csvRows = [headers.join(',')];
              
              for (const log of filteredSecurityLogs) {
                const timestamp = formatDateTime(log.created_at);
                const requestor = log.requestor || '';
                const office = log.office_name || '';
                const serial = getAssetSerialNumber(log, units);
                const duration = `${log.start_date || ''} to ${log.end_date || ''}`;
                const purpose = log.purpose || '';
                const status = log.status || '';
                
                const row = [timestamp, requestor, office, serial, duration, purpose, status].map(val => {
                  const escaped = String(val).replace(/"/g, '""');
                  return `"${escaped}"`;
                });
                csvRows.push(row.join(','));
              }
              
              const csvContent = csvRows.join('\r\n');
              const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              
              const link = document.createElement('a');
              link.href = url;
              
              const monthYearStr = securityMonthFilter === 'all' 
                ? 'All_Months_2026' 
                : `${MONTH_NAMES[parseInt(securityMonthFilter, 10)]}_2026`;
              
              link.setAttribute('download', `Starlink_Security_Logs_${monthYearStr}.csv`);
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
            };

            const exportToPDF = () => {
              const iframe = document.createElement('iframe');
              iframe.style.position = 'fixed';
              iframe.style.right = '0';
              iframe.style.bottom = '0';
              iframe.style.width = '0';
              iframe.style.height = '0';
              iframe.style.border = '0';
              document.body.appendChild(iframe);

              const doc = iframe.contentDocument || iframe.contentWindow.document;
              
              const currentDate = new Date().toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric'
              });

              const monthYearStr = securityMonthFilter === 'all'
                ? 'All Months'
                : `${MONTH_NAMES[parseInt(securityMonthFilter, 10)]} 2026`;

              const statusStr = securityStatusFilter === 'all'
                ? 'All Statuses'
                : securityStatusFilter;

              let tableRowsHtml = '';
              for (const log of filteredSecurityLogs) {
                const timestamp = formatDateTime(log.created_at);
                const requestor = log.requestor || 'N/A';
                const office = log.office_name || 'N/A';
                const serial = getAssetSerialNumber(log, units);
                const duration = `${log.start_date || ''} to ${log.end_date || ''}`;
                const purpose = log.purpose || 'N/A';
                const status = log.status || 'N/A';

                tableRowsHtml += `
                  <tr>
                    <td>${timestamp}</td>
                    <td style="font-weight: bold;">${requestor}</td>
                    <td><span class="badge">${office}</span></td>
                    <td class="mono">${serial}</td>
                    <td>${duration}</td>
                    <td>${purpose}</td>
                    <td style="text-align: center;"><span class="status-badge ${status.toLowerCase()}">${status}</span></td>
                  </tr>
                `;
              }

              const html = `
                <!DOCTYPE html>
                <html>
                <head>
                  <title>DICT Starlink Security Audit Report</title>
                  <style>
                    @page {
                      size: A4 portrait;
                      margin: 15mm;
                    }
                    body {
                      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                      color: #1e293b;
                      margin: 0;
                      padding: 0;
                      font-size: 11px;
                      line-height: 1.4;
                    }
                    .header {
                      border-bottom: 2px solid #0032A0;
                      padding-bottom: 12px;
                      margin-bottom: 20px;
                    }
                    .title {
                      font-size: 18px;
                      font-weight: bold;
                      color: #0032A0;
                      margin: 0;
                    }
                    .subtitle {
                      font-size: 11px;
                      color: #64748b;
                      margin-top: 4px;
                      text-transform: uppercase;
                      letter-spacing: 0.5px;
                    }
                    .meta-grid {
                      display: grid;
                      grid-template-columns: 1fr 1fr;
                      margin-bottom: 20px;
                      font-size: 10px;
                      color: #475569;
                      background: #f8fafc;
                      padding: 10px 15px;
                      border-radius: 6px;
                      border: 1px solid #e2e8f0;
                    }
                    .meta-item span {
                      font-weight: bold;
                      color: #1e293b;
                    }
                    table {
                      width: 100%;
                      border-collapse: collapse;
                      margin-top: 10px;
                    }
                    th, td {
                      border: 1px solid #cbd5e1;
                      padding: 8px 10px;
                      text-align: left;
                      vertical-align: top;
                      word-break: break-word;
                    }
                    th {
                      background-color: #f1f5f9;
                      color: #334155;
                      font-weight: bold;
                      text-transform: uppercase;
                      font-size: 9px;
                      letter-spacing: 0.5px;
                    }
                    tr {
                      page-break-inside: avoid;
                      break-inside: avoid;
                    }
                    tr:nth-child(even) {
                      background-color: #f8fafc;
                    }
                    .mono {
                      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                      font-size: 10px;
                    }
                    .badge {
                      background-color: #eff6ff;
                      color: #1e40af;
                      padding: 2px 6px;
                      border-radius: 4px;
                      font-weight: bold;
                      font-size: 9px;
                      border: 1px solid #dbeafe;
                      display: inline-block;
                    }
                    .status-badge {
                      display: inline-block;
                      padding: 2px 6px;
                      border-radius: 4px;
                      font-size: 9px;
                      font-weight: bold;
                      border: 1px solid transparent;
                    }
                    .status-badge.pending {
                      background-color: #fffbeb;
                      color: #b45309;
                      border-color: #fef3c7;
                    }
                    .status-badge.approved {
                      background-color: #ecfdf5;
                      color: #047857;
                      border-color: #d1fae5;
                    }
                    .status-badge.ongoing {
                      background-color: #eff6ff;
                      color: #1d4ed8;
                      border-color: #dbeafe;
                    }
                    .status-badge.rejected {
                      background-color: #fef2f2;
                      color: #b91c1c;
                      border-color: #fee2e2;
                    }
                    .status-badge.completed {
                      background-color: #f1f5f9;
                      color: #475569;
                      border-color: #e2e8f0;
                    }
                    .footer {
                      position: fixed;
                      bottom: 0;
                      left: 0;
                      right: 0;
                      text-align: center;
                      font-size: 8px;
                      color: #94a3b8;
                      border-top: 1px solid #e2e8f0;
                      padding-top: 5px;
                    }
                  </style>
                </head>
                <body>
                  <div class="header">
                    <h1 class="title">DICT Starlink Asset Tracking System - Security Audit Report</h1>
                    <div class="subtitle">Security Operations & Compliance Trail</div>
                  </div>
                  
                  <div class="meta-grid">
                    <div class="meta-item">Report Generated: <span>${currentDate}</span></div>
                    <div class="meta-item" style="text-align: right;">
                      Filters: <span>Month: ${monthYearStr}</span> | <span>Status: ${statusStr}</span>
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th style="width: 15%;">Timestamp</th>
                        <th style="width: 15%;">Personnel/Requestor</th>
                        <th style="width: 15%;">Office/Branch</th>
                        <th style="width: 15%;">Asset ID</th>
                        <th style="width: 15%;">Duration</th>
                        <th style="width: 20%;">Purpose</th>
                        <th style="width: 10%; text-align: center;">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${tableRowsHtml}
                    </tbody>
                  </table>

                  <div class="footer">
                    DICT Starlink Asset Tracking System &bull; Confidential Security Audit Log
                  </div>
                </body>
                </html>
              `;

              doc.open();
              doc.write(html);
              doc.close();

              iframe.contentWindow.focus();
              setTimeout(() => {
                iframe.contentWindow.print();
                setTimeout(() => {
                  document.body.removeChild(iframe);
                }, 1000);
              }, 300);
            };

            return (
              <div className="flex flex-col gap-6 animate-[fadeIn_0.2s_ease-out]">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h2 className="text-3xl font-extrabold text-[#0032A0] tracking-tight">Security Audit Trail & Logs Hub</h2>
                    <p className="text-gray-500 text-xs mt-1 uppercase tracking-wider">Inspect historical device allocations, audit security vectors, and backtrack past regional requests</p>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    {/* Search Input */}
                    <div className="relative w-full md:w-64">
                      <input
                        type="text"
                        id="security-search"
                        value={securitySearchQuery}
                        onChange={(e) => setSecuritySearchQuery(e.target.value)}
                        placeholder="Search requestor or location..."
                        className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0032A0]"
                      />
                      <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
                    </div>

                    {/* Month Dropdown Filter */}
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="security-month-filter" className="text-xs text-slate-500 font-semibold whitespace-nowrap">Filter by Month</label>
                      <select
                        id="security-month-filter"
                        value={securityMonthFilter}
                        onChange={(e) => setSecurityMonthFilter(e.target.value)}
                        className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0032A0] cursor-pointer"
                      >
                        <option value="all">All Months</option>
                        <option value="0">January 2026</option>
                        <option value="1">February 2026</option>
                        <option value="2">March 2026</option>
                        <option value="3">April 2026</option>
                        <option value="4">May 2026</option>
                        <option value="5">June 2026</option>
                        <option value="6">July 2026</option>
                        <option value="7">August 2026</option>
                        <option value="8">September 2026</option>
                        <option value="9">October 2026</option>
                        <option value="10">November 2026</option>
                        <option value="11">December 2026</option>
                      </select>
                    </div>

                    {/* Status Dropdown Filter */}
                    <select
                      id="security-status-filter"
                      value={securityStatusFilter}
                      onChange={(e) => setSecurityStatusFilter(e.target.value)}
                      className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0032A0] cursor-pointer"
                    >
                      <option value="all">All Statuses</option>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Ongoing">Ongoing (Deployed)</option>
                      <option value="Completed">Returned / Completed</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                    
                    <button
                      onClick={handleRefresh}
                      className="py-2 px-3 bg-[#0032A0] hover:bg-[#002266] text-white rounded-xl text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                {/* Export Buttons */}
                <div className="flex justify-end gap-3 mb-1">
                  <button
                    onClick={exportToCSV}
                    className="flex items-center gap-1.5 py-2 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export to Excel</span>
                  </button>
                  <button
                    onClick={exportToPDF}
                    className="flex items-center gap-1.5 py-2 px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </button>
                </div>

                {/* Table */}
                <div className="bg-white rounded-[24px] border border-gray-200/60 overflow-hidden shadow-xs">
                  {loading ? (
                    <div className="flex justify-center items-center py-20">
                      <div className="w-6 h-6 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : filteredSecurityLogs.length === 0 ? (
                    <div className="text-gray-400 text-center py-16 italic text-xs">
                      No audit records found matching the criteria.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-gray-200/60 text-slate-500 font-bold uppercase tracking-wider">
                            <th className="p-4">Timestamp</th>
                            <th className="p-4">Personnel/Requestor</th>
                            <th className="p-4">Office/Branch</th>
                            <th className="p-4">Asset ID</th>
                            <th className="p-4">Duration</th>
                            <th className="p-4">Purpose</th>
                            <th className="p-4 text-center">Final Status Badge</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {filteredSecurityLogs.map(log => (
                            <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-4 font-mono text-slate-500 whitespace-nowrap">
                                {formatDateTime(log.created_at)}
                              </td>
                              <td className="p-4 font-bold text-gray-800">{log.requestor}</td>
                              <td className="p-4">
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0032A0] font-bold">
                                  {log.office_name}
                                </span>
                              </td>
                              <td className="p-4 font-mono font-semibold text-slate-700">
                                {getAssetSerialNumber(log, units)}
                              </td>
                              <td className="p-4 font-medium text-slate-600 whitespace-nowrap">
                                {log.start_date} to {log.end_date}
                              </td>
                              <td className="p-4 text-slate-600">
                                <div className="max-w-xs truncate" title={log.purpose}>
                                  {cleanPurpose(log.purpose)}
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                  log.status === 'Pending' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                  log.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                  log.status === 'Ongoing' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                  log.status === 'Rejected' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                  'bg-slate-100 text-slate-700 border-slate-200'
                                }`}>
                                  {log.status === 'Ongoing' ? 'Ongoing (Deployed)' : 
                                   log.status === 'Completed' ? 'Returned / Completed' : log.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

              </div>
            );
          })()}

        </div>
      </main>

    </div>
  );
}

function LiveDeviceMap({ units, reservations }) {
  const [selectedBranch, setSelectedBranch] = useState(null);

  const branches = [
    { id: 'batangas', name: 'Batangas', cx: 180, cy: 300, labelX: 180, labelY: 335 },
    { id: 'cavite', name: 'Cavite', cx: 120, cy: 210, labelX: 120, labelY: 185 },
    { id: 'laguna', name: 'Laguna', cx: 250, cy: 220, labelX: 250, labelY: 195 },
    { id: 'rizal', name: 'Rizal', cx: 240, cy: 110, labelX: 240, labelY: 85 },
    { id: 'quezon', name: 'Quezon', cx: 380, cy: 230, labelX: 380, labelY: 265 }
  ];

  const getBranchData = (branchId) => {
    const branchName = branchId.charAt(0).toUpperCase() + branchId.slice(1);
    const suffix = branchId.substring(0, 3).toUpperCase();
    const branchUnits = units.filter(u => u.serial_number.toUpperCase().includes(suffix));
    const activeRes = reservations.find(
      r => r.office_name.toLowerCase() === branchName.toLowerCase() && r.status === 'Ongoing'
    );

    let status = 'Available';
    if (activeRes) {
      status = 'Deployed';
    } else if (branchUnits.some(u => u.current_status === 'Maintenance')) {
      status = 'Maintenance';
    }

    return {
      name: branchName,
      status,
      units: branchUnits,
      activeRes
    };
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Deployed':
        return { bg: 'bg-blue-500', border: 'border-blue-300', text: 'text-blue-500', fill: '#3B82F6', pulse: 'rgba(59, 130, 246, 0.4)' };
      case 'Maintenance':
        return { bg: 'bg-rose-500', border: 'border-rose-300', text: 'text-rose-500', fill: '#EF4444', pulse: 'rgba(239, 68, 68, 0.4)' };
      default:
        return { bg: 'bg-emerald-500', border: 'border-emerald-300', text: 'text-emerald-500', fill: '#10B981', pulse: 'rgba(16, 185, 129, 0.4)' };
    }
  };

  return (
    <div className="bg-slate-900 text-white p-6 rounded-[24px] border border-slate-800 shadow-xs flex flex-col h-[480px] relative overflow-hidden">
      <div>
        <h3 className="font-bold text-slate-100 text-sm">Region IV-A Infrastructure Live Map</h3>
        <p className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-wider font-semibold">Interactive telemetry map of DICT satellite network hubs</p>
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-6 mt-4 min-h-0">
        <div className="flex-1 bg-slate-950/80 border border-slate-800/60 rounded-2xl relative flex items-center justify-center min-h-[260px]">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:1.5rem_1.5rem] opacity-20"></div>
          
          <svg viewBox="0 0 500 400" className="w-full h-full relative z-10 max-h-[350px]">
            <g stroke="#334155" strokeWidth="1.5" strokeDasharray="3 3">
              <line x1="240" y1="110" x2="250" y2="220" />
              <line x1="120" y1="210" x2="180" y2="300" />
              <line x1="120" y1="210" x2="250" y2="220" />
              <line x1="250" y1="220" x2="180" y2="300" />
              <line x1="250" y1="220" x2="380" y2="230" />
              <line x1="240" y1="110" x2="380" y2="230" />
            </g>

            {branches.map(branch => {
              const data = getBranchData(branch.id);
              const color = getStatusColor(data.status);
              const isSelected = selectedBranch === branch.id;

              return (
                <g 
                  key={branch.id} 
                  className="cursor-pointer group"
                  onClick={() => setSelectedBranch(isSelected ? null : branch.id)}
                >
                  <circle cx={branch.cx} cy={branch.cy} r="18" fill="none" stroke={color.fill} strokeWidth="1" opacity="0.3" className="animate-[ping_2s_infinite]" />
                  <circle cx={branch.cx} cy={branch.cy} r="10" fill={color.fill} opacity="0.15" />
                  <circle 
                    cx={branch.cx} 
                    cy={branch.cy} 
                    r="6" 
                    fill={color.fill} 
                    stroke="#0f172a" 
                    strokeWidth="1.5"
                    className="group-hover:scale-125 transition-transform duration-200"
                  />
                  <text 
                    x={branch.labelX} 
                    y={branch.labelY} 
                    fill={isSelected ? '#ffffff' : '#94a3b8'} 
                    fontSize="10" 
                    fontWeight={isSelected ? 'bold' : 'normal'}
                    textAnchor="middle"
                    className="font-sans tracking-wide filter drop-shadow-md select-none group-hover:fill-white transition-colors"
                  >
                    {data.name}
                  </text>
                  <text
                    x={branch.labelX}
                    y={branch.labelY + 11}
                    fill={color.fill}
                    fontSize="7"
                    fontWeight="black"
                    textAnchor="middle"
                    className="uppercase tracking-widest select-none opacity-80"
                  >
                    {data.status}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="w-full md:w-[220px] bg-slate-950/50 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between text-xs min-h-[160px]">
          {selectedBranch ? (() => {
            const data = getBranchData(selectedBranch);
            const color = getStatusColor(data.status);

            return (
              <div className="flex flex-col gap-3 h-full justify-between">
                <div>
                  <div className="flex justify-between items-center border-b border-slate-800 pb-1.5 mb-2">
                    <span className="font-bold text-white text-sm">{data.name} Hub</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase ${color.bg} text-white`}>
                      {data.status}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5 max-h-[130px] overflow-y-auto pr-1">
                    <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Registered Terminals</span>
                    {data.units.length === 0 ? (
                      <span className="text-slate-500 italic text-[10px]">No units registered.</span>
                    ) : (
                      data.units.map(unit => (
                        <div key={unit.id} className="p-1.5 bg-slate-900 border border-slate-800/60 rounded-lg flex justify-between items-center text-[10px]">
                          <span className="font-mono text-slate-300 font-semibold">{unit.serial_number}</span>
                          <span className={`px-1 py-0.2 rounded-[4px] text-[7px] font-bold ${
                            unit.current_status === 'Available' ? 'bg-emerald-500/10 text-emerald-400' :
                            unit.current_status === 'Deployed' ? 'bg-blue-500/10 text-blue-400' : 'bg-rose-500/10 text-rose-400'
                          }`}>
                            {unit.current_status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {data.activeRes && (
                    <div className="mt-3 bg-[#0032A0]/10 border border-[#0032A0]/20 rounded-xl p-2.5">
                      <span className="text-[9px] uppercase font-bold text-blue-400 tracking-wider block mb-1">Live Deployment</span>
                      <p className="font-bold text-white truncate text-[10px]">{data.activeRes.requestor}</p>
                      <p className="text-[9px] text-slate-400 truncate mt-0.5">{data.activeRes.purpose}</p>
                      <p className="text-[9px] text-slate-500 mt-1 font-semibold">{data.activeRes.start_date} to {data.activeRes.end_date}</p>
                    </div>
                  )}
                </div>

                <button 
                  onClick={() => setSelectedBranch(null)}
                  className="w-full text-center py-1.5 bg-slate-900 border border-slate-800 hover:bg-slate-800 rounded-lg text-[10px] font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>
            );
          })() : (
            <div className="flex flex-col items-center justify-center text-center h-full text-slate-500 gap-2">
              <MapPin className="w-8 h-8 opacity-30 text-slate-400" />
              <p className="font-semibold text-[10px]">Select a branch node on the telemetry map to inspect live units and connection health.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
