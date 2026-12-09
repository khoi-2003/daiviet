import Phaser from 'phaser';
import { MAP_HEIGHT, MAP_WIDTH, MOUNTAINS, PROVINCES, PROVINCE_BY_ID, RIVERS, SEA_AREA } from '../data/nations';
import { PALETTE, NATION_LABEL } from '../theme';
import { PORTS_BY_PROVINCE, RESOURCES_BY_PROVINCE, SETTLEMENTS_BY_PROVINCE } from '../data/settlements';
import type { GameState, NationId, Province } from '../types';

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
}

interface EdgeRecord {
  a: { x: number; y: number };
  b: { x: number; y: number };
  owners: Set<NationId>;
  occurrences: number;
}

const WORLD_BOUNDS = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT };
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 3;
const TERRAIN_COLORS: Record<string, number> = {
  plains: 0xc7b777,
  hills: 0xa89b68,
  mountains: 0x817d69,
  coast: 0x7fa7a2,
  river_delta: 0x9caf78,
};

function polygonPoints(province: Province): Phaser.Geom.Point[] {
  return province.polygon.map(({ x, y }) => new Phaser.Geom.Point(x, y));
}

function edgeKey(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const first = `${a.x.toFixed(2)},${a.y.toFixed(2)}`;
  const second = `${b.x.toFixed(2)},${b.y.toFixed(2)}`;
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

export class StrategicMapScene extends Phaser.Scene {
  private cfg!: MapSceneConfig;
  private worldContainer!: Phaser.GameObjects.Container;
  private provinceRenders: ProvinceRender[] = [];
  private provinceShapes: Record<string, Phaser.GameObjects.Polygon> = {};
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private labelPool: Phaser.GameObjects.Text[] = [];
  private detailPool: { label: Phaser.GameObjects.Text; minZoom: number }[] = [];
  private settlementIconPool: Phaser.GameObjects.Text[] = [];
  private resourceIconPool: Phaser.GameObjects.Text[] = [];
  private portIconPool: Phaser.GameObjects.Text[] = [];
  private administrativeLabelPool: Phaser.GameObjects.Text[] = [];
  private realmLabelPool: Phaser.GameObjects.Text[] = [];
  private ownershipSignature = '';
  private terrainContainer: Phaser.GameObjects.Container | null = null;
  private borderGraphics: Phaser.GameObjects.Graphics | null = null;
  private nationalBorderGraphics: Phaser.GameObjects.Graphics | null = null;
  private paperTextureKey = 'parchment';
  private displayedYear = 1428;
  private mapReady = false;
  private cameraInitialized = false;
  private pendingProvinceClick: string | null = null;
  private dragState = { active: false, dragged: false, startX: 0, startY: 0, x: 0, y: 0 };
  private layers = {
    labels: true,
    borders: true,
    terrain: true,
    settlements: true,
    resources: true,
    ports: true,
  };
  private overlay: 'nation' | 'terrain' | 'order' = 'nation';

  constructor() {
    super('StrategicMap');
  }

  configure(cfg: MapSceneConfig): void {
    this.cfg = cfg;
  }

  init(cfg?: MapSceneConfig): void {
    if (cfg?.getState && cfg.callbacks) this.cfg = cfg;
    this.mapReady = false;
    this.cameraInitialized = false;
    this.provinceRenders = [];
    this.provinceShapes = {};
    this.selectedId = null;
    this.hoveredId = null;
    this.labelPool = [];
    this.detailPool = [];
    this.settlementIconPool = [];
    this.resourceIconPool = [];
    this.portIconPool = [];
    this.administrativeLabelPool = [];
    this.realmLabelPool = [];
    this.ownershipSignature = '';
    this.terrainContainer = null;
    this.borderGraphics = null;
    this.nationalBorderGraphics = null;
    this.displayedYear = this.cfg.getState().currentYear;
  }

  preload(): void {
    this.makeParchmentTexture();
  }

  private makeParchmentTexture(): void {
    if (this.textures.exists(this.paperTextureKey)) return;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#e9dfc7';
    ctx.fillRect(0, 0, size, size);
    for (let index = 0; index < 1600; index += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const alpha = Math.random() * 0.07;
      ctx.fillStyle = Math.random() > 0.45 ? `rgba(106,78,43,${alpha})` : `rgba(255,255,255,${alpha})`;
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    this.textures.addCanvas(this.paperTextureKey, canvas);
  }

  create(): void {
    this.worldContainer = this.add.container(0, 0);

    const paper = this.add.image(0, 0, this.paperTextureKey).setOrigin(0).setDisplaySize(MAP_WIDTH, MAP_HEIGHT);
    this.worldContainer.add(paper);

    const sea = this.add.graphics();
    sea.fillStyle(PALETTE.sea, 1);
    this.drawPath(sea, SEA_AREA.polygon);
    sea.fillPath();
    sea.lineStyle(2, PALETTE.seaDark, 0.9);
    sea.strokePath();
    this.worldContainer.add(sea);

    this.terrainContainer = this.add.container(0, 0).setDepth(1);
    this.worldContainer.add(this.terrainContainer);
    this.drawTerrainLayer(this.terrainContainer);

    for (const province of PROVINCES) {
      const graphics = this.add.graphics().setDepth(3);
      this.worldContainer.add(graphics);
      this.provinceRenders.push({ id: province.id, graphics });

      const shape = this.add.polygon(0, 0, polygonPoints(province), 0xffffff, 0.001).setOrigin(0);
      shape.setInteractive({ useHandCursor: true });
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
      this.worldContainer.add(shape);
      this.provinceShapes[province.id] = shape;
    }

    this.drawBorders();
    this.addProvinceLabels();
    this.refreshRealmLabels();
    this.addSettlementLabels();
    this.addSettlementMarkers();
    this.drawCompassRose();
    this.drawAdministrativeLabels();

    this.setupCamera();
    this.mapReady = true;
    this.redrawProvinces();
    this.setLayers(this.layers);
  }

  private drawPath(graphics: Phaser.GameObjects.Graphics, points: { x: number; y: number }[]): void {
    graphics.beginPath();
    points.forEach((point, index) => {
      if (index === 0) graphics.moveTo(point.x, point.y);
      else graphics.lineTo(point.x, point.y);
    });
    graphics.closePath();
  }

  private drawLine(graphics: Phaser.GameObjects.Graphics, points: { x: number; y: number }[]): void {
    graphics.beginPath();
    points.forEach((point, index) => {
      if (index === 0) graphics.moveTo(point.x, point.y);
      else graphics.lineTo(point.x, point.y);
    });
    graphics.strokePath();
  }

  private drawTerrainLayer(container: Phaser.GameObjects.Container): void {
    const graphics = this.add.graphics();
    for (const river of RIVERS) {
      graphics.lineStyle(river.width + 3, 0xe9dfc7, 0.72);
      this.drawLine(graphics, river.path);
      graphics.lineStyle(river.width, PALETTE.river, 0.9);
      this.drawLine(graphics, river.path);
      const labelPoint = river.path[Math.floor(river.path.length * 0.6)];
      const label = this.add.text(labelPoint.x + 8, labelPoint.y - 8, river.name, {
        fontFamily: 'Georgia, serif', fontSize: '11px', fontStyle: 'italic', color: '#315d68', stroke: '#e9dfc7', strokeThickness: 3,
      }).setDepth(4).setResolution(2);
      container.add(label);
      this.labelPool.push(label);
    }

    for (const range of MOUNTAINS) {
      graphics.lineStyle(11, 0x697254, 0.16);
      this.drawLine(graphics, range.path);
      graphics.lineStyle(2, 0x59664a, 0.55);
      this.drawLine(graphics, range.path);
      range.peaks.forEach((peak) => {
        graphics.fillStyle(0x687354, 0.76);
        graphics.fillTriangle(peak.x - 9, peak.y + 6, peak.x, peak.y - 10 - peak.height, peak.x + 9, peak.y + 6);
        graphics.fillStyle(0xe0d7bd, 0.85);
        graphics.fillTriangle(peak.x - 2, peak.y - 5, peak.x, peak.y - 10 - peak.height, peak.x + 2, peak.y - 5);
      });
      const labelPoint = range.path[Math.floor(range.path.length / 2)];
      const label = this.add.text(labelPoint.x, labelPoint.y + 17, range.name, {
        fontFamily: 'Georgia, serif', fontSize: '11px', fontStyle: 'italic', color: '#4b5740', stroke: '#e9dfc7', strokeThickness: 3,
      }).setDepth(4).setResolution(2);
      container.add(label);
      this.labelPool.push(label);
    }

    for (const province of PROVINCES) {
      if (province.terrain !== 'mountains' && province.terrain !== 'hills') continue;
      for (let index = 0; index < (province.terrain === 'mountains' ? 4 : 2); index += 1) {
        const x = province.center.x + (index - 1.5) * 16;
        const y = province.center.y + ((index % 2) - 0.5) * 14;
        graphics.fillStyle(0x58704c, 0.36);
        graphics.fillCircle(x, y, 4);
        graphics.fillTriangle(x - 7, y + 5, x, y - 7, x + 7, y + 5);
      }
    }
    container.add(graphics);
  }

  private drawBorders(): void {
    if (!this.borderGraphics) {
      this.borderGraphics = this.add.graphics().setDepth(5);
      this.nationalBorderGraphics = this.add.graphics().setDepth(6);
      this.worldContainer.add([this.borderGraphics, this.nationalBorderGraphics]);
    }

    const provinceGraphics = this.borderGraphics;
    const nationalGraphics = this.nationalBorderGraphics;
    if (!provinceGraphics || !nationalGraphics) return;
    provinceGraphics.clear();
    nationalGraphics.clear();

    const state = this.cfg.getState();
    const ownerOf = (province: Province): NationId => state.provinceOwners[province.id] ?? province.owner;
    const edges = new Map<string, EdgeRecord>();

    for (const province of PROVINCES) {
      const owner = ownerOf(province);
      for (let index = 0; index < province.polygon.length; index += 1) {
        const a = province.polygon[index];
        const b = province.polygon[(index + 1) % province.polygon.length];
        const key = edgeKey(a, b);
        const existing = edges.get(key);
        if (existing) {
          existing.owners.add(owner);
          existing.occurrences += 1;
        } else {
          edges.set(key, { a, b, owners: new Set([owner]), occurrences: 1 });
        }
      }
    }

    for (const edge of edges.values()) {
      // Recompute frontiers from live ownership so conquered provinces do not
      // keep the old national border styling.
      if (edge.occurrences === 1 || edge.owners.size > 1) {
        nationalGraphics.lineStyle(3.2, 0x3d3023, 0.92);
        this.drawLine(nationalGraphics, [edge.a, edge.b]);
      } else {
        provinceGraphics.lineStyle(1.25, 0x65533d, 0.68);
        this.drawLine(provinceGraphics, [edge.a, edge.b]);
      }
    }

    this.ownershipSignature = PROVINCES
      .map((province) => ownerOf(province))
      .join('|');
  }

  private addProvinceLabels(): void {
    for (const province of PROVINCES) {
      const label = this.add.text(province.center.x, province.center.y, province.name, {
        fontFamily: 'Georgia, serif', fontSize: province.isCapital ? '16px' : '12px', fontStyle: province.isCapital ? 'bold' : 'normal',
        color: '#382b20', align: 'center', wordWrap: { width: 120 }, stroke: '#e9dfc7', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(8).setResolution(2);
      this.worldContainer.add(label);
      this.labelPool.push(label);
    }
  }

  private refreshRealmLabels(): void {
    this.realmLabelPool.forEach((label) => label.destroy());
    this.realmLabelPool = [];

    const state = this.cfg.getState();
    const groups = new Map<NationId, Province[]>();
    for (const province of PROVINCES) {
      // Ignore off-canvas locator records such as Beijing: they exist for
      // diplomacy/AI, not as a visible map region.
      const { x, y } = province.center;
      if (x < 0 || y < 0 || x > MAP_WIDTH || y > MAP_HEIGHT) continue;
      const owner = state.provinceOwners[province.id] ?? province.owner;
      const list = groups.get(owner) ?? [];
      list.push(province);
      groups.set(owner, list);
    }

    for (const [nation, provinces] of groups) {
      const center = provinces.reduce(
        (sum, province) => ({ x: sum.x + province.center.x, y: sum.y + province.center.y }),
        { x: 0, y: 0 },
      );
      center.x /= provinces.length;
      center.y /= provinces.length;
      const label = this.add.text(center.x, center.y - 42, NATION_LABEL[nation], {
        fontFamily: 'Georgia, serif',
        fontSize: nation === 'minh' ? '20px' : '18px',
        fontStyle: 'bold',
        color: '#f7ecd0',
        backgroundColor: '#344638dd',
        padding: { x: 7, y: 4 },
        stroke: '#18251e',
        strokeThickness: 3,
      }).setOrigin(0.5).setDepth(9).setResolution(2);
      this.worldContainer.add(label);
      this.realmLabelPool.push(label);
    }

    const seaLabel = this.add.text(MAP_WIDTH * 0.84, MAP_HEIGHT * 0.55, 'BIỂN ĐÔNG', {
      fontFamily: 'Georgia, serif',
      fontSize: '22px',
      fontStyle: 'italic',
      color: '#e3eee5',
      stroke: '#527783',
      strokeThickness: 3,
    }).setOrigin(0.5).setAngle(-8).setDepth(2).setResolution(2);
    this.worldContainer.add(seaLabel);
    this.realmLabelPool.push(seaLabel);
    this.realmLabelPool.forEach((label) => label.setVisible(this.layers.labels));
  }

  private addSettlementLabels(): void {
    for (const province of PROVINCES) {
      const settlements = SETTLEMENTS_BY_PROVINCE[province.id] ?? [];
      settlements.forEach((settlement, index) => {
        const label = this.add.text(province.center.x + (index % 2 ? 28 : -28), province.center.y + 28 + Math.floor(index / 2) * 12, settlement.name, {
          fontFamily: 'Arial, Tahoma, sans-serif', fontSize: settlement.kind === 'citadel' ? '10px' : '8px',
          color: '#5b321e', backgroundColor: '#e9dfc7dd', padding: { x: 2, y: 1 }, align: 'center', wordWrap: { width: 96 },
        }).setOrigin(0.5).setDepth(8).setResolution(2);
        this.worldContainer.add(label);
        this.detailPool.push({ label, minZoom: settlement.kind === 'citadel' ? 0.85 : 1.3 });
      });
    }
  }

  private addSettlementMarkers(): void {
    for (const province of PROVINCES) {
      const settlements = SETTLEMENTS_BY_PROVINCE[province.id] ?? [];
      settlements.forEach((settlement, index) => {
        const icon = settlement.kind === 'citadel' ? (province.isCapital ? '♛' : '⌂') : settlement.kind === 'fortified-town' ? '◆' : settlement.kind === 'market-town' ? '◆' : '·';
        const marker = this.add.text(province.center.x + (index % 2 ? 18 : -18), province.center.y - 17, icon, {
          fontFamily: 'Georgia, serif', fontSize: province.isCapital ? '17px' : '13px', color: '#793b25', stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(9).setResolution(2);
        this.worldContainer.add(marker);
        this.settlementIconPool.push(marker);
      });

      (RESOURCES_BY_PROVINCE[province.id] ?? []).forEach((resource, index) => {
        const marker = this.add.text(province.center.x + 35 + (index % 2) * 12, province.center.y - 12 + Math.floor(index / 2) * 13, resource.kind === 'forest' ? '♣' : resource.kind === 'mineral' ? '◆' : resource.kind === 'fisheries' ? '≈' : '✦', {
          fontFamily: 'Georgia, serif', fontSize: '12px', color: '#526d45', stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(9).setResolution(2);
        this.worldContainer.add(marker);
        this.resourceIconPool.push(marker);
      });

      if (PORTS_BY_PROVINCE[province.id]) {
        const marker = this.add.text(province.center.x - 35, province.center.y - 12, '⚓', {
          fontFamily: 'Arial, sans-serif', fontSize: '14px', color: '#315d68', stroke: '#f7efd9', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(9).setResolution(2);
        this.worldContainer.add(marker);
        this.portIconPool.push(marker);
      }
    }
  }

  private drawCompassRose(): void {
    const x = MAP_WIDTH - 70;
    const y = 70;
    const graphics = this.add.graphics().setDepth(10);
    graphics.lineStyle(2, PALETTE.ink, 0.75);
    graphics.lineBetween(x, y - 28, x, y + 28);
    graphics.lineBetween(x - 28, y, x + 28, y);
    graphics.fillStyle(PALETTE.ink, 0.8);
    graphics.fillTriangle(x, y - 38, x - 8, y, x + 8, y);
    const label = this.add.text(x, y - 52, 'B', { fontFamily: 'Georgia, serif', fontSize: '18px', color: '#4a3826' }).setOrigin(0.5).setDepth(10);
    this.worldContainer.add([graphics, label]);
  }

  private drawAdministrativeLabels(): void {
    const labels = this.displayedYear < 1466
      ? [{ name: 'ĐÔNG ĐẠO', x: 680, y: 470 }, { name: 'BẮC ĐẠO', x: 470, y: 240 }, { name: 'TÂY ĐẠO', x: 250, y: 600 }, { name: 'NAM ĐẠO', x: 500, y: 640 }, { name: 'HẢI TÂY ĐẠO', x: 520, y: 830 }]
      : [{ name: this.displayedYear >= 1471 ? '13 ĐẠO THỪA TUYÊN' : '12 ĐẠO THỪA TUYÊN', x: 510, y: 580 }];
    for (const item of labels) {
      const label = this.add.text(item.x, item.y, item.name, {
        fontFamily: 'Arial, Tahoma, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#f8edcf', backgroundColor: '#344638bb', padding: { x: 5, y: 3 }, stroke: '#17251e', strokeThickness: 2,
      }).setOrigin(0.5).setDepth(7).setResolution(2);
      this.worldContainer.add(label);
      this.administrativeLabelPool.push(label);
    }
  }

  private setupCamera(): void {
    const camera = this.cameras.main;
    camera.setBackgroundColor('#e9dfc7');
    camera.setBounds(WORLD_BOUNDS.x, WORLD_BOUNDS.y, WORLD_BOUNDS.width, WORLD_BOUNDS.height);
    this.fitWorldToViewport();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitWorldToViewport, this);

    this.input.on('wheel', (_pointer: unknown, _objects: unknown, _dx: number, dy: number) => {
      const pointer = this.input.activePointer;
      const before = camera.getWorldPoint(pointer.x, pointer.y);
      const nextZoom = Phaser.Math.Clamp(camera.zoom - dy * 0.0015, MIN_ZOOM, MAX_ZOOM);
      camera.setZoom(nextZoom);
      const after = camera.getWorldPoint(pointer.x, pointer.y);
      camera.scrollX += before.x - after.x;
      camera.scrollY += before.y - after.y;
      this.refreshDetail(nextZoom);
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown() && !pointer.middleButtonDown()) return;
      this.dragState = { active: true, dragged: false, startX: pointer.x, startY: pointer.y, x: pointer.x, y: pointer.y };
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragState.active || !pointer.isDown) return;
      const distance = Phaser.Math.Distance.Between(this.dragState.startX, this.dragState.startY, pointer.x, pointer.y);
      if (!this.dragState.dragged && distance < 6) return;
      this.dragState.dragged = true;
      camera.scrollX -= (pointer.x - this.dragState.x) / camera.zoom;
      camera.scrollY -= (pointer.y - this.dragState.y) / camera.zoom;
      this.dragState.x = pointer.x;
      this.dragState.y = pointer.y;
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.pendingProvinceClick && !this.dragState.dragged && pointer.leftButtonReleased()) this.cfg.callbacks.onProvinceClick(this.pendingProvinceClick);
      this.pendingProvinceClick = null;
      this.dragState.active = false;
    });
    this.input.on('pointerupoutside', () => {
      this.pendingProvinceClick = null;
      this.dragState.active = false;
    });
  }

  private fitWorldToViewport = (): void => {
    const camera = this.cameras.main;
    const width = Math.max(1, this.scale.width);
    const height = Math.max(1, this.scale.height);
    if (!this.cameraInitialized) {
      const fit = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT);
      camera.setZoom(Math.max(MIN_ZOOM, Math.min(fit, 1.2)));
      camera.centerOn(MAP_WIDTH / 2, MAP_HEIGHT / 2);
      this.cameraInitialized = true;
    }
    this.refreshDetail(camera.zoom);
  };

  private refreshDetail(zoom: number): void {
    this.labelPool.forEach((label) => label.setVisible(this.layers.labels));
    this.realmLabelPool.forEach((label) => label.setVisible(this.layers.labels));
    this.administrativeLabelPool.forEach((label) => label.setVisible(this.layers.labels));
    this.detailPool.forEach(({ label, minZoom }) => label.setVisible(this.layers.labels && zoom >= minZoom));
    this.settlementIconPool.forEach((icon) => icon.setVisible(this.layers.settlements && zoom >= 0.55));
    this.resourceIconPool.forEach((icon) => icon.setVisible(this.layers.resources && zoom >= 0.72));
    this.portIconPool.forEach((icon) => icon.setVisible(this.layers.ports && zoom >= 0.62));
  }

  /** Refresh dynamic ownership/order overlays after the React game state changes. */
  refreshState(): void {
    if (!this.mapReady) return;
    this.redrawProvinces();
    const state = this.cfg.getState();
    const signature = PROVINCES
      .map((province) => state.provinceOwners[province.id] ?? province.owner)
      .join('|');
    if (signature !== this.ownershipSignature) {
      this.drawBorders();
      this.refreshRealmLabels();
    }
  }

  redrawProvinces(): void {
    if (!this.cfg?.getState) return;
    const state = this.cfg.getState();
    for (const render of this.provinceRenders) {
      const province = PROVINCE_BY_ID[render.id];
      if (!province) continue;
      const owner = state.provinceOwners[province.id] ?? province.owner;
      const adminOrder = state.provinceAdministration?.[province.id]?.order ?? 50;
      const color = this.overlay === 'terrain'
        ? TERRAIN_COLORS[province.terrain]
        : this.overlay === 'order'
          ? adminOrder >= 70 ? 0x608c59 : adminOrder >= 45 ? 0xb4974b : 0xb35a48
          : PALETTE.nation[owner];
      const selected = this.selectedId === province.id;
      const hovered = this.hoveredId === province.id;
      const graphics = render.graphics;
      graphics.clear();
      graphics.fillStyle(color, selected ? 0.68 : hovered ? 0.5 : 0.38);
      this.drawPath(graphics, province.polygon);
      graphics.fillPath();
      if (selected) {
        graphics.lineStyle(4, PALETTE.selected, 1);
        this.drawPath(graphics, province.polygon);
        graphics.strokePath();
      }
    }
  }

  setCurrentYear(year: number): void {
    if (year === this.displayedYear) return;
    this.displayedYear = year;
    this.administrativeLabelPool.forEach((label) => label.destroy());
    this.administrativeLabelPool = [];
    if (this.mapReady) this.drawAdministrativeLabels();
  }

  setLayers(next: Partial<typeof this.layers>): void {
    this.layers = { ...this.layers, ...next };
    if (!this.mapReady) return;
    this.refreshDetail(this.cameras.main.zoom);
    this.borderGraphics?.setVisible(this.layers.borders);
    this.nationalBorderGraphics?.setVisible(this.layers.borders);
    this.terrainContainer?.setVisible(this.layers.terrain);
    this.redrawProvinces();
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
    const province = PROVINCE_BY_ID[provinceId];
    if (province && this.mapReady) this.cameras.main.pan(province.center.x, province.center.y, 350, 'Sine.easeInOut');
  }
}
