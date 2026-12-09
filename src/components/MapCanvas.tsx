import { useEffect, useRef } from 'react';
import type Phaser from 'phaser';
import { createGame } from '@/game/phaserGame';
import type { PhaserHandle } from '@/game/phaserGame';
import type { MapSceneCallbacks, StrategicMapScene } from '@/game/scenes/StrategicMapScene';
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

export default function MapCanvas({ getState, onProvinceClick, selectedProvinceId, layers, overlay, focusProvinceId }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<PhaserHandle | null>(null);
  const clickRef = useRef(onProvinceClick);
  const selectedRef = useRef(selectedProvinceId);
  const currentYear = getState().currentYear;

  clickRef.current = onProvinceClick;
  selectedRef.current = selectedProvinceId;

  useEffect(() => {
    if (!containerRef.current || handleRef.current) return;
    const callbacks: MapSceneCallbacks = {
      onProvinceClick: (id) => clickRef.current(id),
      onProvinceHover: () => {},
    };
    handleRef.current = createGame(containerRef.current, getState, callbacks);
    return () => {
      handleRef.current?.destroy();
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const scene = handleRef.current?.scene;
    if (scene) scene.setSelected(selectedProvinceId);
  }, [selectedProvinceId]);

  useEffect(() => {
    const scene = handleRef.current?.scene;
    if (scene) scene.setCurrentYear(getState().currentYear);
  }, [currentYear]);

  useEffect(() => {
    const scene = handleRef.current?.scene;
    if (scene) scene.setLayers(layers);
  }, [layers]);

  useEffect(() => {
    const scene = handleRef.current?.scene;
    if (scene) scene.setOverlay(overlay);
  }, [overlay]);

  useEffect(() => {
    if (!focusProvinceId) return;
    handleRef.current?.scene?.centerOn(focusProvinceId);
  }, [focusProvinceId]);

  return <div ref={containerRef} className="absolute inset-0 h-full w-full min-h-[320px] overflow-hidden bg-[#cdbf9a]" style={{ minWidth: 0 }} />;
}
