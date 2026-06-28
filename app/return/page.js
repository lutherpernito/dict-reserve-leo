'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ClipboardCheck, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { getCurrentPortal, redirectToPortal } from '@/lib/routing';
// Fetch functions will be used instead of dbService

export default function ReturnPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);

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
      setCurrentUser(user);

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
      console.error('Auth check error in return portal:', err);
    }
  }, [router]);
  
  // State for workflow
  const [ongoingReservations, setOngoingReservations] = useState([]);
  const [selectedResId, setSelectedResId] = useState('');
  const [selectedRes, setSelectedRes] = useState(null);
  const [step, setStep] = useState(1); // 1 = Return Information & Checklist, 2 = Condition & Confirmation
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Step 1 Form Data
  const [returnInfo, setReturnInfo] = useState({
    returnerName: '',
    designation: '',
    office: '',
    returnDate: new Date().toISOString().split('T')[0],
    returnTime: new Date().toTimeString().split(' ')[0].substring(0, 5),
    accessories: {
      dish: true,
      router: true,
      power: true,
      ethernet: true,
      stand: true,
      carryingCase: true,
      others: false,
    },
    othersSpecify: '',
    missingSpecify: ''
  });

  // Step 2 Form Data
  const [conditionInfo, setConditionInfo] = useState({
    condition: 'Good Condition', // Good Condition, Minor Damage, Defective, Missing Accessories, No Internet Connection
    hadIssues: 'No', // Yes, No
    issueDescription: '',
    confirmed: false
  });

  useEffect(() => {
    async function loadOngoing() {
      try {
        const stored = localStorage.getItem('dict-starlink-user-token');
        if (!stored) return;
        const user = JSON.parse(stored);
        const fullName = `${user.first_name} ${user.last_name}`;

        const res = await fetch(`/api/user/active-deployments?requestor=${encodeURIComponent(fullName)}`);
        const data = await res.json();
        setOngoingReservations(data);
        if (data.length > 0) {
          setSelectedResId(data[0].reservation_id || data[0].id);
          setSelectedRes(data[0]);
          setReturnInfo(prev => ({
            ...prev,
            office: data[0].office_name,
            returnerName: data[0].requestor || fullName
          }));
        }
      } catch (error) {
        console.error('Error fetching ongoing reservations:', error);
      } finally {
        setLoading(false);
      }
    }
    loadOngoing();
  }, []);


  const handleResChange = (e) => {
    const resId = e.target.value;
    setSelectedResId(resId);
    const found = ongoingReservations.find(r => String(r.reservation_id || r.id) === String(resId));
    setSelectedRes(found);
    if (found) {
      setReturnInfo(prev => ({
        ...prev,
        office: found.office_name,
        returnerName: found.requestor || (currentUser ? `${currentUser.first_name} ${currentUser.last_name}` : '')
      }));
    }
  };

  const handleCheckboxChange = (name) => {
    setReturnInfo(prev => ({
      ...prev,
      accessories: {
        ...prev.accessories,
        [name]: !prev.accessories[name]
      }
    }));
  };

  const handleNextStep = () => {
    if (!returnInfo.returnerName || !returnInfo.designation || !returnInfo.office) {
      setErrorMsg('Please fill up all returner details.');
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handlePrevStep = () => {
    setStep(1);
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  if (!conditionInfo.confirmed) {
    setErrorMsg('You must confirm that the information provided is accurate.');
    return;
  }
  setLoading(true);
  try {
    // Log the return
    await fetch('/api/admin/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        res_id: selectedResId,
        type: 'Time-In',
        hardware_check_list: returnInfo.accessories,
        device_condition: conditionInfo.condition
      })
    });
    // Update reservation status to 'Completed'
    await fetch(`/api/admin/reservations/${selectedResId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Completed' })
    });
    // Update unit status
    const unitsRes = await fetch('/api/admin/units');
    const units = await unitsRes.json();
    const deployedUnit = units.find(u => u.current_status === 'Deployed') || units[0];
    let nextUnitStatus = 'Available';
    if (['Defective', 'No Internet Connection', 'Minor Damage', 'Missing Accessories'].includes(conditionInfo.condition)) {
      nextUnitStatus = 'Maintenance';
    }
    if (deployedUnit) {
      await fetch(`/api/admin/units/${deployedUnit.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextUnitStatus })
      });
    }
    confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
    alert('Starlink Unit returned successfully! The status has been updated in the registry.');
    router.push('/');
  } catch (error) {
    console.error('Error submitting return log:', error);
    setErrorMsg('An error occurred. Please try again.');
  } finally {
    setLoading(false);
  }
};

  if (!authorized) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 min-h-[calc(100vh-70px)]">
        <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (loading && ongoingReservations.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-400 text-xs mt-3">Fetching active deployments...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-[1100px] mx-auto p-6 md:p-12 flex flex-col gap-6">
      {/* Back to Dashboard */}
      <Link href="/" className="flex items-center gap-1.5 text-gray-500 hover:text-[#0032A0] transition-colors text-sm font-semibold self-start">
        <ChevronLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="text-center mb-6">
        <h2 className="text-4xl font-extrabold tracking-widest text-[#0032A0] uppercase flex items-center justify-center gap-3">
          <span>RETURN</span>
          <span className="text-[#B59410] font-light">PROCESS</span>
        </h2>
        <p className="text-gray-500 text-xs mt-2 uppercase tracking-wider">REGISTRATION OF RETURNED HARDWARE & DEPLOYMENT HEALTH CHECK</p>
      </div>

      {ongoingReservations.length === 0 ? (
        <div className="bg-white rounded-[32px] p-12 border border-gray-100 shadow-xl text-center flex flex-col items-center max-w-xl mx-auto">
          <AlertCircle className="w-16 h-16 text-amber-500 mb-4" />
          <h3 className="text-lg font-bold text-gray-800 mb-2">No Active Deployments</h3>
          <p className="text-gray-500 text-sm mb-6 leading-relaxed">
            There are currently no active/deployed Starlink units (Ongoing status) registered in the system. 
            Reservations must be marked as &quot;Ongoing&quot; by the Administrator in order to perform a return process.
          </p>
          <Link 
            href="/" 
            className="px-6 py-3 bg-[#0032A0] text-white font-semibold text-sm rounded-xl hover:bg-[#002266] transition-all shadow-md"
          >
            Go to Dashboard
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Reservation Selection Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#0032A0]" />
              <span className="text-sm font-bold text-slate-700">Select Active Deployment:</span>
            </div>
            <select
              value={selectedResId}
              onChange={handleResChange}
              id="active-deployment-select"
              className="flex-1 max-w-md px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#0032A0] cursor-pointer"
            >
              {ongoingReservations.map(res => (
                <option key={res.reservation_id || res.id} value={res.reservation_id || res.id}>
                  {res.office_name} Branch - {res.purpose} (Serial: {res.starlink_serial})
                </option>
              ))}
            </select>
          </div>

          {/* Form Content */}
          <div className="bg-white rounded-[32px] p-8 md:p-10 border border-gray-100 shadow-xl min-h-[480px] flex flex-col justify-between">
            
            {step === 1 ? (
              /* STEP 1: RETURN INFORMATION & ACCESSORIES CHECKLIST */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Left Column: Return Information */}
                <div className="flex flex-col gap-4">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-gray-100 pb-1.5 mb-2">Return Information</span>
                  
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">1. Who is returning the Starlink unit?</label>
                    <input 
                      type="text"
                      value={returnInfo.returnerName}
                      onChange={(e) => setReturnInfo(prev => ({ ...prev, returnerName: e.target.value }))}
                      required
                      placeholder="Enter full name of personnel returning"
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">2. What is your position/designation?</label>
                    <input 
                      type="text"
                      value={returnInfo.designation}
                      onChange={(e) => setReturnInfo(prev => ({ ...prev, designation: e.target.value }))}
                      required
                      placeholder="e.g. IT Support Officer"
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">3. What office are you from?</label>
                    <input 
                      type="text"
                      value={returnInfo.office}
                      onChange={(e) => setReturnInfo(prev => ({ ...prev, office: e.target.value }))}
                      required
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-500 font-semibold focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase mb-1">4. Date Returned</label>
                      <input 
                        type="date"
                        value={returnInfo.returnDate}
                        onChange={(e) => setReturnInfo(prev => ({ ...prev, returnDate: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase mb-1">5. Time Returned</label>
                      <input 
                        type="time"
                        value={returnInfo.returnTime}
                        onChange={(e) => setReturnInfo(prev => ({ ...prev, returnTime: e.target.value }))}
                        required
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0]"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Column: Equipment Checklist */}
                <div className="flex flex-col gap-4">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-gray-100 pb-1.5 mb-2">Equipment Checklist</span>
                  
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-2">6. Are all accessories returned?</label>
                    
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col gap-2.5">
                      {Object.keys(returnInfo.accessories).map((key) => {
                        if (key === 'others') return null;
                        const label = key === 'carryingCase' ? 'Carrying Case' : key.charAt(0).toUpperCase() + key.slice(1);
                        return (
                          <label key={key} className="flex items-center gap-3 text-sm text-gray-700 font-medium cursor-pointer">
                            <input 
                              type="checkbox"
                              checked={returnInfo.accessories[key]}
                              onChange={() => handleCheckboxChange(key)}
                              className="w-4.5 h-4.5 text-[#0032A0] border-gray-300 rounded-sm focus:ring-[#0032A0]"
                            />
                            <span>Starlink {label}</span>
                          </label>
                        );
                      })}
                      
                      {/* Others input */}
                      <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
                        <label className="flex items-center gap-3 text-sm text-gray-700 font-medium cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={returnInfo.accessories.others}
                            onChange={() => handleCheckboxChange('others')}
                            className="w-4.5 h-4.5 text-[#0032A0] border-gray-300 rounded-sm focus:ring-[#0032A0]"
                          />
                          <span>Others:</span>
                        </label>
                        {returnInfo.accessories.others && (
                          <input 
                            type="text"
                            value={returnInfo.othersSpecify}
                            onChange={(e) => setReturnInfo(prev => ({ ...prev, othersSpecify: e.target.value }))}
                            placeholder="Specify other items..."
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs outline-none focus:border-[#0032A0]"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2">
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">7. If any accessory is missing, please specify:</label>
                    <input 
                      type="text"
                      value={returnInfo.missingSpecify}
                      onChange={(e) => setReturnInfo(prev => ({ ...prev, missingSpecify: e.target.value }))}
                      placeholder="e.g. Ethernet cable missing connector clip"
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0032A0] focus:ring-1 focus:ring-[#0032A0]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* STEP 2: UNIT CONDITION & ISSUES REPORTING */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Left Column: Unit Condition */}
                <div className="flex flex-col gap-4">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-gray-100 pb-1.5 mb-2">Unit Condition</span>
                  
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-3">8. What is the condition of the Starlink unit?</label>
                    
                    <div className="flex flex-col gap-3">
                      {['Good Condition', 'Minor Damage', 'Defective', 'Missing Accessories', 'No Internet Connection'].map((cond) => (
                        <label key={cond} className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors">
                          <input 
                            type="radio" 
                            name="condition"
                            value={cond}
                            checked={conditionInfo.condition === cond}
                            onChange={(e) => setConditionInfo(prev => ({ ...prev, condition: e.target.value }))}
                            className="w-4.5 h-4.5 text-[#0032A0] border-gray-300 focus:ring-[#0032A0]"
                          />
                          <span className="text-sm font-semibold text-gray-700">{cond}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Issues & Confirmation */}
                <div className="flex flex-col gap-5 justify-between">
                  <div className="flex flex-col gap-4">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-gray-100 pb-1.5 mb-2">Issue Reporting</span>
                    
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase mb-2">9. Did you encounter any issues during deployment?</label>
                      <div className="flex gap-4">
                        {['Yes', 'No'].map((ans) => (
                          <label key={ans} className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-100 transition-all font-semibold text-sm">
                            <input 
                              type="radio" 
                              name="hadIssues"
                              value={ans}
                              checked={conditionInfo.hadIssues === ans}
                              onChange={(e) => setConditionInfo(prev => ({ ...prev, hadIssues: e.target.value }))}
                              className="w-4 h-4 text-[#0032A0] border-gray-300 focus:ring-[#0032A0]"
                            />
                            <span>{ans}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {conditionInfo.hadIssues === 'Yes' && (
                      <div className="animate-[slideDown_0.2s_ease-out]">
                        <label className="block text-xs font-bold text-gray-700 uppercase mb-1">10. If yes, describe the issue (Remarks):</label>
                        <textarea 
                          value={conditionInfo.issueDescription}
                          onChange={(e) => setConditionInfo(prev => ({ ...prev, issueDescription: e.target.value }))}
                          rows={3}
                          placeholder="Please provide detailed remarks about connectivity, power, or physical issues..."
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0032A0] resize-none"
                        ></textarea>
                      </div>
                    )}
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 flex flex-col gap-3 mt-4">
                    <span className="text-xs font-bold text-[#0032A0] uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Confirmation</span>
                    </span>
                    <p className="text-xs text-slate-500">11. Do you confirm that the information provided is accurate?</p>
                    <label className="flex items-start gap-3 mt-1.5 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={conditionInfo.confirmed}
                        onChange={() => setConditionInfo(prev => ({ ...prev, confirmed: !prev.confirmed }))}
                        className="w-5 h-5 text-[#0032A0] border-gray-300 rounded-sm focus:ring-[#0032A0] mt-0.5"
                      />
                      <span className="text-xs font-bold text-slate-700">I confirm that all information is true and complete.</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Error Message Box */}
            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 flex items-center gap-2 text-xs font-semibold mt-6">
                <AlertCircle className="w-4 h-4" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex justify-between items-center mt-8 pt-6 border-t border-gray-100">
              {step === 1 ? (
                <>
                  <Link 
                    href="/" 
                    className="px-6 py-3 border border-gray-200 text-gray-500 font-bold rounded-xl text-sm hover:bg-gray-50 transition-all"
                  >
                    Back
                  </Link>
                  <button
                    onClick={handleNextStep}
                    className="px-8 py-3 bg-[#0032A0] hover:bg-[#002266] text-white font-bold rounded-xl text-sm flex items-center gap-2 transition-all shadow-md active:scale-95"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={handlePrevStep}
                    className="px-6 py-3 border border-gray-200 text-gray-500 font-bold rounded-xl text-sm hover:bg-gray-50 transition-all"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleSubmit}
                    className="px-8 py-3 bg-gradient-to-r from-[#0032A0] to-[#002266] hover:from-[#002266] hover:to-[#0032A0] text-white font-bold rounded-xl text-sm shadow-md active:scale-95"
                  >
                    Submit
                  </button>
                </>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
