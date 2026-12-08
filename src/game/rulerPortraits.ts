import type { GameState, NationId } from '../types';

export function getRulerPortrait(state: GameState, nation: NationId): string {
  if (nation === 'daiviet') {
    const ruler = state.nations[nation].court?.rulerName ?? '';
    return ruler.includes('Thánh Tông') || state.campaignEra === 1460
      ? '/assets/rulers/le-thanh-tong.svg'
      : '/assets/rulers/le-thai-to.svg';
  }
  const portraits: Record<Exclude<NationId, 'daiviet'>, string> = {
    minh: '/assets/rulers/ming-emperor.svg',
    champa: '/assets/rulers/champa-king.svg',
    khmer: '/assets/rulers/khmer-king.svg',
    lanxang: '/assets/rulers/lanxang-king.svg',
  };
  return portraits[nation as Exclude<NationId, 'daiviet'>];
}
