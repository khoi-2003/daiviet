import { useEffect, useRef } from 'react';
import type Phaser from 'phaser';
import { createGame } from '@/game/phaserGame';
import type { PhaserHandle } from '@/game/phaserGame';
import type { MapSceneCallbacks } from '@/game/scenes/StrategicMapScene';
import type { GameState } from '@/game/types';

export interface MapLayerToggles {
  labels: boolean;
  borders: boolean;
  terrain: boolean;
  settlements: boolean;
  resources: boolean;
  ports: boolean;
}

interface Props {
  getState: () => GameState;
  onProvinceClick: (provinceId: string) => void;
  selectedProvinceId: string | null;
  layers: MapLayerToggles;
  overlay: 'nation' | 'terrain' | 'order';
  focusProvinceId: string | null;
}

export default function MapCanvas({
  getState,
  onProvinceClick,
  selectedProvinceId,
  layers,
  overlay,
  focusProvinceId,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<PhaserHandle | null>(null);

  // Phaser outlives individual React renders. Keep every callback pointed at
  // the latest props/state rather than capturing the first render forever.
  const getStateRef = useRef(getState);
  const clickRef = useRef(onProvinceClick);
  const selectedRef = useRef(selectedProvinceId);
  const layersRef = useRef(layers);
  const overlayRef = useRef(overlay);
  const focusRef = useRef(focusProvinceId);

  getStateRef.current = getState;
  clickRef.current = onProvinceClick;
  selectedRef.current = selectedProvinceId;
  layersRef.current = layers;
  overlayRef.current = overlay;
  focusRef.current = focusProvinceId;

  const currentYear = getState().currentYear;

  useEffect(() => {
    if (!containerRef.current || handleRef.current) return;

    const callbacks: MapSceneCallbacks = {
      onProvinceClick: (id) => clickRef.current(id),
      onProvinceHover: () => {},
    };
    const handle = createGame(
      containerRef.current,
      () => getStateRef.current(),
      callbacks,
    );
    handleRef.current = handle;

    // Phaser's Scene.create runs after construction. Re-apply the latest React
    // state after that event so initial selection/focus is not lost in init().
    const scene = handle.scene;
    if (!scene) {
      handle.destroy();
      handleRef.current = null;
      return;
    }
    const syncAfterCreate = () => {
      scene.setSelected(selectedRef.current);
      scene.setCurrentYear(getStateRef.current().currentYear);
      scene.setLayers(layersRef.current);
      scene.setOverlay(overlayRef.current);
      if (focusRef.current) scene.centerOn(focusRef.current);
      scene.refreshState();
    };
    scene.events.once('create', syncAfterCreate);

    return () => {
      scene.events.off('create', syncAfterCreate);
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, []);

  useEffect(() => {
    handleRef.current?.scene?.setSelected(selectedProvinceId);
  }, [selectedProvinceId]);

  useEffect(() => {
    handleRef.current?.scene?.setCurrentYear(currentYear);
  }, [currentYear]);

  useEffect(() => {
    handleRef.current?.scene?.setLayers(layers);
  }, [layers]);

  useEffect(() => {
    handleRef.current?.scene?.setOverlay(overlay);
  }, [overlay]);

  useEffect(() => {
    if (focusProvinceId) handleRef.current?.scene?.centerOn(focusProvinceId);
  }, [focusProvinceId]);

  // Ownership and administration can change without changing the selected
  // province or year. Refresh their overlay whenever the game state provider
  // changes identity (GameScreen supplies a fresh getter on each render).
  useEffect(() => {
    handleRef.current?.scene?.refreshState();
  }, [getState]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 h-full w-full min-h-[320px] overflow-hidden bg-[#cdbf9a]"
      style={{ minWidth: 0 }}
    />
  );
}
