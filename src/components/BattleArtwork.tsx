import type { ReactNode } from 'react';

export type BattleArtUnit = 'infantry' | 'archer' | 'cavalry' | 'elephant' | 'navy';
export type BattleArtTerrain = 'plain' | 'forest' | 'hill' | 'mountain' | 'river' | 'marsh' | 'lake' | 'wall' | 'gate' | 'fieldFort';

const ink = '#342a20';
const cloth = '#8f3f32';
const trim = '#d8b66f';

/** Small vector miniatures inspired by fifteenth-century Đại Việt kit: cloth tunics, wrapped/lamellar headgear, spear, shield and bow. */
export function LeSoUnitArt({ kind, side }: { kind: BattleArtUnit; side: 'player' | 'enemy' }) {
  const color = side === 'player' ? '#9b4935' : '#435b70';
  return <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-md" role="img" aria-label={kind}>
    {kind === 'cavalry' && <><path d="M8 39 Q10 24 27 25 L42 30 53 26 59 32 53 39 47 38 42 51 36 51 36 39 24 42 20 54 14 54 16 40Z" fill="#70452e" stroke={ink} strokeWidth="2"/><path d="M42 28 Q48 16 56 21 L60 28 52 32Z" fill="#70452e" stroke={ink} strokeWidth="2"/><path d="M15 34 L5 24 M19 33 L11 20" stroke={ink} strokeWidth="2.5"/></>}
    {kind === 'elephant' && <><path d="M7 39 Q8 20 27 20 L47 23 Q57 27 55 42 L47 48 16 48Z" fill="#77796d" stroke={ink} strokeWidth="2"/><path d="M52 34 Q61 40 55 52 Q51 56 49 49" fill="none" stroke={ink} strokeWidth="4"/><path d="M22 22 L42 22 42 12 23 12Z" fill={color} stroke={ink} strokeWidth="2"/><path d="M18 47 L18 57 M43 47 L43 57" stroke={ink} strokeWidth="4"/></>}
    {kind === 'navy' && <><path d="M5 43 Q30 51 59 42 L52 54 14 54Z" fill="#815638" stroke={ink} strokeWidth="2"/><path d="M31 8 L31 44 M31 10 L49 31 31 31Z" fill="#d8c59a" stroke={ink} strokeWidth="2"/><path d="M15 40 L47 40" stroke={ink} strokeWidth="2"/></>}
    {kind === 'infantry' && <><path d="M20 26 L43 26 48 53 15 53Z" fill={color} stroke={ink} strokeWidth="2"/><path d="M23 15 Q31 8 40 15 L43 23 20 23Z" fill="#b58a4f" stroke={ink} strokeWidth="2"/><path d="M31 25 L31 55 M12 32 L12 50 25 50 25 32Z" fill="#a77b42" stroke={ink} strokeWidth="2"/><path d="M50 5 L50 54 M46 10 L54 10" stroke={ink} strokeWidth="2.5"/></>}
    {kind === 'archer' && <><path d="M20 27 L43 27 47 53 16 53Z" fill={color} stroke={ink} strokeWidth="2"/><path d="M23 15 Q32 8 41 15 L43 23 20 23Z" fill="#b58a4f" stroke={ink} strokeWidth="2"/><path d="M52 10 Q38 29 52 52 M52 10 L52 52" fill="none" stroke={ink} strokeWidth="2"/><path d="M30 28 L47 17 M43 16 L48 16" stroke="#6d4930" strokeWidth="2"/></>}
    {kind === 'cavalry' && <><circle cx="31" cy="17" r="7" fill="#c99e6b" stroke={ink} strokeWidth="2"/><path d="M24 24 L40 24 44 38 22 38Z" fill={color} stroke={ink} strokeWidth="2"/><path d="M30 27 L49 4" stroke={ink} strokeWidth="2.5"/><path d="M47 5 L52 2" stroke={ink} strokeWidth="2.5"/></>}
    {kind === 'elephant' && <path d="M16 27 L46 27 49 44 16 44Z" fill={color} stroke={trim} strokeWidth="2"/>}
    {kind === 'navy' && <circle cx="31" cy="23" r="5" fill={color}/>}
    <path d="M8 57 Q32 53 56 57" stroke={trim} strokeWidth="2" fill="none"/>
  </svg>;
}

export function TerrainArt({ terrain }: { terrain: BattleArtTerrain }) {
  const art: Record<BattleArtTerrain, ReactNode> = {
    plain: <><path d="M3 43 Q20 35 34 42 T61 40" fill="none" stroke="#687b42" strokeWidth="3"/><path d="M14 49 l-3 -8 m3 8 4 -8 M47 48 l-2 -9" stroke="#53663b" strokeWidth="2"/></>,
    forest: <><path d="M8 48 L18 20 28 48Z M23 48 L35 13 47 48Z M39 48 L50 24 60 48Z" fill="#31543b" stroke="#233a2b" strokeWidth="2"/><path d="M35 44 L35 57" stroke="#674b32" strokeWidth="4"/></>,
    hill: <><path d="M2 54 Q16 18 30 43 Q44 7 62 54Z" fill="#a28c5d" stroke="#685b3e" strokeWidth="2"/><path d="M28 43 Q43 29 54 45" stroke="#d5c28b" strokeWidth="2" fill="none"/></>,
    mountain: <><path d="M4 56 L24 15 35 36 45 9 62 56Z" fill="#74746e" stroke="#454640" strokeWidth="2"/><path d="M18 28 L24 15 30 28 M39 22 L45 9 51 23" fill="none" stroke="#e0ded0" strokeWidth="3"/></>,
    river: <><path d="M-2 17 Q16 5 27 24 T66 23 L66 43 Q44 50 31 34 T-2 40Z" fill="#4384a0"/><path d="M2 27 Q19 15 31 31 T62 31" stroke="#b7d4d5" strokeWidth="2" fill="none"/></>,
    lake: <><ellipse cx="32" cy="34" rx="27" ry="17" fill="#4384a0" stroke="#b7d4d5" strokeWidth="2"/><path d="M14 33 Q25 27 38 34 T54 33" fill="none" stroke="#d2e2d8" strokeWidth="2"/></>,
    marsh: <><path d="M2 44 Q17 34 31 43 T62 42" fill="#637b56"/><path d="M15 47 L15 21 M29 48 L29 16 M45 48 L45 23" stroke="#426b48" strokeWidth="3"/><path d="M10 24 Q15 12 20 24 M24 19 Q29 7 34 19 M40 26 Q45 14 50 26" fill="#9eb36d" stroke="#425a3c" strokeWidth="2"/></>,
    wall: <><path d="M3 24 H61 V56 H3Z" fill="#8b8170" stroke="#4d493f" strokeWidth="2"/><path d="M3 24 V15 H14 V24 H26 V15 H37 V24 H49 V15 H61 V24 M18 24 V56 M43 24 V56" stroke="#d0c4a8" strokeWidth="3" fill="none"/></>,
    gate: <><path d="M6 55 V22 H58 V55" fill="#8b8170" stroke="#4d493f" strokeWidth="3"/><path d="M20 55 V39 Q32 19 44 39 V55Z" fill="#593f2d" stroke="#d3b278" strokeWidth="3"/><path d="M8 18 H56" stroke="#d3b278" strokeWidth="4"/></>,
    fieldFort: <><path d="M4 47 L13 31 22 40 32 25 42 40 52 30 60 48Z" fill="#8c7049" stroke="#59452f" strokeWidth="2"/><path d="M9 50 H56" stroke="#d4b77a" strokeWidth="3"/></>,
  };
  return <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden="true">{art[terrain]}</svg>;
}
