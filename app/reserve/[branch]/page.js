'use client';

import React, { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar as CalendarIcon, Clock, CheckCircle2, ChevronLeft, MapPin, AlertCircle, HelpCircle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { getCurrentPortal, redirectToPortal } from '@/lib/routing';


export default function ReservePage({ params }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    try {
      const currentPortal = getCurrentPortal();
      const tokenKey = currentPortal === 'admin' ? 'dict-starlink-admin-token' : 'dict-starlink-user-token';
      const stored = localStorage.getItem(tokenKey);
      if (!stored) {
        window.location.href = '/login';
        return;
      }

      const user = JSON.parse(stored);

      if (user.role === 'Admin') {
        if (currentPortal === 'admin') {
          router.push('/dashboard');
        } else {
          redirectToPortal('Admin');
        }
      } else {
        if (currentPortal === 'admin') {
          redirectToPortal('User');
        } else {
          setAuthorized(true);
        }
      }
    } catch (err) {
      console.error('Auth check error in reserve portal:', err);
    }
  }, [router]);
  
  // Clean office name from URL parameter
  const rawBranch = resolvedParams.branch || '';
  const officeName = rawBranch.charAt(0).toUpperCase() + rawBranch.slice(1);
  
  const [formData, setFormData] = useState({
    eventName: '',
    requestor: '',
    location: '',
    purpose: '',
    units: 1,
    startDate: '',
    endDate: '',
    timeDeployment: '08:00',
    timeReturn: '17:00'
  });

  const [existingReservations, setExistingReservations] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [availableUnits, setAvailableUnits] = useState([]);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [availableCount, setAvailableCount] = useState(0);

  useEffect(() => {
    async function loadAvailableUnits() {
      if (!formData.startDate || !formData.endDate) {
        try {
          const response = await fetch('/api/admin/units');
          const data = await response.json();
          setAvailableUnits(data);
          setAvailableCount(data.length);
        } catch (error) {
          console.error('Error fetching total units:', error);
        }
        return;
      }
      try {
        const countResponse = await fetch(`/api/units/available-count?start_date=${formData.startDate}&end_date=${formData.endDate}`);
        const countData = await countResponse.json();
        const cnt = countData.availableCount || 0;
        setAvailableCount(cnt);

        const response = await fetch(`/api/admin/units?status=Available&startDate=${formData.startDate}&endDate=${formData.endDate}`);
        const data = await response.json();
        setAvailableUnits(data);
        if (data.length > 0) {
          setSelectedUnitId(data[0].id);
        }

        if (quantity > cnt) {
          setErrorMsg('Overlapping reservation detected. Another unit is already reserved for this office during the selected dates.');
        } else {
          setErrorMsg('');
        }
      } catch (error) {
        console.error('Error fetching available units:', error);
      }
    }
    loadAvailableUnits();
  }, [formData.startDate, formData.endDate, quantity]);

  useEffect(() => {
    async function loadReservations() {
      const response = await fetch('/api/admin/reservations');
      const res = await response.json();
      // Only keep approved or ongoing reservations for this office to check for overlaps
      const filtered = res.filter(r => 
        r.office_name.toLowerCase() === rawBranch.toLowerCase() && 
        (r.status === 'Approved' || r.status === 'Ongoing')
      );
      setExistingReservations(filtered);
    }
    loadReservations();
  }, [rawBranch]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      
      // Perform instant validation on date change
      if (name === 'startDate' || name === 'endDate') {
        validateDates(updated.startDate, updated.endDate);
      }
      return updated;
    });
  };

  const validateDates = (start, end) => {
    if (!start || !end) {
      setErrorMsg('');
      return true;
    }

    const sDate = new Date(start);
    const eDate = new Date(end);

    if (eDate < sDate) {
      setErrorMsg('End Date cannot be before Start Date.');
      return false;
    }

    setErrorMsg('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (availableUnits.length === 0) {
      setErrorMsg('No available Starlink units to reserve.');
      return;
    }

    if (quantity > availableUnits.length) {
      setErrorMsg(`Cannot reserve more than the available ${availableUnits.length} units.`);
      return;
    }

    // Validate date constraints again before submitting
    const isValid = validateDates(formData.startDate, formData.endDate);
    if (!isValid) return;

    if (!formData.eventName || !formData.requestor || !formData.location || !formData.purpose) {
      setErrorMsg('Please fill up all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const finalPurpose = `${formData.eventName} - ${formData.purpose}`;

      // Add reservation to db
      await fetch('/api/reservations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            office_name: officeName,
            requestor: formData.requestor,
            purpose: finalPurpose,
            location: formData.location,
            start_date: formData.startDate,
            end_date: formData.endDate,
            status: 'Pending',
            quantity: quantity
          })
        });

      // Dispatch event to refresh calendar in background
      window.dispatchEvent(new Event('reservation-updated'));

      // Fire confetti for premium transaction success UX
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 }
      });

      setShowSuccessModal(true);
      console.log(`SUCCESS: Saved Pending Reservation for ${officeName}`);
    } catch (error) {
      console.error('Error reserving unit:', error);
      setErrorMsg('An error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authorized) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 min-h-[calc(100vh-70px)]">
        <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-[1100px] mx-auto p-6 md:p-12 flex flex-col gap-6 relative">
      {/* Back button */}
      <Link href="/" className="flex items-center gap-1.5 text-gray-500 hover:text-[#0032A0] transition-colors text-sm font-semibold self-start">
        <ChevronLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="text-center mb-6">
        <h2 className="text-4xl font-extrabold tracking-widest text-[#0032A0] uppercase flex items-center justify-center gap-3">
          <span>RESERVE</span>
          <span className="text-[#B59410] font-light">LEO</span>
        </h2>
        <p className="text-gray-500 text-xs mt-2 uppercase tracking-wider">
          Office Branch: <span className="font-bold text-[#0032A0]">{officeName}</span>
        </p>
      </div>

      {/* Main Form container */}
      <form onSubmit={handleSubmit} className="bg-white rounded-[32px] p-8 md:p-10 border border-gray-100 shadow-xl grid grid-cols-1 md:grid-cols-2 gap-8 relative">
        {/* Left Column */}
        <div className="flex flex-col gap-5">
          <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-2">Deployment details</h3>
          
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Office Name</label>
            <input 
              type="text" 
              value={officeName} 
              readOnly 
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-500 font-semibold text-sm focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Event Name</label>
            <input 
              type="text"
              name="eventName"
              value={formData.eventName}
              onChange={handleChange}
              placeholder="e.g. Disaster Response Drill 2026"
              required
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Requester Name</label>
            <input 
              type="text"
              name="requestor"
              value={formData.requestor}
              onChange={handleChange}
              placeholder="e.g. Engr. Juan Dela Cruz"
              required
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Deployment Location</label>
            <input 
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g. Batangas City Port Terminal"
              required
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Purpose / Remarks</label>
            <textarea 
              name="purpose"
              value={formData.purpose}
              onChange={handleChange}
              rows={4}
              placeholder="Describe the operational need and setup requirements..."
              required
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none resize-none"
            ></textarea>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Available Starlink Units</label>
            <div className="py-2.5 px-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-sm font-semibold mb-3">
              Available Units: <span id="available-units-count" className="text-[#0032A0] font-bold">{availableCount}</span>
            </div>
            
            {!formData.startDate || !formData.endDate ? (
              <div className="text-amber-600 font-semibold text-xs py-2">
                Please select Start and End dates to check availability.
              </div>
            ) : availableCount === 0 ? (
              <div className="text-rose-600 font-semibold text-xs py-2">
                No units currently available. All units are Deployed or in Maintenance for these dates.
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Quantity to Reserve</label>
                <input
                  type="number"
                  id="quantity-input"
                  name="quantity"
                  min={1}
                  max={availableCount}
                  value={quantity}
                  onChange={(e) => {
                    const val = Math.min(availableCount, Math.max(1, parseInt(e.target.value) || 1));
                    setQuantity(val);
                  }}
                  required
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-5 justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-2 mb-4">Date & Time constraints</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Start Date</label>
                <div className="relative">
                  <input 
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleChange}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                  />
                  <CalendarIcon className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">End Date</label>
                <div className="relative">
                  <input 
                    type="date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleChange}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                  />
                  <CalendarIcon className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Time of Deployment</label>
                <div className="relative">
                  <input 
                    type="time"
                    name="timeDeployment"
                    value={formData.timeDeployment}
                    onChange={handleChange}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                  />
                  <Clock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Time of Return</label>
                <div className="relative">
                  <input 
                    type="time"
                    name="timeReturn"
                    value={formData.timeReturn}
                    onChange={handleChange}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0] transition-all outline-none"
                  />
                  <Clock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                </div>
              </div>
            </div>
          </div>

          {/* Office Existing Reservations Reference Grid */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex-1 mt-6 flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Office Reservation Schedule</span>
            <div className="flex-1 overflow-y-auto max-h-[140px] text-xs flex flex-col gap-2">
              {existingReservations.length === 0 ? (
                <div className="text-gray-400 italic text-center py-4 flex-1 flex items-center justify-center">
                  No active reservations for this branch. All dates available.
                </div>
              ) : (
                existingReservations.map(res => (
                  <div key={res.id} className="p-2.5 bg-white rounded-lg border border-slate-100 flex justify-between items-center shadow-xs">
                    <div>
                      <p className="font-semibold text-slate-700">{res.requestor}</p>
                      <p className="text-[10px] text-slate-400">{res.start_date} to {res.end_date}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#E6F0FF] text-[#0032A0]">
                      {res.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Validation Alert Box */}
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 flex items-start gap-2 text-xs font-semibold mt-4">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!!errorMsg || submitting}
            className={`w-full py-4 rounded-xl font-bold text-white shadow-md hover:shadow-lg transition-all tracking-wider text-sm ${
              errorMsg 
                ? 'bg-gray-300 cursor-not-allowed shadow-none' 
                : submitting 
                ? 'bg-[#002266] cursor-wait' 
                : 'bg-gradient-to-r from-[#0032A0] to-[#002266] hover:from-[#002266] hover:to-[#0032A0]'
            }`}
          >
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
        </div>
      </form>

      {/* Success Modal Backdrop & Card */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-[999]">
          <div className="bg-white rounded-[32px] p-8 md:p-10 max-w-md w-full shadow-2xl border border-gray-100 flex flex-col items-center text-center animate-[scaleIn_0.3s_ease-out]">
            <h3 className="text-xl font-bold text-gray-800 mb-6">Your submission is successful!</h3>
            
            <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mb-6">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 animate-[bounce_1s_infinite]" />
            </div>

            <p className="text-gray-500 text-sm mb-8 leading-relaxed">
              Please wait for the admin&apos;s approval. You can check the dashboard calendar for schedule updates.
            </p>

            <button
              onClick={() => router.push('/')}
              className="w-full bg-[#0032A0] hover:bg-[#002266] text-white py-4 rounded-2xl font-bold text-sm tracking-wide shadow-md hover:shadow-lg transition-all"
            >
              Go Home
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
