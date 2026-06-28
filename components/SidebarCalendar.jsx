'use client';

import React, { useEffect, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';


// Helper to add 1 day to end_date because FullCalendar is exclusive on end dates
function getExclusiveEndDate(dateStr) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export default function SidebarCalendar({ onDateSelect }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReservations() {
      try {
        const response = await fetch('/api/admin/reservations');
        const reservations = await response.json();
        
        // Format date string as YYYY-MM-DD
        const todayObj = new Date();
        const year = todayObj.getFullYear();
        const month = String(todayObj.getMonth() + 1).padStart(2, '0');
        const day = String(todayObj.getDate()).padStart(2, '0');
        const todayStr = `${year}-${month}-${day}`;

        // Filter approved, pending or ongoing reservations and format for FullCalendar
        const formattedEvents = reservations
          .filter(res => res.status === 'Approved' || res.status === 'Pending' || res.status === 'Ongoing')
          .map(res => {
            let displayStatus = res.status;
            if (res.status === 'Approved') {
              if (todayStr >= res.start_date && todayStr <= res.end_date) {
                displayStatus = 'Ongoing';
              } else if (res.start_date > todayStr) {
                displayStatus = 'Approved';
              }
            }

            let className = 'calendar-event-pending';
            if (displayStatus === 'Approved') {
              className = 'calendar-event-approved';
            } else if (displayStatus === 'Ongoing') {
              className = 'calendar-event-ongoing';
            }

            return {
              id: res.id,
              title: `${res.office_name}: ${res.requestor}`,
              start: res.start_date,
              // FullCalendar end dates are exclusive, so we add 1 day to make it inclusive on the calendar grid
              end: getExclusiveEndDate(res.end_date),
              classNames: [className],
              extendedProps: {
                office: res.office_name,
                requestor: res.requestor,
                status: displayStatus
              }
            };
          });
        
        setEvents(formattedEvents);
      } catch (error) {
        console.error('Error fetching reservations for calendar:', error);
      } finally {
        setLoading(false);
      }
    }
    
    loadReservations();
    
    // Add event listener to refresh calendar when local storage changes
    window.addEventListener('storage', loadReservations);
    window.addEventListener('reservation-updated', loadReservations);
    
    return () => {
      window.removeEventListener('storage', loadReservations);
      window.removeEventListener('reservation-updated', loadReservations);
    };
  }, []);


  const handleDateClick = (info) => {
    if (onDateSelect) {
      onDateSelect(info.dateStr);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 flex flex-col h-full">
      <div className="flex justify-between items-center mb-4 px-2">
        <h3 className="text-gray-700 font-bold text-lg">Calendar</h3>
      </div>
      
      {loading ? (
        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-6 h-6 border-2 border-[#0032A0] border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="fc-sidebar-calendar flex-1 text-xs">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next',
              center: 'title',
              right: ''
            }}
            events={events}
            height="auto"
            dateClick={handleDateClick}
            selectable={true}
            selectMirror={true}
            dayMaxEvents={true}
            eventDidMount={(info) => {
              // Custom tooltips on hover
              info.el.title = `${info.event.extendedProps.office} - ${info.event.extendedProps.requestor} (${info.event.extendedProps.status})`;
            }}
          />
        </div>
      )}
      <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center text-[10px] text-gray-500 px-1">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#2563EB] rounded-sm inline-block"></span>
          <span>Ongoing</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#10B981] rounded-sm inline-block"></span>
          <span>Approved</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#F59E0B] rounded-sm inline-block"></span>
          <span>Pending</span>
        </div>
      </div>
    </div>
  );
}
