'use client';
import { useEffect, useState } from 'react';

interface Props {
  isZh: boolean;
  onDone: () => void;
}

const SPARKS = [
  { dx: '-28px', dy: '-35px' }, { dx: '30px', dy: '-40px' },
  { dx: '-45px', dy: '-15px' }, { dx: '48px', dy: '-10px' },
  { dx: '-18px', dy: '-55px' }, { dx: '22px', dy: '-52px' },
];

export function MemoryCelebration({ isZh, onDone }: Props) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); onDone(); }, 1800);
    return () => clearTimeout(t);
  }, [onDone]);

  if (!visible) return null;

  return (
    <div
      className="fixed z-[60] pointer-events-none"
      style={{ bottom: 'calc(80px + env(safe-area-inset-bottom))', left: '50%' }}
    >
      {/* Central star */}
      <div style={{
        position: 'absolute', left: 0, bottom: 0,
        animation: 'star-birth 1.4s ease-out forwards',
        fontSize: 28, lineHeight: 1,
        filter: 'drop-shadow(0 0 12px rgba(201,168,76,0.9))',
        transform: 'translateX(-50%)',
      }}>
        ✦
      </div>
      {/* Spark particles */}
      {SPARKS.map((s, i) => (
        <div key={i} style={{
          position: 'absolute', left: 0, bottom: 0,
          width: 5, height: 5, borderRadius: '50%',
          background: i % 2 === 0 ? '#C9A84C' : '#FFF5CC',
          animation: `sparkle-out 0.9s ease-out ${i * 0.07}s forwards`,
          '--dx': s.dx,
          '--dy': s.dy,
        } as React.CSSProperties} />
      ))}
      {/* Success toast */}
      <div style={{
        position: 'absolute', left: 0, bottom: -36,
        transform: 'translateX(-50%)',
        whiteSpace: 'nowrap', fontSize: 12, fontWeight: 500,
        color: '#C9A84C',
        animation: 'fadeIn 0.3s ease 0.3s both',
        background: 'rgba(7,7,20,0.88)',
        padding: '4px 12px', borderRadius: 20,
        border: '1px solid rgba(201,168,76,0.25)',
      }}>
        {isZh ? '已加入你的星图 ✦' : 'Added to your star map ✦'}
      </div>
    </div>
  );
}
