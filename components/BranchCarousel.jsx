'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, MapPin, CheckCircle, HelpCircle } from 'lucide-react';

const BRANCHES = [
  { id: 'batangas', name: 'Batangas', description: 'CALABARZON South Coast', unitsCount: 2 },
  { id: 'cavite', name: 'Cavite', description: 'Metro Tagaytay & Plains', unitsCount: 1 },
  { id: 'laguna', name: 'Laguna', description: 'Lake Basin & Tech Hubs', unitsCount: 2 },
  { id: 'rizal', name: 'Rizal', description: 'Eastern Sierra Madre Foothills', unitsCount: 1 },
  { id: 'quezon', name: 'Quezon', description: 'Pacific Seaboard Region', unitsCount: 2 }
];

export default function BranchCarousel() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  
  // Carousel config: show 3 cards at a time
  const cardsToShow = 3;
  const maxIndex = BRANCHES.length - cardsToShow;

  const handleNext = () => {
    if (index < maxIndex) {
      setIndex(index + 1);
    }
  };

  const handlePrev = () => {
    if (index > 0) {
      setIndex(index - 1);
    }
  };

  const handleReserve = (id) => {
    router.push(`/reserve/${id}`);
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Title Header */}
      <div className="text-center mb-8">
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-widest text-[#0032A0] uppercase flex items-center justify-center gap-3">
          <span>RESERVE</span>
          <span className="text-[#B59410] font-light">LEO</span>
        </h2>
        <p className="text-gray-500 text-xs mt-2 tracking-wider">SELECT A REGIONAL OFFICE TO START YOUR DEPLOYMENT RESERVATION</p>
      </div>

      {/* Carousel Wrapper */}
      <div className="relative w-full max-w-[960px] px-8 flex items-center">
        {/* Left Navigation Arrow */}
        <button
          onClick={handlePrev}
          disabled={index === 0}
          className={`absolute left-0 z-10 p-2 rounded-full border border-gray-200 bg-white shadow-sm hover:bg-gray-50 transition-colors ${
            index === 0 ? 'opacity-30 cursor-not-allowed' : 'opacity-100 cursor-pointer'
          }`}
          aria-label="Previous branch"
        >
          <ChevronLeft className="w-5 h-5 text-gray-700" />
        </button>

        {/* Card Viewport */}
        <div className="w-full overflow-hidden py-4">
          <motion.div
            className="flex gap-6"
            animate={{ x: `calc(-${index * (100 / cardsToShow)}% - ${index * 16}px)` }}
            transition={{ type: 'spring', damping: 25, stiffness: 120 }}
          >
            {BRANCHES.map((branch) => (
              <motion.div
                key={branch.id}
                className="flex-shrink-0 w-[calc(33.333%-16px)] min-w-[260px] bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-lg hover:shadow-xl transition-shadow flex flex-col h-[400px]"
                whileHover={{ y: -6 }}
              >
                {/* Header background with earth network */}
                <div 
                  className="h-44 relative bg-cover bg-center flex flex-col justify-end p-5 text-white"
                  style={{ backgroundImage: "url('/starlink_card_bg.png')" }}
                >
                  {/* Glassmorphic overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent"></div>
                  
                  <div className="relative z-10">
                    <div className="flex items-center gap-1.5 text-xs text-blue-300 font-semibold mb-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>DICT Region IV-A</span>
                    </div>
                    <h3 className="text-2xl font-bold tracking-tight filter drop-shadow-md">{branch.name}</h3>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-gray-400 text-xs uppercase tracking-wider mb-2 font-semibold">Description</p>
                    <p className="text-gray-600 text-sm mb-4">{branch.description}</p>
                    
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <CheckCircle className="w-4 h-4 text-emerald-500" />
                      <span>Multiple Starlink units active</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleReserve(branch.id)}
                    className="w-full py-3 px-4 border border-[#0032A0] text-[#0032A0] rounded-2xl font-semibold text-sm tracking-wide hover:bg-[#0032A0] hover:text-white hover:shadow-md transition-all duration-300 active:scale-[0.98]"
                  >
                    Reserve Now
                  </button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>

        {/* Right Navigation Arrow */}
        <button
          onClick={handleNext}
          disabled={index >= maxIndex}
          className={`absolute right-0 z-10 p-2 rounded-full border border-gray-200 bg-white shadow-sm hover:bg-gray-50 transition-colors ${
            index >= maxIndex ? 'opacity-30 cursor-not-allowed' : 'opacity-100 cursor-pointer'
          }`}
          aria-label="Next branch"
        >
          <ChevronRight className="w-5 h-5 text-gray-700" />
        </button>
      </div>
    </div>
  );
}
