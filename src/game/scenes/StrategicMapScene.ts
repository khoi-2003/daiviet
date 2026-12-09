import Phaser from 'phaser';
import { MAP_HEIGHT, MAP_WIDTH, PROVINCES } from '../data/nations';
import { NATION_LABEL, PALETTE } from '../theme';
import { RESOURCES_BY_PROVINCE, SETTLEMENTS_BY_PROVINCE } from '../data/settlements';
import type { GameState, NationId } from '../types';

export interface MapSceneCallbacks {
  onProvinceClick: (provinceId: string) => void;
  onProvinceHover: (provinceId: string | null) => void;
}

export interface MapSceneConfig {
  getState: () => GameState;
  callbacks: MapSceneCallbacks;
}

interface ProvinceRender {
  id: string;
  graphics: Phaser.GameObjects.Graphics;
  fill: number;
}

interface GeographicProvinceRender { provinceId: string; graphics: Phaser.GameObjects.Graphics; points: { x: number; y: number }[]; borderColor: number; }

const WORLD_BOUNDS = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT };
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3.0;

const GEO_ANCHORS: Array<{ id: string; lon: number; lat: number }> = [
  { id: 'dienlac', lon: 106.55, lat: 22.35 }, { id: 'qinhou', lon: 107.95, lat: 21.45 },
  { id: 'cao_bang', lon: 106.25, lat: 22.65 }, { id: 'thanglong', lon: 105.85, lat: 21.03 },
  { id: 'thainguyen', lon: 105.85, lat: 21.6 }, { id: 'thanhhoa', lon: 105.5, lat: 19.8 },
  { id: 'hue', lon: 107.6, lat: 16.47 }, { id: 'quangnam', lon: 108.2, lat: 15.9 },
  { id: 'ai_lao', lon: 103.8, lat: 18.4 }, { id: 'vijaya', lon: 109.2, lat: 13.8 },
  { id: 'kauthara', lon: 109.15, lat: 12.25 }, { id: 'panduranga', lon: 108.95, lat: 11.0 },
  { id: 'angkor', lon: 103.86, lat: 13.36 }, { id: 'tonle_sap', lon: 104.0, lat: 12.9 },
  { id: 'mekong_delta', lon: 105.8, lat: 10.0 }, { id: 'luangprabang', lon: 102.13, lat: 19.88 },
  { id: 'vientiane', lon: 102.63, lat: 17.97 }, { id: 'lanxang_highlands', lon: 103.3, lat: 20.5 },
  { id: 'yunnan', lon: 102.7, lat: 25.0 }, { id: 'guizhou', lon: 106.7, lat: 26.6 },
  { id: 'beijing', lon: 116.4, lat: 39.9 },
];
const GEO_EXTENT = { minX: 10185733.4076, maxX: 12746081.6958, minY: 501453.5101, maxY: 3186080.2334 };
const projectGeoPoint = (longitude: number, latitude: number) => {
  const x = longitude * 20037508.342789244 / 180;
  const safeLatitude = Phaser.Math.Clamp(latitude, -85, 85);
  const y = Math.log(Math.tan((90 + safeLatitude) * Math.PI / 360)) / (Math.PI / 180) * 20037508.342789244 / 180;
  return { x: ((x - GEO_EXTENT.minX) / (GEO_EXTENT.maxX - GEO_EXTENT.minX)) * MAP_WIDTH, y: ((GEO_EXTENT.maxY - y) / (GEO_EXTENT.maxY - GEO_EXTENT.minY)) * MAP_HEIGHT };
};

export class StrategicMapScene extends Phaser.Scene {
  private cfg!: MapSceneConfig;
  private worldContainer!: Phaser.GameObjects.Container;
  private provinceRenders: ProvinceRender[] = [];
  private geographicProvinceRenders: GeographicProvinceRender[] = [];
  private geographicHitZones: Phaser.GameObjects.Zone[] = [];
  private provinceShapes: Record<string, Phaser.GameObjects.Zone> = {};
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private labelPool: Phaser.GameObjects.Text[] = [];
  private administrativeEraLabelPool: Phaser.GameObjects.Text[] = [];
  private displayedYear = 1428;
  private geographicMapReady = false;
  private detailPool: { label: Phaser.GameObjects.Text; minZoom: number }[] = [];
  private settlementIconPool: Phaser.GameObjects.Text[] = [];
  private resourceIconPool: Phaser.GameObjects.Text[] = [];
  private paperTextureKey = 'parchment';
  private terrainBaseImage: Phaser.GameObjects.Image | null = null;
  private readonly terrainBaseKey = 'indochina-terrain-base';
  private readonly terrainBaseUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/export?bbox=10185733%2C501453%2C12746082%2C3186080&bboxSR=3857&imageSR=3857&size=1600%2C1000&format=jpg&f=image';
  private borderGraphics: Phaser.GameObjects.Graphics | null = null;
  private adminBoundaryGraphics: Phaser.GameObjects.Graphics | null = null;
  private terrainContainer: Phaser.GameObjects.Container | null = null;
  private dragState = { active: false, dragged: false, startX: 0, startY: 0, x: 0, y: 0 };
  private pendingProvinceClick: string | null = null;
  private layers: { labels: boolean; borders: boolean; terrain: boolean; settlements: boolean; resources: boolean } = { labels: true, borders: true, terrain: true, settlements: true, resources: true };
  private overlay: 'nation' | 'terrain' | 'order' = 'nation';

  constructor(cfg: MapSceneConfig) {
    super('StrategicMap');
    this.cfg = cfg;
  }

  init(cfg?: MapSceneConfig): void {
    if (cfg) this.cfg = cfg;
    this.provinceRenders = [];
    this.geographicProvinceRenders = [];
    this.geographicHitZones = [];
    this.provinceShapes = {};
    this.selectedId = null;
    this.hoveredId = null;
    this.labelPool = [];
    this.administrativeEraLabelPool = [];
    this.displayedYear = this.cfg.getState().currentYear;
    this.geographicMapReady = false;
    this.detailPool = [];
    this.settlementIconPool = [];
    this.resourceIconPool = [];
    this.adminBoundaryGraphics = null;
    this.terrainBaseImage = null;
  }

  preload(): void {
    this.makeParchmentTexture();
    this.load.image(this.terrainBaseKey, this.terrainBaseUrl);
  }

  private makeParchmentTexture(): void {
    if (this.textures.exists(this.paperTextureKey)) return;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e6d8b5';
    ctx.fillRect(0, 0, size, size);

    // Fibre speckles for a hand-made paper feel.
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const a = Math.random() * 0.06;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(120,90,50,${a})` : `rgba(255,255,255,${a})`;
      ctx.fillRect(x, y, Math.random() * 2 + 1, Math.random() * 2 + 1);
    }
    // A few darker blotches.
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = Math.random() * 18 + 4;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(140,110,70,0.05)');
      g.addColorStop(1, 'rgba(140,110,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    this.textures.addCanvas(this.paperTextureKey, canvas);
  }

  create(): void {
    const world = this.add.container(0, 0);
    this.worldContainer = world;
    this.displayedYear = this.cfg.getState().currentYear;

    // Real shaded-relief base map (Esri World Terrain Base) replaces the schematic parchment.
    // The map extent is the northern Indochina / southern China theatre used by the campaign.
    if (this.textures.exists(this.terrainBaseKey)) {
      this.terrainBaseImage = this.add.image(0, 0, this.terrainBaseKey).setOrigin(0);
      this.terrainBaseImage.setDisplaySize(MAP_WIDTH, MAP_HEIGHT);
      world.add(this.terrainBaseImage);
    } else {
      const fallback = this.add.image(0, 0, this.paperTextureKey).setOrigin(0).setDisplaySize(MAP_WIDTH, MAP_HEIGHT);
      world.add(fallback);
    }

    const mapNote = this.add.text(18, MAP_HEIGHT - 24, 'ĐỊA HÌNH: ESRI WORLD TERRAIN BASE · RANH GIỚI LỊCH SỬ ĐANG ĐƯỢC PHỤC DỰNG', { fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '11px', color: '#3f463c', backgroundColor: '#f0ead8', padding: { x: 5, y: 3 } });
    world.add(mapNote);

    this.terrainContainer = this.add.container(0, 0);
    this.terrainContainer.setDepth(1);
    world.add(this.terrainContainer);

    // Province polygons
    for (const province of PROVINCES) {
      const g = this.add.graphics();
      world.add(g);
      this.provinceRenders.push({ id: province.id, graphics: g, fill: 0xffffff });

      // Use an invisible Zone with a polygon hit area. Polygon points are local
      // to the hit area, avoiding the world-coordinate offset of add.polygon().
      const minX = Math.min(...province.polygon.map((p) => p.x));
      const maxX = Math.max(...province.polygon.map((p) => p.x));
      const minY = Math.min(...province.polygon.map((p) => p.y));
      const maxY = Math.max(...province.polygon.map((p) => p.y));
      const width = Math.max(1, maxX - minX);
      const height = Math.max(1, maxY - minY);
      const hitArea = new Phaser.Geom.Polygon(
        province.polygon.map((p) => new Phaser.Geom.Point(p.x - minX, p.y - minY))
      );
      const shape = this.add
        .zone(minX, minY, width, height)
        .setOrigin(0)
        .setInteractive(hitArea, Phaser.Geom.Polygon.Contains);
      if (shape.input) shape.input.cursor = 'pointer';
      shape.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) this.pendingProvinceClick = province.id;
      });
      shape.on('pointerover', () => {
        this.hoveredId = province.id;
        this.cfg.callbacks.onProvinceHover(province.id);
        this.redrawProvinces();
      });
      shape.on('pointerout', () => {
        if (this.hoveredId === province.id) this.hoveredId = null;
        this.cfg.callbacks.onProvinceHover(null);
        this.redrawProvinces();
      });
      world.add(shape);
      this.provinceShapes[province.id] = shape;
    }


    // Labels + borders drawn last so they sit on top
    this.addProvinceLabels(world);
    this.addSettlementLabels(world);
    this.drawSettlementResourceIcons(world);
    this.drawBorders(world);
    void this.loadModernAdminBoundaries(world);

    this.setupCamera();
    this.redrawProvinces();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown()) this.cfg.callbacks.onProvinceHover(null);
    });
  }

  /** Modern reference markers requested for the maritime map; they are not claims about 15th-century administrative borders. */

  private drawSettlementAndArmyMarkers(world: Phaser.GameObjects.Container): void {
    const state = this.cfg.getState();
    for (const province of PROVINCES) {
      const anchor = GEO_ANCHORS.find((item) => item.id === province.id);
      if (!anchor) continue;
      const projected = projectGeoPoint(anchor.lon, anchor.lat);
      const x = projected.x;
      const y = projected.y - 18;
      const settlement = SETTLEMENTS_BY_PROVINCE[province.id]?.find((item) => item.kind === 'citadel');
      const marker = this.add.graphics();
      const size = province.isCapital ? 12 : province.fortLevel >= 2 ? 9 : 7;
      marker.fillStyle(province.isCapital ? 0x9b3b25 : 0x6d5637, 1);
      marker.lineStyle(2, 0xf5e5bd, 1);
      marker.fillRect(x - size, y - size, size * 2, size * 2);
      marker.strokeRect(x - size, y - size, size * 2, size * 2);
      marker.fillStyle(0xf5e5bd, 1);
      marker.fillRect(x - 2, y - size - 5, 4, 5);
      marker.setDepth(7);
      world.add(marker);
      if (settlement) {
        const label = this.add.text(x, y - size - 8, province.isCapital ? '♛' : '▣', {
          fontFamily: 'Arial, Tahoma, sans-serif', fontSize: province.isCapital ? '18px' : '13px',
          color: province.isCapital ? '#8b2f1d' : '#59442d', stroke: '#f3e7c9', strokeThickness: 3,
        }).setOrigin(0.5).setResolution(2);
        label.setDepth(7);
        world.add(label);
      }
      const population = state.provinceEconomy?.[province.id]?.population ?? 0;
      if (population > 0) {
        const popLabel = this.add.text(x, y + size + 15, Math.round(population).toLocaleString('vi-VN') + 'k dân', {
          fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '9px', color: '#3d4a2c',
          backgroundColor: '#f4ead3', padding: { x: 2, y: 1 },
        }).setOrigin(0.5).setResolution(2);
        popLabel.setDepth(5);
        popLabel.setDepth(7);
        popLabel.setVisible(false);
        this.detailPool.push({ label: popLabel, minZoom: 0.72 });
        world.add(popLabel);
      }
      const army = state.provinceArmies[province.id] ?? 0;
      if (army > 0.1) {
        const amount = army >= 1000 ? (army / 1000).toFixed(0) + 'k' : army.toFixed(1) + 'k';
        const troop = this.add.text(x + 18, y + 12, '⚔ ' + amount, {
          fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '10px', color: '#5b241b',
          backgroundColor: '#f7efd9', padding: { x: 3, y: 2 }, stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0, 0.5).setResolution(2);
        troop.setDepth(7);
        world.add(troop);
      }
    }
  }

  /**
   * Modern ADM1 polygons provide geographic gameplay hit areas, aggregated onto
   * stable legacy province IDs. They are a modern geographic proxy, not authentic
   * 1428 administrative boundaries.
   */
  private async loadModernAdminBoundaries(world: Phaser.GameObjects.Container): Promise<void> {
    type GeoGeometry = { type?: string; coordinates?: number[][][][] | number[][][] };
    type GeoFeature = { geometry?: GeoGeometry; properties?: Record<string, unknown> };
    type GeoCollection = { features?: GeoFeature[] };
    type BoundaryMetadata = { simplifiedGeometryGeoJSON?: string };

    const countries = [
      { code: 'VNM', color: 0x263c2b },
      { code: 'CHN', color: 0x473c31 },
      { code: 'LAO', color: 0x594a32 },
      { code: 'KHM', color: 0x594a32 },
    ];
    const graphics = this.add.graphics();
    const strategicAnchors = GEO_ANCHORS;

    const minX = 10185733.4076;
    const maxX = 12746081.6958;
    const minY = 501453.5101;
    const maxY = 3186080.2334;
    const project = (longitude: number, latitude: number) => {
      const x = longitude * 20037508.342789244 / 180;
      const safeLatitude = Phaser.Math.Clamp(latitude, -85, 85);
      const y = Math.log(Math.tan((90 + safeLatitude) * Math.PI / 360)) / (Math.PI / 180) * 20037508.342789244 / 180;
      return {
        x: ((x - minX) / (maxX - minX)) * MAP_WIDTH,
        y: ((maxY - y) / (maxY - minY)) * MAP_HEIGHT,
      };
    };

    const drawRing = (ring: number[][]) => {
      if (ring.length < 2) return;
      graphics.beginPath();
      ring.forEach(([longitude, latitude], index) => {
        const point = project(longitude, latitude);
        if (index === 0) graphics.moveTo(point.x, point.y);
        else graphics.lineTo(point.x, point.y);
      });
      graphics.strokePath();
    };

    const drawGeometry = (geometry: GeoGeometry | undefined, color: number, width: number) => {
      if (!geometry?.coordinates) return;
      graphics.lineStyle(width, color, 0.82);
      if (geometry.type === 'Polygon') {
        for (const ring of geometry.coordinates as number[][][]) drawRing(ring);
      } else if (geometry.type === 'MultiPolygon') {
        for (const polygon of geometry.coordinates as number[][][][]) {
          for (const ring of polygon) drawRing(ring);
        }
      }
    };

    try {
      // Use a versioned geoBoundaries release response; the simplified GeoJSON is
      // smaller and suitable for a strategic overview. These are modern reference
      // lines only, never authoritative 1428 borders.
      for (const country of countries) {
        const metadataResponse = await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${country.code}/ADM1/`);
        if (!metadataResponse.ok) throw new Error(`geoBoundaries metadata unavailable for ${country.code}`);
        const metadata = await metadataResponse.json() as BoundaryMetadata;
        if (!metadata.simplifiedGeometryGeoJSON) continue;

        const geometryResponse = await fetch(metadata.simplifiedGeometryGeoJSON);
        if (!geometryResponse.ok) throw new Error(`geoBoundaries geometry unavailable for ${country.code}`);
        const collection = await geometryResponse.json() as GeoCollection;
        // Use real ADM1 geometry as the clickable map surface. Each modern unit is
        // attached to the nearest historically named strategic region, preserving save/gameplay keys.
        // This is an explicit gameplay aggregation, not a claim that modern borders
        // reproduce the 1428 lộ/trấn boundaries.
        for (const feature of collection.features ?? []) {
          const geometry = feature.geometry;
          if (!geometry?.coordinates) continue;
          // Keep only each polygon's exterior ring. Interior rings are holes,
          // not separate selectable land areas.
          const outerRings: number[][][] = geometry.type === 'Polygon'
            ? [(geometry.coordinates as number[][][])[0]]
            : geometry.type === 'MultiPolygon'
              ? (geometry.coordinates as number[][][][]).map((polygon) => polygon[0])
              : [];
          const validOuterRings = outerRings.filter((ring) => ring && ring.length >= 4);
          if (!validOuterRings.length) continue;

          // Vertex averages are misleading: detailed coastlines contain many more
          // points than straight borders, so they pull the "center" toward the
          // most densely sampled edge. Use an area-weighted polygon centroid
          // instead, including every outer component of a MultiPolygon.
          let weightedLon = 0;
          let weightedLat = 0;
          let totalArea = 0;
          for (const ring of validOuterRings) {
            let twiceArea = 0;
            let centroidLonNumerator = 0;
            let centroidLatNumerator = 0;
            for (let index = 0; index < ring.length; index += 1) {
              const current = ring[index];
              const next = ring[(index + 1) % ring.length];
              const cross = current[0] * next[1] - next[0] * current[1];
              twiceArea += cross;
              centroidLonNumerator += (current[0] + next[0]) * cross;
              centroidLatNumerator += (current[1] + next[1]) * cross;
            }
            if (Math.abs(twiceArea) < 1e-10) continue;
            const area = Math.abs(twiceArea / 2);
            const ringCentroidLon = centroidLonNumerator / (3 * twiceArea);
            const ringCentroidLat = centroidLatNumerator / (3 * twiceArea);
            weightedLon += ringCentroidLon * area;
            weightedLat += ringCentroidLat * area;
            totalArea += area;
          }

          const allPoints = validOuterRings.flat();
          const centroid = totalArea > 0
            ? { lon: weightedLon / totalArea, lat: weightedLat / totalArea }
            : {
                lon: allPoints.reduce((sum, point) => sum + point[0], 0) / allPoints.length,
                lat: allPoints.reduce((sum, point) => sum + point[1], 0) / allPoints.length,
              };
          const candidates = strategicAnchors.filter((anchor) => {
            if (country.code === 'VNM') {
              // Assign Vietnamese ADM1 shapes to the nearest strategic anchor across
              // the whole coast. Fixed latitude bands incorrectly pushed the modern
              // Quang Nam area into Champa even though the game's Quang Nam region
              // has its own anchor. This remains a gameplay approximation, not a
              // reconstruction of the historical Đại Việt–Champa frontier.
              return [
                'thanglong', 'thainguyen', 'thanhhoa', 'hue', 'quangnam', 'ai_lao',
                'vijaya', 'kauthara', 'panduranga', 'mekong_delta',
              ].includes(anchor.id);
            }
            if (country.code === 'CHN') return ['dienlac', 'qinhou', 'cao_bang', 'yunnan', 'guizhou'].includes(anchor.id);
            if (country.code === 'LAO') return ['luangprabang', 'vientiane', 'lanxang_highlands'].includes(anchor.id);
            return ['angkor', 'tonle_sap', 'mekong_delta'].includes(anchor.id);
          });
          const nearest = candidates.reduce((best, item) => {
            const d = Math.pow(item.lon-centroid.lon,2)+Math.pow(item.lat-centroid.lat,2);
            return d < best.distance ? { id:item.id, distance:d } : best;
          }, { id:candidates[0]?.id ?? 'thanglong', distance:Number.POSITIVE_INFINITY });
          const province = PROVINCES.find((p) => p.id === nearest.id);
          if (!province) continue;
          const owner = this.cfg.getState().provinceOwners[province.id] ?? province.owner;
          const tint = PALETTE.nation[owner as NationId] ?? 0x9a8d6e;
          for (const ring of validOuterRings) {
            const projected = ring.map(([lon,lat]) => project(lon,lat));
            const shapeGraphics = this.add.graphics();
            shapeGraphics.fillStyle(tint, 0.14);
            shapeGraphics.lineStyle(1.25, country.color, 0.88);
            shapeGraphics.beginPath();
            projected.forEach((point,index) => index===0 ? shapeGraphics.moveTo(point.x,point.y) : shapeGraphics.lineTo(point.x,point.y));
            shapeGraphics.closePath(); shapeGraphics.fillPath(); shapeGraphics.strokePath();
            shapeGraphics.setDepth(4); world.add(shapeGraphics);
            this.geographicProvinceRenders.push({ provinceId: province.id, graphics: shapeGraphics, points: projected, borderColor: country.color });
            const minX = Math.min(...projected.map(p=>p.x)), maxX = Math.max(...projected.map(p=>p.x));
            const minY = Math.min(...projected.map(p=>p.y)), maxY = Math.max(...projected.map(p=>p.y));
            const local = projected.map(p=>new Phaser.Geom.Point(p.x-minX,p.y-minY));
            const hit = new Phaser.Geom.Polygon(local);
            const zone = this.add.zone(minX,minY,Math.max(1,maxX-minX),Math.max(1,maxY-minY))
              .setOrigin(0).setInteractive(hit,Phaser.Geom.Polygon.Contains);
            if (zone.input) zone.input.cursor='pointer';
            zone.on('pointerdown',(pointer: Phaser.Input.Pointer)=>{
              if(pointer.leftButtonDown()){
                this.selectedId=province.id;
                this.cfg.callbacks.onProvinceClick(province.id);
                this.redrawProvinces();
              }
            });
            zone.on('pointerover',()=>{
              this.hoveredId=province.id; this.cfg.callbacks.onProvinceHover(province.id);
              shapeGraphics.setAlpha(0.75);
            });
            zone.on('pointerout',()=>{
              if(this.hoveredId===province.id)this.hoveredId=null;
              this.cfg.callbacks.onProvinceHover(null); shapeGraphics.setAlpha(1);
            });
            zone.setDepth(8); world.add(zone);
            this.geographicHitZones.push(zone);
          }
        }

        const countryMetadataResponse = await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${country.code}/ADM0/`);
        if (countryMetadataResponse.ok) {
          const countryMetadata = await countryMetadataResponse.json() as BoundaryMetadata;
          if (countryMetadata.simplifiedGeometryGeoJSON) {
            const outlineResponse = await fetch(countryMetadata.simplifiedGeometryGeoJSON);
            if (outlineResponse.ok) {
              const outline = await outlineResponse.json() as GeoCollection;
              for (const feature of outline.features ?? []) {
                drawGeometry(feature.geometry, 0x18271f, 2.5);
              }
            }
          }
        }
      }

      // Markers now use the same geographic projection as the clickable polygons.
      this.drawSettlementAndArmyMarkers(world);

      // Switch off the old schematic hit areas and fills only after real geometry loaded.
      for (const render of this.provinceRenders) render.graphics.setVisible(false);
      Object.values(this.provinceShapes).forEach((shape) => shape.disableInteractive());
      this.labelPool.forEach((label) => label.destroy());
      this.labelPool = [];
      this.borderGraphics?.destroy();
      this.borderGraphics = null;
      graphics.setDepth(6);
      graphics.setVisible(this.layers.borders);
      this.adminBoundaryGraphics = graphics;
      world.add(graphics);

      // Strategic region names are positioned with the same geographic projection
      // as the real ADM1 polygons, rather than the retired schematic coordinates.
      const labelOffsets: Record<string, { x: number; y: number }> = {
        dienlac: { x: -12, y: -12 }, qinhou: { x: 20, y: 2 }, cao_bang: { x: -12, y: -18 },
        thanglong: { x: 0, y: 23 }, thainguyen: { x: 24, y: -5 }, thanhhoa: { x: -10, y: 18 },
        hue: { x: -20, y: 15 }, quangnam: { x: 20, y: 10 }, ai_lao: { x: -22, y: 0 },
        vijaya: { x: 18, y: 0 }, kauthara: { x: 20, y: 0 }, panduranga: { x: 20, y: 0 },
        angkor: { x: -10, y: 18 }, tonle_sap: { x: 18, y: -15 }, mekong_delta: { x: 20, y: 16 },
        luangprabang: { x: -20, y: -12 }, vientiane: { x: -20, y: 15 }, lanxang_highlands: { x: -20, y: -10 },
        yunnan: { x: -15, y: -10 }, guizhou: { x: -15, y: -10 }, beijing: { x: 0, y: 0 },
      };
      for (const province of PROVINCES) {
        const anchor = GEO_ANCHORS.find((item) => item.id === province.id);
        if (!anchor || province.id === 'beijing') continue;
        const point = project(anchor.lon, anchor.lat);
        const offset = labelOffsets[province.id] ?? { x: 0, y: 14 };
        const label = this.add.text(point.x + offset.x, point.y + offset.y, province.name, {
          fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '11px', fontStyle: 'bold',
          color: '#2c3025', backgroundColor: '#f3e8cecc', padding: { x: 3, y: 2 },
          stroke: '#f3e8ce', strokeThickness: 2,
        }).setOrigin(0.5).setResolution(2);
        label.setDepth(7);
        label.setVisible(this.layers.labels);
        world.add(label);
        this.labelPool.push(label);
      }
      this.geographicMapReady = true;
      this.drawAdministrativeEraLabels(world);

      const realmLabels = [
        { name: 'NHÀ MINH', lon: 105.8, lat: 24.1 },
        { name: 'ĐẠI VIỆT', lon: 105.9, lat: 19.0 },
        { name: 'LAN XANG', lon: 102.8, lat: 18.8 },
        { name: 'CHÂN LẠP', lon: 103.7, lat: 12.4 },
        { name: 'CHAMPA', lon: 109.1, lat: 14.7 },
      ];
      for (const realm of realmLabels) {
        const realmPoint = project(realm.lon, realm.lat);
        const label = this.add.text(realmPoint.x, realmPoint.y, realm.name, {
          fontFamily: 'Arial, Tahoma, sans-serif',
          fontSize: '19px',
          fontStyle: 'bold',
          color: '#fff2d5',
          backgroundColor: '#24372dcc',
          padding: { x: 9, y: 5 },
          stroke: '#17251e',
          strokeThickness: 3,
        }).setOrigin(0.5).setResolution(2);
        label.setDepth(7);
        label.setVisible(this.layers.labels);
        world.add(label);
        this.labelPool.push(label);
      }
    } catch (error) {
      graphics.destroy();
      // A partial country download must not leave half a modern map over the
      // fallback strategic map. Remove every polygon and hit target created so far.
      this.geographicProvinceRenders.forEach((render) => render.graphics.destroy());
      this.geographicProvinceRenders = [];
      this.geographicHitZones.forEach((zone) => zone.destroy());
      this.geographicHitZones = [];
      // Keep gameplay readable even when the external boundary service is unavailable.
      this.drawSettlementAndArmyMarkers(world);
      console.warn('[StrategicMap] Could not load geoBoundaries ADM1 reference:', error);
    }
  }

  private drawAdministrativeEraLabels(world: Phaser.GameObjects.Container): void {
    this.administrativeEraLabelPool.forEach((label) => label.destroy());
    this.administrativeEraLabelPool = [];

    // These are schematic era captions, not reconstructed administrative borders.
    // Switch the visible system when the campaign crosses the 1466 reform.
    const year = this.displayedYear;
    const labels = year < 1466
      ? [
          { name: 'ĐÔNG ĐẠO', lon: 106.8, lat: 21.0 },
          { name: 'BẮC ĐẠO', lon: 105.8, lat: 22.1 },
          { name: 'TÂY ĐẠO', lon: 103.8, lat: 21.0 },
          { name: 'NAM ĐẠO', lon: 105.4, lat: 19.2 },
          { name: 'HẢI TÂY ĐẠO', lon: 106.4, lat: 17.1 },
        ]
      : [
          {
            name: year >= 1471 ? '13 ĐẠO THỪA TUYÊN' : '12 ĐẠO THỪA TUYÊN',
            lon: 105.65,
            lat: 20.0,
          },
          {
            name: year >= 1469 ? 'PHỦ PHỤNG THIÊN' : 'PHỦ TRUNG ĐÔ',
            lon: 105.85,
            lat: 21.12,
          },
        ];

    for (const item of labels) {
      const point = projectGeoPoint(item.lon, item.lat);
      const label = this.add.text(point.x, point.y, item.name, {
        fontFamily: 'Arial, Tahoma, sans-serif',
        fontSize: year < 1466 ? '13px' : '12px',
        fontStyle: 'bold',
        color: '#f8edcf',
        backgroundColor: '#344638cc',
        padding: { x: 6, y: 4 },
        stroke: '#17251e',
        strokeThickness: 2,
      }).setOrigin(0.5).setResolution(2);
      label.setDepth(7);
      label.setVisible(this.layers.labels);
      world.add(label);
      this.administrativeEraLabelPool.push(label);
    }
  }

  setCurrentYear(year: number): void {
    if (!Number.isFinite(year) || year === this.displayedYear) return;
    this.displayedYear = year;
    if (this.geographicMapReady && this.worldContainer) {
      this.drawAdministrativeEraLabels(this.worldContainer);
    }
  }

  private drawModernSovereigntyMarkers(world: Phaser.GameObjects.Container): void {
    const g = this.add.graphics();
    const islands = [{ x: 1245, y: 500 }, { x: 1305, y: 745 }];
    for (const island of islands) {
      g.fillStyle(0xcbbd91, 1);
      g.lineStyle(1.5, 0x5d503b, 0.9);
      g.fillEllipse(island.x, island.y, 24, 10);
      g.strokeEllipse(island.x, island.y, 24, 10);
      g.fillEllipse(island.x - 12, island.y - 6, 8, 4);
      g.fillEllipse(island.x + 13, island.y + 5, 7, 3);
    }
    const hs = this.add.text(1245, 470, 'HOÀNG SA\n(VIET NAM)', {
      fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '12px', color: '#3b2d1c',
      align: 'center', fontStyle: 'bold', stroke: '#e6d8b5', strokeThickness: 3,
    }).setOrigin(0.5);
    const ts = this.add.text(1305, 715, 'TRƯỜNG SA\n(VIET NAM)', {
      fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '12px', color: '#3b2d1c',
      align: 'center', fontStyle: 'bold', stroke: '#e6d8b5', strokeThickness: 3,
    }).setOrigin(0.5);
    world.add([g, hs, ts]);
  }

  private drawTerrainDecorations(world: Phaser.GameObjects.Container): void {
    const g = this.add.graphics();
    // Forest / plains texture hints, scattered inside land area
    for (let i = 0; i < 220; i++) {
      const x = 100 + Math.random() * 1000;
      const y = 60 + Math.random() * 880;
      if (x > 1010 && y > 160) continue; // skip sea area
      if (Math.random() < 0.55) {
        g.fillStyle(0x5f7a4a, 0.35);
        g.fillCircle(x, y, 3 + Math.random() * 4);
      } else {
        g.lineStyle(1, 0x8a7355, 0.4);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 2, y - 5);
        g.moveTo(x + 3, y);
        g.lineTo(x + 4, y - 4);
        g.strokePath();
      }
    }
    world.add(g);
  }

  private drawMountain(g: Phaser.GameObjects.Graphics, cx: number, cy: number, size: number): void {
    g.fillStyle(PALETTE.mountainShadow, 0.55);
    g.beginPath();
    g.moveTo(cx - size, cy + size * 0.6);
    g.lineTo(cx, cy - size * 0.8);
    g.lineTo(cx + size, cy + size * 0.6);
    g.closePath();
    g.fillPath();

    g.fillStyle(PALETTE.mountain, 0.9);
    g.beginPath();
    g.moveTo(cx - size * 0.7, cy + size * 0.5);
    g.lineTo(cx - size * 0.1, cy - size * 0.6);
    g.lineTo(cx + size * 0.25, cy + size * 0.5);
    g.closePath();
    g.fillPath();
  }

  private drawCompassRose(world: Phaser.GameObjects.Container): void {
    const cx = MAP_WIDTH - 130;
    const cy = 130;
    const g = this.add.graphics();
    g.lineStyle(2, PALETTE.ink, 0.7);
    g.beginPath();
    g.moveTo(cx, cy - 40);
    g.lineTo(cx, cy + 40);
    g.moveTo(cx - 40, cy);
    g.lineTo(cx + 40, cy);
    g.strokePath();

    g.fillStyle(PALETTE.ink, 0.75);
    g.beginPath();
    g.moveTo(cx, cy - 48);
    g.lineTo(cx - 10, cy);
    g.lineTo(cx + 10, cy);
    g.closePath();
    g.fillPath();

    const label = this.add
      .text(cx, cy - 62, 'B', {
        fontFamily: 'Arial, Tahoma, sans-serif',
        fontSize: '20px',
        color: '#4a3826',
      })
      .setOrigin(0.5);
    world.add([g, label]);
  }

  private addProvinceLabels(world: Phaser.GameObjects.Container): void {
    for (const province of PROVINCES) {
      const label = this.add
        .text(province.center.x, province.center.y, province.name, {
          fontFamily: 'Arial, Tahoma, sans-serif',
          fontSize: '13px',
          color: '#3b2d1c',
          align: 'center',
          wordWrap: { width: 110 },
        })
        .setOrigin(0.5)
        .setResolution(2);
      label.setDepth(2);
      world.add(label);
      this.labelPool.push(label);
    }
  }

  /** Gameplay symbols for settlements, resources and ports. Only named provincial/capital seats
   * are treated as historically grounded; local markets, villages, mines and ports are simulation markers. */
  private drawSettlementResourceIcons(world: Phaser.GameObjects.Container): void {
    const portProvinces = new Set(['qinhou', 'thanglong', 'thanhhoa', 'hue', 'quangnam', 'vijaya', 'kauthara', 'panduranga', 'mekong_delta', 'angkor']);
    for (const province of PROVINCES) {
      const anchor = GEO_ANCHORS.find((item) => item.id === province.id);
      if (!anchor) continue;
      const point = projectGeoPoint(anchor.lon, anchor.lat);
      const settlements = SETTLEMENTS_BY_PROVINCE[province.id] ?? [];
      settlements.forEach((settlement, index) => {
        const icon = settlement.kind === 'citadel' ? (province.isCapital ? '👑' : '🏯')
          : settlement.kind === 'fortified-town' ? '🛡️'
          : settlement.kind === 'market-town' ? '🏘️' : '🌾';
        const offset = settlement.kind === 'citadel' ? { x: 0, y: -20 }
          : settlement.kind === 'market-town' ? { x: -19, y: 25 }
          : settlement.kind === 'village' ? { x: 19, y: 27 } : { x: 0, y: 42 };
        const marker = this.add.text(point.x + offset.x, point.y + offset.y, icon, {
          fontFamily: 'Arial, sans-serif', fontSize: settlement.kind === 'citadel' ? '17px' : '13px',
          backgroundColor: '#f5ead0cc', padding: { x: 2, y: 1 },
          stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0.5).setResolution(2);
        marker.setDepth(8);
        marker.setVisible(false);
        world.add(marker);
        this.settlementIconPool.push(marker);
      });

      const resources = RESOURCES_BY_PROVINCE[province.id] ?? [];
      resources.forEach((resource, index) => {
        const icon = resource.kind === 'mineral' ? '⛏️'
          : resource.kind === 'forest' ? '🌲'
          : resource.kind === 'agriculture' ? '🌾'
          : resource.kind === 'fisheries' ? '🐟' : '🛶';
        const marker = this.add.text(point.x + 31 + (index % 2) * 13, point.y - 8 + Math.floor(index / 2) * 15, icon, {
          fontFamily: 'Arial, sans-serif', fontSize: '13px',
          backgroundColor: '#f5ead0cc', padding: { x: 2, y: 1 },
          stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0.5).setResolution(2);
        marker.setDepth(8);
        marker.setVisible(false);
        world.add(marker);
        this.resourceIconPool.push(marker);
      });

      if (portProvinces.has(province.id)) {
        const port = this.add.text(point.x - 31, point.y - 8, '⚓', {
          fontFamily: 'Arial, sans-serif', fontSize: '14px',
          backgroundColor: '#e2eee9dd', padding: { x: 2, y: 1 },
          stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0.5).setResolution(2);
        port.setDepth(8);
        port.setVisible(false);
        world.add(port);
        this.settlementIconPool.push(port);
      }
    }
  }

  private addSettlementLabels(world: Phaser.GameObjects.Container): void {
    for (const province of PROVINCES) {
      const settlements = SETTLEMENTS_BY_PROVINCE[province.id] ?? [];
      const anchor = GEO_ANCHORS.find((item) => item.id === province.id);
      if (!anchor) continue;
      const projected = projectGeoPoint(anchor.lon, anchor.lat);
      settlements.forEach((settlement, index) => {
        const local = settlement.kind === 'village';
        const citadel = settlement.kind === 'citadel';
        const x = projected.x + (citadel ? 0 : (index % 2) ? 28 : -28);
        const y = projected.y + (citadel ? 20 : 31 + Math.floor(index / 2) * 12);
        const label = this.add.text(x, y, settlement.name, {
          fontFamily: 'Arial, Tahoma, sans-serif',
          fontSize: citadel ? '10px' : local ? '8px' : '9px',
          color: local ? '#6c5a3c' : citadel ? '#6f2e1d' : '#5b321e',
          backgroundColor: citadel ? '#f4e5bf' : '#e6d8b5cc',
          padding: { x: 2, y: 1 },
          align: 'center',
          wordWrap: { width: 90 },
        }).setOrigin(0.5).setResolution(2);
        label.setDepth(4);
        label.setVisible(false);
        world.add(label);
        this.detailPool.push({ label, minZoom: citadel ? 0.8 : local ? 2.1 : 1.35 });
      });
    }
  }

  private refreshMapDetail(zoom: number): void {
    this.detailPool.forEach(({ label, minZoom }) => label.setVisible(this.layers.labels && zoom >= minZoom));
    this.settlementIconPool.forEach((icon) => icon.setVisible(this.layers.settlements && zoom >= 0.72));
    this.resourceIconPool.forEach((icon) => icon.setVisible(this.layers.resources && zoom >= 0.72));
    const labelsVisible = this.layers.labels && zoom < 2.15;
    this.labelPool.forEach((label) => label.setVisible(labelsVisible));
    this.administrativeEraLabelPool.forEach((label) => label.setVisible(labelsVisible));
    this.detailPool.forEach(({ label, minZoom }) => label.setVisible(this.layers.labels && zoom >= minZoom));
  }

  private drawBorders(world: Phaser.GameObjects.Container): void {
    const g = this.add.graphics();
    // Legacy strategic-region outlines stay faint during the geographic transition.
    // The visible administrative reference layer is drawn separately above them.
    g.lineStyle(1, PALETTE.ink, 0.16);
    for (const province of PROVINCES) {
      g.beginPath();
      province.polygon.forEach((p: { x: number; y: number }, i: number) =>
        i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)
      );
      g.closePath();
      g.strokePath();
    }
    g.setDepth(3);
    g.setVisible(this.layers.borders);
    this.borderGraphics = g;
    world.add(g);
  }

  setLayers(next: Partial<{ labels: boolean; borders: boolean; terrain: boolean; settlements: boolean; resources: boolean }>): void {
    this.layers = { ...this.layers, ...next };
    const labelsVisible = this.layers.labels && this.cameras.main.zoom < 2.15;
    this.labelPool.forEach((label) => label.setVisible(labelsVisible));
    this.administrativeEraLabelPool.forEach((label) => label.setVisible(labelsVisible));
    this.detailPool.forEach(({ label, minZoom }) => label.setVisible(this.layers.labels && this.cameras.main.zoom >= minZoom));
    this.settlementIconPool.forEach((icon) => icon.setVisible(this.layers.settlements && this.cameras.main.zoom >= 0.72));
    this.resourceIconPool.forEach((icon) => icon.setVisible(this.layers.resources && this.cameras.main.zoom >= 0.72));
    this.borderGraphics?.setVisible(this.layers.borders);
    this.adminBoundaryGraphics?.setVisible(this.layers.borders);
    // Province fills are gameplay information, not decorative border lines.
    // Keep them visible when the player switches off the border overlay.
    this.terrainContainer?.setVisible(this.layers.terrain);
    this.terrainBaseImage?.setVisible(this.layers.terrain);
    // Repaint geographic province outlines immediately; their stroke alpha is
    // controlled by the border-layer toggle.
    this.redrawProvinces();
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor('#a9c6c5');
    cam.setBounds(WORLD_BOUNDS.x, WORLD_BOUNDS.y, WORLD_BOUNDS.width, WORLD_BOUNDS.height);
    this.fitWorldToViewport();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitWorldToViewport, this);
    this.refreshMapDetail(cam.zoom);

    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      const next = Phaser.Math.Clamp(cam.zoom - dy * 0.0015, MIN_ZOOM, MAX_ZOOM);
      const pointer = this.input.activePointer;
      if (dy !== 0) {
        const worldPointBefore = cam.getWorldPoint(pointer.x, pointer.y);
        cam.setZoom(next);
        const worldPointAfter = cam.getWorldPoint(pointer.x, pointer.y);
        cam.scrollX += worldPointBefore.x - worldPointAfter.x;
        cam.scrollY += worldPointBefore.y - worldPointAfter.y;
      }
    });

    // Start a pan only after the pointer moves beyond a small drag threshold.
    // A normal click therefore remains a province selection, not a map drag.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown() && !pointer.middleButtonDown()) return;
      this.dragState = { active: true, dragged: false, startX: pointer.x, startY: pointer.y, x: pointer.x, y: pointer.y };
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragState.active || !pointer.isDown) return;

      const totalDistance = Phaser.Math.Distance.Between(
        this.dragState.startX,
        this.dragState.startY,
        pointer.x,
        pointer.y
      );
      if (!this.dragState.dragged && totalDistance < 6) return;
      this.dragState.dragged = true;

      const dx = pointer.x - this.dragState.x;
      const dy = pointer.y - this.dragState.y;
      cam.scrollX -= dx / cam.zoom;
      cam.scrollY -= dy / cam.zoom;
      this.dragState.x = pointer.x;
      this.dragState.y = pointer.y;
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.pendingProvinceClick && !this.dragState.dragged && pointer.leftButtonReleased()) {
        this.cfg.callbacks.onProvinceClick(this.pendingProvinceClick);
      }
      this.pendingProvinceClick = null;
      this.dragState.active = false;
    });
    this.input.on('pointerupoutside', () => {
      this.pendingProvinceClick = null;
      this.dragState.active = false;
    });
  }

  private fitWorldToViewport(): void {
    const cam = this.cameras.main;
    const width = Math.max(1, this.scale.width);
    const height = Math.max(1, this.scale.height);
    const fit = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT);
    cam.setZoom(Math.max(0.2, Math.min(fit, 1.25)));
    cam.centerOn(MAP_WIDTH / 2, MAP_HEIGHT / 2);
    this.refreshMapDetail(cam.zoom);
    this.cameras.main.setDeadzone(0, 0);
  }

  /** Repaint every province based on owner + hover + selection. */
  redrawProvinces(): void {
    const state = this.cfg.getState();
    for (const render of this.provinceRenders) {
      const province = PROVINCES.find((p) => p.id === render.id);
      if (!province) continue;

      const owner = state.provinceOwners[province.id] as NationId | undefined;
      const admin = state.provinceAdministration?.[province.id];
      const terrainColors: Record<string, number> = { plains: 0x8eaa69, hills: 0xb49a64, mountains: 0x88847b, coast: 0x6e9eaa, river_delta: 0x72a77d };
      const baseColor = this.overlay === 'terrain'
        ? (terrainColors[province.terrain] ?? PALETTE.parchmentDark)
        : this.overlay === 'order'
          ? ((value: number) => value >= 70 ? 0x4f8b55 : value >= 45 ? 0xc5a94d : 0xb85b49)(admin?.order ?? 50)
          : owner ? PALETTE.nation[owner] : PALETTE.parchmentDark;
      const isSelected = this.selectedId === province.id;
      const isHovered = this.hoveredId === province.id;

      const g = render.graphics;
      g.clear();
      // Keep ownership tint subtle so the real terrain and modern geographic outlines
      // remain readable. Selection/hover still provide a clear interaction cue.
      g.fillStyle(baseColor, isSelected ? 0.78 : isHovered ? 0.42 : 0.075);
      g.beginPath();
      province.polygon.forEach((p: { x: number; y: number }, i: number) =>
        i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)
      );
      g.closePath();
      g.fillPath();

      if (isSelected) {
        g.lineStyle(4, PALETTE.selected, 1);
        g.beginPath();
        province.polygon.forEach((p: { x: number; y: number }, i: number) =>
          i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)
        );
        g.closePath();
        g.strokePath();
      }
    }
    for (const render of this.geographicProvinceRenders) {
      const province = PROVINCES.find((item) => item.id === render.provinceId);
      if (!province) continue;
      const owner = state.provinceOwners[province.id] ?? province.owner;
      const selected = this.selectedId === province.id;
      const hovered = this.hoveredId === province.id;
      const terrainColors: Record<string, number> = { plains: 0x8eaa69, hills: 0xb49a64, mountains: 0x88847b, coast: 0x6e9eaa, river_delta: 0x72a77d };
      const tint = this.overlay === 'terrain'
        ? terrainColors[province.terrain]
        : this.overlay === 'order'
          ? ((value: number) => value >= 70 ? 0x4f8b55 : value >= 45 ? 0xc5a94d : 0xb85b49)(state.provinceAdministration?.[province.id]?.order ?? 50)
          : PALETTE.nation[owner as NationId] ?? 0x9a8d6e;
      const graphics = render.graphics;
      graphics.clear();
      graphics.fillStyle(tint, selected ? 0.48 : hovered ? 0.3 : 0.14);
      graphics.lineStyle(
        selected ? 3.5 : 1.25,
        selected ? PALETTE.selected : render.borderColor,
        selected ? 1 : this.layers.borders ? 0.9 : 0,
      );
      graphics.beginPath();
      render.points.forEach((point, index) => index === 0 ? graphics.moveTo(point.x, point.y) : graphics.lineTo(point.x, point.y));
      graphics.closePath();
      graphics.fillPath();
      graphics.strokePath();
    }
  }

  setOverlay(overlay: 'nation' | 'terrain' | 'order'): void {
    this.overlay = overlay;
    this.redrawProvinces();
  }

  setSelected(provinceId: string | null): void {
    this.selectedId = provinceId;
    this.redrawProvinces();
  }

  centerOn(provinceId: string): void {
    const province = PROVINCES.find((p) => p.id === provinceId);
    const anchor = GEO_ANCHORS.find((item) => item.id === provinceId);
    if (!province || !anchor) return;
    const point = projectGeoPoint(anchor.lon, anchor.lat);
    this.cameras.main.pan(point.x, point.y, 350, 'Sine.easeInOut');
  }
}
