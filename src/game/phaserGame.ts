import Phaser from 'phaser';
import { MAP_HEIGHT, MAP_WIDTH } from './data/nations';
import { StrategicMapScene } from './scenes/StrategicMapScene';
import type { MapSceneCallbacks } from './scenes/StrategicMapScene';
import type { GameState } from './types';

export interface PhaserHandle {
  game: Phaser.Game;
  scene: StrategicMapScene | undefined;
  destroy: () => void;
}

export function createGame(
  parent: HTMLElement,
  getState: () => GameState,
  callbacks: MapSceneCallbacks
): PhaserHandle {
  const scene = new StrategicMapScene();
  scene.configure({ getState, callbacks });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: Math.max(320, parent.clientWidth || MAP_WIDTH),
    height: Math.max(320, parent.clientHeight || MAP_HEIGHT),
    backgroundColor: '#cdbf9a',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      parent,
    },
    scene: [scene],
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
    },
  });

  return {
    game,
    scene,
    destroy: () => game.destroy(true),
  };
}
