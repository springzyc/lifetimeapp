'use client';

import { useState, useRef, useEffect } from 'react';
import { searchCities, type CityData } from '@/lib/geo/cities';

interface CitySearchInputProps {
  value: string;
  onChange: (city: CityData) => void;
  placeholder: string;
  locale: string;
  compact?: boolean;
}

export function CitySearchInput({
  value,
  onChange,
  placeholder,
  locale,
  compact = false,
}: CitySearchInputProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<CityData[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleInput(val: string) {
    setQuery(val);
    const matches = searchCities(val, 8);
    setResults(matches);
    setIsOpen(matches.length > 0);
  }

  function handleSelect(city: CityData) {
    const displayName = locale === 'en' ? city.nameEn : city.name;
    setQuery(displayName);
    setIsOpen(false);
    onChange(city);
  }

  return (
    <div ref={wrapperRef} className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => handleInput(e.target.value)}
        onFocus={() => {
          if (results.length > 0) setIsOpen(true);
        }}
        placeholder={placeholder}
        className={
          compact
            ? 'w-full bg-transparent text-white text-right placeholder-white/30 focus:outline-none py-2.5'
              + ' ' + 'text-[15px] font-medium'
            : 'w-full px-4 py-3 bg-white/[0.06] border border-white/[0.14] rounded-xl text-white placeholder-white/25 focus:outline-none focus:border-indigo-500/60 focus:bg-white/[0.08] focus:ring-1 focus:ring-indigo-500/25 transition-all'
        }
      />
      {isOpen && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 border border-white/10 rounded-xl overflow-hidden z-50 shadow-2xl" style={{ background: 'rgba(8,8,24,0.97)', backdropFilter: 'blur(20px)' }}>
          {results.map((city) => (
            <button
              key={`${city.name}-${city.country}`}
              onClick={() => handleSelect(city)}
              className="w-full px-4 text-left hover:bg-white/10 transition-colors flex items-center gap-3"
              style={{ paddingTop: '13px', paddingBottom: '13px' }}
            >
              <span style={{ fontSize: '15px', color: 'rgba(255,255,255,0.90)', fontWeight: 500 }}>{city.name}</span>
              <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.45)' }}>{city.nameEn}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
