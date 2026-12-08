import { useCallback, useEffect, useState } from 'react';
import MainMenu from '@/components/MainMenu';
import NationSelect from '@/components/NationSelect';
import LoadGameScreen from '@/components/LoadGameScreen';
import GameScreen from '@/components/GameScreen';
import { createNewGame } from '@/game/systems/state';
import { listSaves, loadGame } from '@/game/systems/save';
import type { CampaignEra, GameDifficulty, GameMode, GameState, NationId } from '@/game/types';

type Screen = 'menu' | 'select' | 'load' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [hasSaves, setHasSaves] = useState(false);

  useEffect(() => {
    setHasSaves(listSaves().length > 0);
  }, [screen]);

  const startNewGame = useCallback((nation: NationId, mode: GameMode, era: CampaignEra, difficulty: GameDifficulty) => {
    setGameState(createNewGame(nation, mode, era, difficulty));
    setScreen('game');
  }, []);

  const handleLoad = useCallback((state: GameState) => {
    setGameState(state);
    setScreen('game');
  }, []);

  const handleStateChange = useCallback((next: GameState) => {
    setGameState(next);
  }, []);

  if (screen === 'game' && gameState) {
    return (
      <GameScreen
        state={gameState}
        onStateChange={handleStateChange}
        onExit={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'select') {
    return (
      <NationSelect
        onStart={startNewGame}
        onBack={() => setScreen('menu')}
        hasSaves={hasSaves}
        onLoadGame={() => setScreen('load')}
      />
    );
  }

  if (screen === 'load') {
    return <LoadGameScreen onLoad={handleLoad} onBack={() => setScreen('menu')} />;
  }

  return (
    <MainMenu
      hasSaves={hasSaves}
      onNewGame={() => setScreen('select')}
      onLoadGame={() => setScreen('load')}
    />
  );
}
