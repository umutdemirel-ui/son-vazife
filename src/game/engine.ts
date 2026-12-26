import { armSwing, createWorkHands } from './handRig';
import { createHorrorFigures, createJumpscareFace, disposeHorrorFigures } from './horrorFigures';
import { requiredWashTool, washInstruction, type WashPerson, type WashTool } from './washing';
import {newScrub,scrubStroke,SCRUB_STROKES,type ScrubProgress} from './scrubbing';
import {newRitual,interactRitual,ritualObjective,workProblem,leaveUnwatched,type RitualState as FuneralDutyState} from './funeralDuty';
import { atmosphereTargets } from './atmosphere';
import { positionSunLight } from './sunLight';
import { insideHome } from './homes';
import { migrateOldHomePosition, migrateOutpostPosition, migrateClinicPosition, migrateMuhtarPosition } from './homeMigration';
import { atEscapePoint, isEvening, survivalDay, SECONDS_PER_DAY } from './survival';
import {
  FIELD_NOTES,
  nightStealthPrompt,
  correctPage,
  nightPageFor,
  isNightId,
  nextNightPage,
  nightAct,
  NIGHT_TITLES,
  PAGES,
  type NightId,
} from './nightWatch';
import { CLINIC, MUHTAR, districtAt, insideOutpost, OUTPOSTS, OUTPOST_IDS, VALLEY, type Outpost } from './valley';
import { NightPatrol } from './nightPatrol';
import * as THREE from 'three';
import { HorrorAudioEngine } from './audio';
import {
  AUTOPSY_ANOMALY_LAYER,
  AUTOPSY_DIAGNOSIS,
  AUTOPSY_LAYER,
  createInitialAutopsyCases,
} from './autopsy';
import { WorkshopAssets } from './workshopAssets';
import { VertexLight } from './vertexLight';
import {
  deviceClass,
  adaptiveTier,
  capTier,
  startingTier,
  allocationFor,
  rasterRatio,
  SoftwareRasterBudget,
  type RenderTier,
} from './quality';
import { DreadLevelListener, SpatialDreadTrigger } from './dreadListener';
import { createHandCandle, createCopperEwerAndSoap, HandCandleRefs } from './models';
import { filterDialogueOptions, updateNpcActorPatrol, VILLAGE_NPCS } from './npcs';
import type { PostProcessingRig } from './postprocessing';
import { getAutoSaveSummary, readAutoSave, SaveGamePayload, writeAutoSave } from './saveSystem';
import { exteriorFloorAt, groundHeightAt } from './terrain';
import { DELIVERY_FILES, validDelivery } from './registry';
import { readControls, readMuted, storeControls, storeMuted } from './preferences';
import { loadVillageTextures, VillageTextures } from './textures';
import {
  ActiveDialogueState,
  AutopsyCameraAngle,
  AutopsyCaseId,
  AutopsyCaseState,
  AutopsyTool,
  AutopsyZoneId,
  ClueDocument,
  ControlSettings,
  DEFAULT_CONTROL_SETTINGS,
  DistrictId,
  FolkloreRule,
  GameAct,
  GameHudState,
  GameScreen,
  GlossaryCategory,
  GlossaryEntry,
  INITIAL_CLUES,
  INITIAL_GLOSSARY_ENTRIES,
  INITIAL_INVENTORY,
  INITIAL_RULES,
  InventoryItem,
  NpcId,
  PlayerGlossaryNote,
  SaveSummary,
} from './types';
import { pushOutsideBox } from './collision';
import { buildVillageWorld, VirtualPointLight, WorldHandles } from './world';

// Module-scope reusable math objects (Zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _centerNdc = new THREE.Vector2(0, 0);
const _pointerNdc = new THREE.Vector2(0, 0);
const _morgueWindowPos = new THREE.Vector3();
const _whisperBaseEmissive = new THREE.Color(0x1a2634);
const _whisperAnomalyEmissive = new THREE.Color(0x3b6678);
const _autopsyCamPos = new THREE.Vector3();
const _autopsyLookPos = new THREE.Vector3();

const _duskFog = new THREE.Color(0x59656c);
const _nightFog = new THREE.Color(0x263137);
const _weatherFog = new THREE.Color(0x404c51);
const _dayKey = new THREE.Color(0xe6c9ac);
const _nightKey = new THREE.Color(0x8da6ba);
const _atmosphereColor = new THREE.Color();

const PLAYER_EYE_HEIGHT = 1.66;
const PLAYER_RADIUS = 0.42;

export const SPATIAL_DREAD_TRIGGERS: SpatialDreadTrigger[] = [
  {
    id: 'gasilhane_hall',
    zoneName: 'Gasilhane (Gusül Odası)',
    centerX: -10.5,
    centerZ: 6.0,
    radius: 4.5,
    bounds: { minX: -13.9, maxX: -7.1, minZ: 2.8, maxZ: 9.2 },
    dreadThreshold: 70,
    minStationarySec: 1.8,
    cooldownSec: 18,
    hallucinations: ['whisper', 'floorboard_creak'],
    captions: {
      whisper: [
        'Gasilhanenin soğuk duvarlarından fısıltılar yükseliyor...',
        'Mermer taşın arkasından kısık bir nefes duyuldu...',
      ],
      floorboard_creak: ['Tavandaki eski ahşap kirişler ağır bir yükle inledi...'],
    },
  },
  {
    id: 'abandoned_house_floor',
    zoneName: 'Eski Köy Evi',
    centerX: -10.8,
    centerZ: -10.5,
    radius: 4.0,
    bounds: { minX: -13.8, maxX: -7.8, minZ: -13.3, maxZ: -7.7 },
    dreadThreshold: 70,
    minStationarySec: 1.5,
    cooldownSec: 16,
    hallucinations: ['floorboard_creak', 'whisper'],
    captions: {
      floorboard_creak: [
        'Çürümüş döşeme tahtaları sanki birinin ağırlığıyla gıcırdadı...',
        'Arka köşedeki bir tahta kendi kendine esnedi...',
      ],
      whisper: ['Karanlık odanın köşesinden boğuk bir fısıltı yükseldi...'],
    },
  },
  {
    id: 'muhtar_office_boards',
    zoneName: 'Muhtarlık Odası',
    centerX: MUHTAR.x,
    centerZ: MUHTAR.z,
    radius: 4.2,
    bounds: { minX: MUHTAR.x - 3.2, maxX: MUHTAR.x + 3.2, minZ: MUHTAR.z - 3, maxZ: MUHTAR.z + 3 },
    dreadThreshold: 70,
    minStationarySec: 1.8,
    cooldownSec: 18,
    hallucinations: ['floorboard_creak', 'whisper'],
    captions: {
      floorboard_creak: ['Arka odanın ahşap tabanı yavaşça gıcırdadı...'],
      whisper: ['Dolabın ardından adını fısıldayan bir ses duydun...'],
    },
  },
  {
    id: 'clinic_morgue_room',
    zoneName: 'Sağlık Ocağı',
    centerX: CLINIC.x,
    centerZ: CLINIC.z,
    radius: 4.6,
    bounds: { minX: CLINIC.x - 3.7, maxX: CLINIC.x + 3.7, minZ: CLINIC.z - 3.3, maxZ: CLINIC.z + 3.3 },
    dreadThreshold: 70,
    minStationarySec: 1.8,
    cooldownSec: 19,
    hallucinations: ['whisper'],
    captions: {
      whisper: [
        'Ecza dolaplarının ardından kesik bir fısıltı duydun...',
        'Koridorda sanki biri adını sayıkladı...',
      ],
    },
  },
  {
    id: 'watermill_timber_loft',
    zoneName: 'Eski Su Değirmeni',
    centerX: -36.0,
    centerZ: 8.0,
    radius: 4.2,
    bounds: { minX: -39.1, maxX: -32.9, minZ: 5.1, maxZ: 10.9 },
    dreadThreshold: 70,
    minStationarySec: 1.4,
    cooldownSec: 16,
    hallucinations: ['floorboard_creak', 'whisper'],
    captions: {
      floorboard_creak: ['Çark uğultusunun altında tahta kirişler inledi...'],
      whisper: ['Su sesinin içine karışan soğuk bir fısıltı duydun...'],
    },
  },
  {
    id: 'cemetery_stone_crypt',
    zoneName: 'Mezarlık Taş Mahzen',
    centerX: -32.4,
    centerZ: -39.2,
    radius: 7.5,
    dreadThreshold: 70,
    minStationarySec: 1.6,
    cooldownSec: 20,
    hallucinations: ['whisper'],
    captions: {
      whisper: [
        'Taş mahzenin nemli havasından adını fısıldayan bir ses geldi...',
        'Mezar taşlarının arasından boğuk bir fısıltı yükseldi...',
      ],
    },
  },
  {
    id: 'creek_bridge_planks',
    zoneName: 'Dere Köprüsü',
    centerX: -24.0,
    centerZ: 8.0,
    radius: 3.8,
    bounds: { minX: -27.4, maxX: -20.6, minZ: 6.4, maxZ: 9.6 },
    dreadThreshold: 70,
    minStationarySec: 1.4,
    cooldownSec: 17,
    hallucinations: ['floorboard_creak'],
    captions: {
      floorboard_creak: ['Köprü kalasları tam arkanda ağır bir adımla gıcırdadı...'],
    },
  },
];

export class SonVazifeEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: GameHudState) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: VillageTextures;
  private assets = new WorkshopAssets();
  private vertexLight = new VertexLight();
  private usingVertexLight = false;
  private effectsPending = false;
  private effectsFailed = false;
  private world!: WorldHandles;
  private handCandle!: HandCandleRefs;
  private postProcessing: PostProcessingRig | null = null;
  private audio = new HorrorAudioEngine();

  private isSoftwareGl = false;
  private softwareBudget = new SoftwareRasterBudget();
  private isContextLost = false;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private frameId = 0;
  private softwareFence: WebGLSync | null = null;
  private disposed = false;
  private elapsedTime = 0;

  // Asset Loading & Auto-save UI state
  private assetLoadPercent = 0;
  private assetsReady = false;
  private hasSavedGame = false;
  private saveSummary: SaveSummary | null = null;
  private saveNoticeText: string | null = null;
  private saveNoticeTimeout = 0;

  // Player state & refined controls
  private playerPos = new THREE.Vector3(0, 0, 23.0);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = -0.04;
  private targetYaw = 0;
  private targetPitch = -0.04;
  private cameraRoll = 0;
  private headBobPhase = 0;
  private stamina = 100;
  private staminaExhausted = false;
  private crouchToggled = false;
  private isCrouching = false;
  private isSprinting = false;
  private isZooming = false;
  private rightMouseDown = false;
  private keys: Record<string, boolean> = {};
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerLocked = false;
  private hasLooked = false;
  private lastPointerLockExitTime = -2000;
  private controlSettings: ControlSettings = { ...DEFAULT_CONTROL_SETTINGS };

  // Game Progression State
  private screen: GameScreen = 'title';
  private act: GameAct = 1;
  private inventory: InventoryItem[] = [];
  private rules: FolkloreRule[] = [];
  private clues: ClueDocument[] = [];
  private glossaryEntries: GlossaryEntry[] = [];
  private playerGlossaryNotes: PlayerGlossaryNote[] = [];
  private discoveredDistricts = new Set<DistrictId>(['square']);
  private trustScore = 50;

  // Doors & Shutters
  private gasilDoorOpen = false;
  private gasilDoorAngle = 0;
  private muhtarDoorOpen = false;
  private muhtarDoorAngle = 0;
  private abandonedDoorOpen = false;
  private abandonedDoorAngle = 0;
  private clinicDoorOpen = false;
  private clinicDoorAngle = 0;
  private millDoorOpen = false;
  private millDoorAngle = 0;
  private mosqueDoorOpen = false;
  private cryptDoorOpen = false;
  private cryptDoorAngle = 0;
  private shutterClosed = false;
  private shutterAngle = Math.PI * 0.62;

  private candleLit = false;
  private candleOil = 100;
  private vigilLit = false;
  private vigilTimer = 180;
  private dreadLevel = 8; // 0..100
  private creatureSoundCooldown = 0;
  private dangerProximity = 0; // 0..1
  private violations = 0;

  // Optional profession progression is separate from the original case checkpoints.
  private funeralDuty: FuneralDutyState|null = null;
  private dutyWork: {stage:number;progress:ScrubProgress;seconds:number}|null = null;

  // Ritual flags
  private stepPrepDone = false;
  private stepWashDone = false;
  private washStage = 0;
  private manualWash: {id:string;stage:number;progress:ScrubProgress;seconds:number}|null = null;
  private finishingManualWash = false;
  private rinseStage = 0;
  private washingHand!: THREE.Group;
  private washAnim = 0;
  private washTools!: Record<'cloth' | 'soap' | 'bucket' | 'ewer' | 'camphor' | 'shroud', THREE.Group>;
  private heldWashTool: WashTool = 'empty';
  private soapAppliedFor: WashPerson | null = null;
  private extraWashes = { mahmut: 0, yolcu: 0 };
  private scareFigure: THREE.Object3D | null = null;
  private readonly horrorFigures = createHorrorFigures();
  private readonly scareFace = createJumpscareFace();
  private scareTime = 0;
  private scareFatal = false;
  private nextScareTime = 45 + Math.random() * 45;
  private dirtyBasinReady = false;
  private dirtyBasinDrained = false;
  private gasilBulbOut = false;
  private stepFinalCamphorDone = false;
  private stepDryDone = false;
  private stepShroudDone = false;
  private bodyTransport: 'slab' | 'carried' | 'delivered' = 'slab';
  private initialBody: 'bed' | 'carried' | 'slab' = 'bed';
  private bodyRisen = false;

  // Autopsy Workbench State
  private autopsyCases: Record<AutopsyCaseId, AutopsyCaseState> = createInitialAutopsyCases();
  private registryCaseId: AutopsyCaseId | null = null;
  private activeAutopsyCaseId: AutopsyCaseId | null = null;
  private activeAutopsyTool: AutopsyTool = 'magnifier';
  private activeAutopsyCameraAngle: AutopsyCameraAngle = 'overview';
  private hoveredAutopsyZone: AutopsyZoneId | null = null;
  private hoveredAutopsyAnomalyId: string | null = null;
  private cameraFlashAlpha = 0;
  private autopsyPanOffset = { x: 0, y: 0 };
  private autopsyCamPos = new THREE.Vector3();
  private autopsyLookTarget = new THREE.Vector3();
  private snapshotCanvas: HTMLCanvasElement | null = null;

  // Dynamic Adaptive FPS & Quality Controller
  private resolvedQualityTier: RenderTier = 'medium';
  private emaFrameMs = 16.7;
  private qualityEvalTimer = 0;
  private fastWindows = 0;
  private autoCeiling: RenderTier = 'high';
  private shadowFrameCounter = 0;
  private shadowRefreshStride = 3;
  private lightCullDistSq = 21 * 21;
  private maxPoolLights = 4;
  private lastAppliedQualityKey = '';

  // Modular Dread Listener & Zero-GC Loop Caches
  private dreadListener = new DreadLevelListener();
  private hallucinationPulse = 0;
  private lastHallucinationCaptionTime = -20;
  private raycastTimer = 0;
  private npcKeys: NpcId[] = [];
  private _rayHits: THREE.Intersection[] = [];
  private _topLights: Array<VirtualPointLight | null> = [null, null, null, null];
  private _topDistSq: number[] = [Infinity, Infinity, Infinity, Infinity];

  // Dialogue State
  private activeDialogueNpcId: NpcId | null = null;
  private activeDialogueNodeId: string | null = null;

  // Anomaly & Horror Director
  private windowAnomalyActive = false;
  private windowStareTimer = 0;
  private windowAnomalyResolved = false;
  private nextWindowWhisperTime = 4;
  private windowWhisperFxTimer = 0;
  private windowWhisperFxDuration = 1.6;
  private windowWhisperVariant = 0;
  private windowWhisperNextCaptionTime = 0;
  private leftGasilWithoutVigilFlagged = false;
  private stormFlashIntensity = 0;
  private nextThunderTime = 14;
  private readonly karaPatrol = new NightPatrol(0);
  private readonly mistPatrol = new NightPatrol(1);
  private nightPage: NightId | null = null;
  private puzzleSeed = 0;
  private finalCall: 'report' | 'farewell' | undefined;
  private karaCatchCooldown = 0;
  private caughtCount = 0;
  private survivalSeconds = 0;
  private storyEventsSeen = new Set<string>();
  private survivalSaveClock = 0;
  private endingReason = '';

  // UI Sync
  private isNotebookOpen = false;
  private captionText: string | null = null;
  private captionTimeout = 0;
  private activeInteractId: string | null = null;
  private activeInteractLabel: string | null = null;
  private lastHudPush = 0;

  constructor(container: HTMLElement, onHudUpdate: (hud: GameHudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.setupDreadListener();
    this.controlSettings = readControls();
    this.audio.setMuted(readMuted());
    this.refreshSaveMeta();
    this.resetStoryState();
    this.initThree();
    this.bindEvents();
    this.startLoop();
  }

  private setupDreadListener(): void {
    const traces: SpatialDreadTrigger[] = (['school', 'station', 'exchange'] as const).map((id, i) => {
      const b = OUTPOSTS[id];
      return {
        id: `outer_${id}`,
        zoneName: b.name,
        centerX: b.x,
        centerZ: b.z,
        radius: b.w / 2,
        bounds: { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 },
        hallucinations: i === 0 ? ['floorboard_creak'] : ['whisper'],
        dreadThreshold: 45,
        minStationarySec: 2.5,
        cooldownSec: 26,
        captions:
          i === 0
            ? {
                floorboard_creak: ['Arka sıradan bir sandalye çekildi. Sınıfta senden başka kimse yok.'],
              }
            : {
                whisper: [
                  i === 1
                    ? 'Hat boş. Yine de hoparlörden bir sonraki yolcunun adı okunuyor.'
                    : 'Sökülmüş abone kordonundan bir kadın “buradayım” dedi.',
                ],
              },
      };
    });
    this.dreadListener.registerTriggers([...SPATIAL_DREAD_TRIGGERS, ...traces]);
    this.dreadListener.subscribe((event) => {
      if (event.type === 'whisper') {
        this.audio.playWhisper(0.85);
        if (event.triggerId === 'gasilhane_hall') this.unlockGlossaryEntry('anom_window');
      } else {
        this.audio.playFloorboardCreak(0.95);
      }

      this.hallucinationPulse = 0.24;

      if (!this.captionText && this.elapsedTime - this.lastHallucinationCaptionTime >= 14) {
        this.lastHallucinationCaptionTime = this.elapsedTime;
        const hint =
          event.caption ??
          (event.type === 'whisper'
            ? 'Karanlığın içinden boğuk bir fısıltı yükseldi...'
            : 'Altındaki ahşap döşeme ansızın gıcırdadı...');
        this.showCaption(hint, 3.6);
      }
    });
  }

  private refreshSaveMeta(): void {
    this.saveSummary = getAutoSaveSummary();
    this.hasSavedGame = this.saveSummary !== null;
  }

  public updateControlSettings(patch: Partial<ControlSettings>): void {
    this.controlSettings = {
      ...this.controlSettings,
      ...patch,
    };
    if (!this.controlSettings.crouchToggle) {
      this.crouchToggled = false;
    }
    storeControls(this.controlSettings);
    this.syncQualityTierFromSettings();
    this.pushHudState(true);
  }

  private syncQualityTierFromSettings(): void {
    if (this.isSoftwareGl) {
      this.applyGraphicsQuality('minimum');
      return;
    }
    const preset = this.controlSettings.graphicsQuality;
    if (preset === 'auto') {
      this.qualityEvalTimer = 0;
      this.applyGraphicsQuality(capTier(this.resolvedQualityTier, this.autoCeiling));
    } else {
      this.applyGraphicsQuality(preset);
    }
  }

  private applyGraphicsQuality(tier: RenderTier): void {
    if (!this.renderer || !this.container) return;
    const effectiveTier = this.isSoftwareGl ? 'minimum' : tier;
    const minimal = effectiveTier === 'minimum',
      effects = effectiveTier === 'medium' || effectiveTier === 'high';
    this.resolvedQualityTier = effectiveTier;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const nativeDpr = window.devicePixelRatio || 1;
    const targetDpr = rasterRatio(
      effectiveTier,
      width,
      height,
      nativeDpr,
      this.isSoftwareGl,
      this.softwareBudget.side,
    );
    // Allocate the offscreen pipeline only when it will be used. Free it on a downshift.
    if (effects && !this.postProcessing && !this.effectsPending && !this.effectsFailed) {
      this.effectsPending = true;
      void import('./postprocessing')
        .then(({ createPostProcessing, createRoomLight }) => {
          if (this.disposed || !['medium', 'high'].includes(this.resolvedQualityTier)) return;
          this.envTarget = createRoomLight(this.renderer);
          this.scene.environment = this.envTarget.texture;
          this.scene.environmentIntensity = 0.16;
          this.postProcessing = createPostProcessing(
            this.renderer,
            this.scene,
            this.camera,
            this.container.clientWidth,
            this.container.clientHeight,
          );
          this.lastAppliedQualityKey = '';
          this.applyGraphicsQuality(this.resolvedQualityTier);
        })
        .catch(() => {
          this.effectsFailed = true;
          this.scene.environment = null;
          this.envTarget?.dispose();
          this.envTarget = null;
        })
        .finally(() => {
          this.effectsPending = false;
        });
    } else if (!effects && this.postProcessing) {
      this.scene.environment = null;
      this.envTarget?.dispose();
      this.envTarget = null;
      this.postProcessing.dispose();
      this.postProcessing = null;
    }
    if (minimal !== this.usingVertexLight) {
      this.usingVertexLight = minimal;
      if (minimal) this.vertexLight.include(this.scene);
      else this.vertexLight.restore();
    }
    const key = `${effectiveTier}:${targetDpr.toFixed(2)}:${width}x${height}`;
    if (key !== this.lastAppliedQualityKey) {
      this.lastAppliedQualityKey = key;
      this.renderer.setPixelRatio(targetDpr);
      this.renderer.setSize(width, height);
      this.postProcessing?.setSize(width, height, targetDpr);
    }

    if (this.camera) {
      const targetFar =
        effectiveTier === 'high' ? 165 : effectiveTier === 'medium' ? 125 : minimal ? 48 : 86;
      if (this.camera.far !== targetFar) {
        this.camera.far = targetFar;
        this.camera.updateProjectionMatrix();
      }
    }

    if (this.world) {
      this.world.horizon.scale.setScalar(minimal ? 0.64 : 1);
      this.world.rainGeo.setDrawRange(
        0,
        effectiveTier === 'high' ? 1450 : effectiveTier === 'medium' ? 750 : minimal ? 96 : 320,
      );
      for (let i = 0; i < this.world.mistSprites.length; i++) {
        this.world.mistSprites[i].visible = !minimal && (effects || i % 2 === 0);
      }
    }

    this.postProcessing?.setBloomEnabled(!this.isSoftwareGl && effectiveTier === 'high');

    const shadowsOn = effects;
    if (this.renderer.shadowMap.enabled !== shadowsOn) {
      this.renderer.shadowMap.enabled = shadowsOn;
      if (shadowsOn) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    if (shadowsOn && this.world) {
      const targetShadowRes = effectiveTier === 'high' ? 1024 : 512;
      const sunShadow = this.world.sunKeyLight.shadow;
      if (sunShadow.mapSize.width !== targetShadowRes) {
        sunShadow.mapSize.set(targetShadowRes, targetShadowRes);
        sunShadow.map?.dispose();
        sunShadow.map = null;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.shadowRefreshStride = effectiveTier === 'high' ? 3 : effectiveTier === 'medium' ? 6 : 0;
    this.maxPoolLights = minimal ? 1 : effectiveTier === 'low' ? 2 : 4;
    if (this.world)
      this.world.worldLightPool.forEach((light, i) => {
        light.visible = i < this.maxPoolLights;
      });

    const cullDist = effectiveTier === 'high' ? 28 : effectiveTier === 'medium' ? 21 : 15;
    this.lightCullDistSq = cullDist * cullDist;
  }

  public triggerInteract(): void {
    this.handleInteract();
  }

  public toggleCrouch(): void {
    if (this.screen !== 'playing' || this.isNotebookOpen || this.isOverlayBlockingMove()) return;
    this.crouchToggled = !this.crouchToggled;
    this.pushHudState(true);
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addVirtualLook(dx: number, dy: number): void {
    if (this.screen !== 'playing' || this.isNotebookOpen || this.isOverlayBlockingMove()) return;
    const sens = this.controlSettings.mouseSensitivity * (this.isZooming ? 0.55 : 1.0);
    const ySign = this.controlSettings.invertY ? -1 : 1;
    this.targetYaw -= dx * 0.0042 * sens;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * 0.0042 * sens * ySign, -1.28, 1.28);
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  private isOverlayBlockingMove(): boolean {
    return (
      this.isNotebookOpen ||
      this.activeDialogueNpcId !== null ||
      this.activeAutopsyCaseId !== null ||
      this.registryCaseId !== null ||
      this.nightPage !== null
    );
  }

  private updatePuzzleClues() {
    for (const id of ['night_tag', 'night_roll', 'night_spool'] as const) {
      const clue = this.clues.find(c => c.id === id);
      if (clue) clue.body = nightPageFor(id, this.puzzleSeed).entry;
    }
  }

  private resetStoryState(): void {
    this.act = 1;
    this.inventory = INITIAL_INVENTORY.map((i) => ({ ...i }));
    this.rules = INITIAL_RULES.map((r) => ({ ...r }));
    this.puzzleSeed = Math.floor(Math.random() * 4);
    this.clues = INITIAL_CLUES.map((c) => ({ ...c }));
    this.updatePuzzleClues();
    this.glossaryEntries = INITIAL_GLOSSARY_ENTRIES.map((g) => ({ ...g }));
    this.playerGlossaryNotes = [];
    this.autopsyCases = createInitialAutopsyCases();
    this.discoveredDistricts = new Set<DistrictId>(['square']);
    this.trustScore = 50;

    this.playerPos.set(0, groundHeightAt(0, 23.0), 23.0);
    this.playerVel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.04;
    this.targetYaw = 0;
    this.targetPitch = -0.04;
    this.cameraRoll = 0;
    this.stamina = 100;
    this.staminaExhausted = false;
    this.crouchToggled = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this.isZooming = false;
    this.rightMouseDown = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;

    this.gasilDoorOpen = false;
    this.gasilDoorAngle = 0;
    this.muhtarDoorOpen = false;
    this.muhtarDoorAngle = 0;
    this.abandonedDoorOpen = false;
    this.abandonedDoorAngle = 0;
    this.clinicDoorOpen = false;
    this.clinicDoorAngle = 0;
    this.millDoorOpen = false;
    this.millDoorAngle = 0;
    this.cryptDoorOpen = false;
    this.mosqueDoorOpen = false;
    if (this.world) this.world.gasil.mosqueDoorPivot.rotation.y = 0;
    this.cryptDoorAngle = 0;
    this.world?.homes.forEach(home => { home.open = false; home.door.rotation.y = 0; });
    if (this.world) for (const id of OUTPOST_IDS) {
      this.world.outpostDoors[id].open = true;
      this.world.outpostDoors[id].pivot.rotation.y = -Math.PI * 0.52;
    }
    this.shutterClosed = false;
    this.shutterAngle = Math.PI * 0.62;

    this.candleLit = false;
    this.candleOil = 100;
    this.vigilLit = false;
    this.vigilTimer = 180;
    this.dreadLevel = 8;
    this.dangerProximity = 0;
    this.violations = 0;

    this.funeralDuty = null;this.dutyWork=null;
    this.stepPrepDone = false;
    this.stepWashDone = false;
    this.washStage = 0;
    this.rinseStage = 0;
    this.washAnim = 0;
    this.heldWashTool = 'empty'; this.soapAppliedFor = null;
    this.extraWashes = { mahmut: 0, yolcu: 0 };
    if (this.scareFigure) { this.camera.remove(this.scareFigure); this.scareFigure = null; }
    this.scareTime = 0; this.scareFatal = false; this.nextScareTime = this.elapsedTime + 45 + Math.random() * 45;
    if (this.washingHand) this.washingHand.visible = false;
    this.dirtyBasinReady = false;
    this.dirtyBasinDrained = false;
    this.gasilBulbOut = false;
    this.stepFinalCamphorDone = false;
    this.stepDryDone = false;
    this.stepShroudDone = false;
    this.bodyTransport = 'slab';
    this.initialBody = 'bed';
    this.bodyRisen = false;

    this.registryCaseId = null;
    this.activeAutopsyCaseId = null;
    this.activeAutopsyTool = 'magnifier';
    this.activeAutopsyCameraAngle = 'overview';
    this.hoveredAutopsyZone = null;
    this.hoveredAutopsyAnomalyId = null;
    this.cameraFlashAlpha = 0;
    this.autopsyPanOffset = { x: 0, y: 0 };
    this.activeDialogueNpcId = null;
    this.activeDialogueNodeId = null;

    this.windowAnomalyActive = false;
    this.windowStareTimer = 0;
    this.windowAnomalyResolved = false;
    this.nextWindowWhisperTime = 4;
    this.windowWhisperFxTimer = 0;
    this.windowWhisperFxDuration = 1.6;
    this.windowWhisperVariant = 0;
    this.windowWhisperNextCaptionTime = 0;
    this.leftGasilWithoutVigilFlagged = false;
    this.stormFlashIntensity = 0;
    this.nextThunderTime = 12;
    this.karaPatrol.reset();
    this.mistPatrol.reset();
    this.nightPage = null;
    this.finalCall = undefined;
    this.karaCatchCooldown = 0;
    this.caughtCount = 0;
    this.survivalSeconds = 0;
    this.storyEventsSeen.clear();
    this.survivalSaveClock = 0;
    this.endingReason = '';
    this.isNotebookOpen = false;
    this.captionText = null;
    this.saveNoticeText = null;

    this.dreadListener.reset();
    this.hallucinationPulse = 0;
    this.lastHallucinationCaptionTime = -20;

    if (this.world?.autopsyLights) {
      this.world.autopsyLights.examLight.intensity = 0;
      this.world.autopsyLights.flashLight.intensity = 0;
    }
    if (this.handCandle?.light) {
      this.handCandle.root.visible = false;
      this.handCandle.light.intensity = 0;
    }

    if (this.world?.npcs) {
      (Object.keys(this.world.npcs) as NpcId[]).forEach((id) => {
        const actor = this.world.npcs[id];
        actor.spokenNodes.clear();
        actor.trust = 50;
        actor.waypointIndex = 0;
        const wp = actor.def.waypoints[0];
        actor.pos.set(wp.x, exteriorFloorAt(wp.x, wp.z), wp.z);
        actor.root.position.copy(actor.pos);
      });
    }
  }

  private initThree(): void {
    // Probe and render on one context: creating a disposable second GL context can
    // exhaust the browser's context limit on older phones.
    const canvas = document.createElement('canvas');
    const cores = navigator.hardwareConcurrency || 4;
    const devMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const coarsePointer = window.matchMedia('(pointer:coarse)').matches;
    const powerSaver =
      cores <= 4 ||
      devMem <= 4 ||
      coarsePointer ||
      ['low', 'minimum'].includes(this.controlSettings.graphicsQuality);
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      stencil: false,
      antialias: !powerSaver && this.controlSettings.graphicsQuality === 'high',
      powerPreference: powerSaver ? 'low-power' : 'high-performance',
    });
    if (!gl) throw new Error('3B köy için WebGL 2 gerekiyor.');
    const hardwareProfile = (() => {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      return deviceClass(gpu, cores, devMem, coarsePointer);
    })();

    this.isSoftwareGl = hardwareProfile.softwareGl;
    this.autoCeiling = hardwareProfile.veryWeak ? 'minimum' : hardwareProfile.lowEnd ? 'low' : 'high';

    this.resolvedQualityTier = startingTier(
      this.controlSettings.graphicsQuality,
      this.isSoftwareGl,
      hardwareProfile.veryWeak,
      hardwareProfile.lowEnd,
    );
    const allocation = allocationFor(this.resolvedQualityTier),
      compact = allocation !== 'full';

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ canvas, context: gl });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(
      rasterRatio(
        this.resolvedQualityTier,
        width,
        height,
        window.devicePixelRatio || 1,
        this.isSoftwareGl,
      ),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !compact;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.1, 165);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const maxAnisotropy = Math.min(compact ? 1 : 4, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = loadVillageTextures(maxAnisotropy, compact);
    this.world = buildVillageWorld(
      this.scene,
      this.textures,
      (id) => this.getInteractLabel(id),
      allocation,
      (root) => {
        if (this.usingVertexLight) this.vertexLight.include(root);
      },
    );
    this.npcKeys = Object.keys(this.world.npcs) as NpcId[];
    void this.assets.load(allocation, (id, percent) => {
      if (this.disposed) return;
      this.world.applyModel(this.assets, id);
      if (this.usingVertexLight) this.vertexLight.include(this.scene);
      this.assetLoadPercent = percent;
      this.assetsReady = percent === 100;
      if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = true;
      this.pushHudState(true);
    });

    // First-person held brass candle (detach light onto camera permanently so NUM_POINT_LIGHTS stays constant)
    this.handCandle = createHandCandle();
    this.handCandle.root.position.set(0.32, -0.34, -0.52);
    this.handCandle.root.rotation.set(0.08, -0.15, 0);
    this.handCandle.root.visible = false;
    this.handCandle.root.remove(this.handCandle.light);
    this.handCandle.light.position.set(0.32, -0.09, -0.57);
    this.handCandle.light.intensity = 0;
    this.handCandle.light.visible = true;
    this.camera.add(this.handCandle.light);
    // Anatomical palm, articulated digits and thumb in place of mitten-like spheres.
    this.washingHand = createWorkHands();
    const rightHand = this.washingHand.getObjectByName('Sağ el')!;
    this.handCandle.root.position.set(0.08, 0.08, 0.13);
    rightHand.add(this.handCandle.root);
    const clothTool = new THREE.Group();
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.12), new THREE.MeshStandardMaterial({ color: 0xb9b29e, roughness: 1 }));
    cloth.position.set(0.2, -0.14, -0.10); clothTool.add(cloth);
    const soapTool = new THREE.Group();
    const soap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.08), new THREE.MeshStandardMaterial({ color: 0xaaa58d, roughness: 0.95 }));
    soap.position.set(0.24, -0.12, -0.10); soapTool.add(soap);
    const bucketTool = new THREE.Group();
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.19, 12), new THREE.MeshStandardMaterial({ color: 0x777b77, roughness: 0.65, metalness: 0.28 }));
    bucket.position.set(0, -0.25, -0.12); bucketTool.add(bucket);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x555a58, metalness: 0.35, roughness: 0.6 }));
    handle.position.set(0, -0.15, -0.12); bucketTool.add(handle);
    const ewerTool = createCopperEwerAndSoap('ibrik');
    ewerTool.position.set(0.23, -0.3, -0.1); ewerTool.scale.setScalar(0.7);
    const camphorTool=createCopperEwerAndSoap('kafur'),shroudTool=createCopperEwerAndSoap('kefen');
    for(const tool of [camphorTool,shroudTool]){tool.position.set(.23,-.3,-.1);tool.scale.setScalar(.7);}
    this.washTools = { cloth: clothTool, soap: soapTool, bucket: bucketTool, ewer: ewerTool,camphor:camphorTool,shroud:shroudTool };
    this.washingHand.add(clothTool, soapTool, bucketTool, ewerTool,camphorTool,shroudTool); this.washingHand.position.set(0, -0.3, -0.65);
    this.washingHand.visible = false; this.camera.add(this.washingHand);

    this.syncQualityTierFromSettings();
    this.syncVisualMeshes();
    this.pushHudState(true);
  }

  private placeTransportBody() {
    const body = this.world.gasil.kefenWrapGroup;
    const duty=this.activeDuty();
    const initial = !duty && this.initialBody !== 'slab';
    const carried=duty ? duty.body==='carrying'||duty.body==='burialCarry' : initial ? this.initialBody==='carried' : this.bodyTransport==='carried';
    const atBed=duty ? duty.body==='arrival' : initial ? this.initialBody==='bed' : this.bodyTransport==='delivered';
    const parent = carried ? this.camera : atBed ? this.world.transportBed : this.world.gasil.deceasedGroup;
    if (body.parent !== parent) parent.add(body);
    body.rotation.set(0, 0, 0);
    body.scale.setScalar(1);
    if (carried) {
      body.position.set(0, -0.55, -1.35);
      body.rotation.y = Math.PI / 2;
      body.scale.setScalar(0.78);
    } else if (atBed) body.position.set(0, 0.78, 0);
    else body.position.set(0, 0, 0);
  }

  private syncVisualMeshes(): void {
    Object.entries(this.world.itemMeshes).forEach(([key, mesh]) => {
      const invId = key.replace('item_', '');
      const item = this.inventory.find((i) => i.id === invId);
      mesh.visible = item ? !item.collected : true;
    });

    // Only the active examination aid belongs in the rendered image; ray layers stay separate from E.
    this.camera.layers.disable(AUTOPSY_LAYER);
    this.camera.layers.disable(AUTOPSY_ANOMALY_LAYER);
    if (this.activeAutopsyCaseId)
      this.camera.layers.enable(
        this.activeAutopsyTool === 'camera' ? AUTOPSY_ANOMALY_LAYER : AUTOPSY_LAYER,
      );
    const inspectArif = this.activeAutopsyCaseId === 'case_arif';
    const movedMahmut = this.act >= 4 && this.autopsyCases.case_mahmut.completed;
    const movedYolcu = this.act >= 6 && this.autopsyCases.case_unknown.completed;

    this.world.gasil.pestemalMesh.visible = !inspectArif && this.stepPrepDone && !this.stepShroudDone;
    this.world.gasil.kefenWrapGroup.visible = !inspectArif && this.stepShroudDone;
    this.placeTransportBody();
    const duty=this.activeDuty();
    if(!duty && this.initialBody!=='slab')this.world.gasil.kefenWrapGroup.visible=!inspectArif;
    if(duty){
      this.world.gasil.pestemalMesh.visible=!inspectArif&&duty.body==='slab'&&duty.stage<6;
      this.world.gasil.kefenWrapGroup.visible=!inspectArif&&(duty.body==='carrying'||duty.body==='burialCarry'||(duty.body==='arrival'&&isEvening(this.survivalSeconds))||(duty.body==='slab'&&duty.stage===6));
    }
    this.world.receiving.mahmut.visible = movedMahmut;
    this.world.receiving.yolcu.visible = movedYolcu;
    if (movedMahmut) void this.world.nightArt.request('mahmut');
    if (this.stepShroudDone || movedYolcu) void this.world.nightArt.request('yolcu');
    if (this.act >= 2) void this.world.nightArt.request('sis-gozcusu');
    if (this.act >= 3) void this.world.nightArt.request('karabasma');
    const signal = this.hasEntry('night_signal');
    this.world.setSignal(signal);
    this.world.keeper.setStage(this.act === 7, signal);

    this.world.washStations.soap.visible = duty ? duty.body==='slab'&&duty.held!=='soap' : !!this.inventory.find(i => i.id === 'sabun')?.collected && this.heldWashTool !== 'soap';
    this.world.washStations.ewer.visible = duty ? duty.body==='slab'&&duty.held!=='ewer' : !!this.inventory.find(i => i.id === 'ibrik')?.collected && this.heldWashTool !== 'ewer';
    this.world.washStations.camphor.visible = !!this.funeralDuty && this.funeralDuty.body==='slab' && this.funeralDuty.held!=='camphor';
    this.world.washStations.shroud.visible = !!this.funeralDuty && this.funeralDuty.body==='slab' && this.funeralDuty.held!=='shroud';
    this.world.funeralPlot.visible = this.funeralDuty?.body==='burialCarry';
    for(const shelf of this.world.dutyShelves)shelf.visible=!!this.funeralDuty && this.funeralDuty.body!=='done';
    this.world.gasil.basinWall.visible = this.world.gasil.basinBottom.visible = duty ? duty.held!=='bucket' : this.heldWashTool !== 'dirty';
    this.world.gasil.basinWaterMesh.visible = duty ? duty.dirty&&duty.held!=='bucket' : this.stepPrepDone && !this.dirtyBasinDrained && this.heldWashTool !== 'dirty';
    this.updateHeldWashVisual();
    const vigil=duty ? duty.candle : this.vigilLit;
    this.world.gasil.vigilFlame.visible = vigil;
    this.world.gasil.vigilLight.intensity = vigil ? 3.4 : 0;
    this.world.gasil.windowShadowFigure.visible = this.windowAnomalyActive;
    this.world.gasil.windowShadowFigure.position.set(-4.25, 1.45, 0);
    const windowGlowMat = this.world.gasil.windowGlowMesh.material as THREE.MeshStandardMaterial;
    windowGlowMat.emissive.copy(_whisperBaseEmissive);
    windowGlowMat.emissiveIntensity = 0.85;
    this.world.gasil.deceasedGroup.rotation.y = 0;

    // Sync all 3 autopsy cadaver visual overlays
    (Object.keys(this.world.autopsyBodies) as AutopsyCaseId[]).forEach((cid) => {
      const body = this.world.autopsyBodies[cid];
      const st = this.autopsyCases[cid];
      const isInspecting = this.activeAutopsyCaseId === cid;

      // The table at the old scene is empty after transfer. Explicit forensic review is a reconstruction.
      body.group.visible =
        isInspecting || (cid==='case_arif' && !!duty && duty.body==='slab' && duty.stage<6) ||
        !(cid === 'case_arif' ? this.stepShroudDone || this.initialBody!=='slab' : cid === 'case_mahmut' ? movedMahmut : movedYolcu);
      for (const marker of Object.values(body.anomalyMarkers)) marker.visible = isInspecting;
      body.incisionGroup.visible = isInspecting && st.zones.chest.incised;
      body.neckIncision.visible = isInspecting && st.zones.neck.incised;
      if (body.sampleNodes.chest) {
        body.sampleNodes.chest.visible =
          isInspecting && st.zones.chest.incised && !st.zones.chest.sampleExtracted;
      }
      if (body.sampleNodes.pocket) {
        body.sampleNodes.pocket.visible = isInspecting && !st.zones.pocket.sampleExtracted;
      }

      const cameraMode = isInspecting && this.activeAutopsyTool === 'camera';

      (Object.keys(body.zoneMeshes) as AutopsyZoneId[]).forEach((zid) => {
        const m = body.zoneMeshes[zid];
        const mat = m.material as THREE.MeshBasicMaterial;
        if (!isInspecting || cameraMode) {
          mat.opacity = 0;
        } else if (this.hoveredAutopsyZone === zid) {
          mat.color.setHex(0xecd08b);
          mat.opacity = 0.34;
        } else {
          const zf = st.zones[zid];
          const done =
            zf.externalFound &&
            (!zf.requiresScalpel || zf.incised) &&
            (!zf.requiresForceps || zf.sampleExtracted);
          mat.color.setHex(done ? 0x5c946b : 0xc79e59);
          mat.opacity = done ? 0.08 : 0.16;
        }
      });

      Object.entries(body.anomalyMeshes).forEach(([aid, m]) => {
        const mat = m.material as THREE.MeshBasicMaterial;
        if (!cameraMode) {
          mat.opacity = 0;
        } else if (this.hoveredAutopsyAnomalyId === aid) {
          mat.color.setHex(0xf3d48f);
          mat.opacity = 0.42;
        } else {
          const anom = st.anomalies?.[aid];
          mat.color.setHex(anom?.photographed ? 0x5c946b : 0x8eb8ca);
          mat.opacity = anom?.photographed ? 0.12 : 0.24;
        }
      });
    });

    const { examLight, flashLight, anchors } = this.world.autopsyLights;
    if (this.activeAutopsyCaseId) {
      const anchorPair = anchors[this.activeAutopsyCaseId];
      anchorPair.examAnchor.getWorldPosition(examLight.position);
      anchorPair.flashAnchor.getWorldPosition(flashLight.position);
      examLight.intensity = 5.2;
    } else {
      examLight.intensity = 0;
      flashLight.intensity = 0;
    }

    this.world.karaBasma.root.visible = this.act >= 3;
    this.world.sisGozcusu.visible = this.act >= 3;
  }

  public startNewGame(registryFiled = false): void {
    this.audio.init();
    this.resetStoryState();
    const firstEntry = this.clues.find((clue) => clue.id === 'clue_first_ledger');
    if (firstEntry) firstEntry.discovered = registryFiled;
    this.syncVisualMeshes();
    this.camera.position.set(this.playerPos.x, this.playerPos.y + PLAYER_EYE_HEIGHT, this.playerPos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.screen = 'playing';
    this.showCaption(
      registryFiled
        ? 'İki tarih, tek isim. Teslim fişi defterinde [Tab]. Önce sedyedeki cenazeyi gasilhaneye taşı.'
        : 'Kuzdağ Köyü… Cenaze gasilhane önündeki sedyede bekliyor. Onu içeri taşı.',
      6.2,
    );
    this.triggerAutoSave(false);
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }

  public continueSavedGame(): void {
    const save = readAutoSave();
    if (!save) throw new Error('Kuzdağ kaydı okunamadı; üzerine yazılmadı.');
    this.audio.init();
    this.resetStoryState();

    this.puzzleSeed = save.puzzleSeed ?? 0;
    this.updatePuzzleClues();
    this.act = save.act;
    this.survivalSeconds = save.survivalSeconds ?? 0;
    this.storyEventsSeen = new Set(save.storyEventsSeen ?? []);
    this.caughtCount = save.caughtCount ?? 0;
    this.extraWashes = { mahmut: save.additionalWashes?.mahmut ?? 0, yolcu: save.additionalWashes?.yolcu ?? 0 };
    const homePosition = save.villageRevision === 6
      ? save.playerPos
      : migrateOldHomePosition(save.playerPos.x, save.playerPos.z, this.world.homes, save.villageRevision);
    const outpostPosition = (save.villageRevision ?? 0) >= 3
      ? homePosition : migrateOutpostPosition(homePosition.x, homePosition.z);
    const clinicPosition = (save.villageRevision ?? 0) >= 4
      ? outpostPosition : migrateClinicPosition(outpostPosition.x, outpostPosition.z);
    const restoredPosition = (save.villageRevision ?? 0) >= 5
      ? clinicPosition : migrateMuhtarPosition(clinicPosition.x, clinicPosition.z);
    this.playerPos.set(
      restoredPosition.x,
      groundHeightAt(restoredPosition.x, restoredPosition.z),
      restoredPosition.z,
    );
    this.yaw = save.playerPos.yaw;
    this.targetYaw = save.playerPos.yaw;
    this.pitch = save.playerPos.pitch;
    this.targetPitch = save.playerPos.pitch;

    this.funeralDuty = save.funeralDuty ? {...save.funeralDuty,clues:[...save.funeralDuty.clues]} : null;
    this.candleLit = save.candleLit;
    this.candleOil = save.candleOil;
    this.handCandle.root.visible = this.candleLit;
    this.vigilLit = save.vigilLit;
    this.vigilTimer = save.vigilTimer;
    this.dreadLevel = save.dreadLevel;
    this.violations = save.violations;
    this.trustScore = save.trustScore ?? 50;

    const invSet = new Set(save.inventoryCollected || []);
    this.inventory.forEach((i) => {
      i.collected = invSet.has(i.id);
    });
    const ruleSet = new Set(save.rulesViolated || []);
    this.rules.forEach((r) => {
      r.violated = ruleSet.has(r.id);
    });
    const clueSet = new Set(save.cluesDiscovered || []);
    if (clueSet.has('night_call') && (save.finalCall === 'report' || save.finalCall === 'farewell')) {
      this.finalCall = save.finalCall;
      // Completed older campaigns keep their ending rather than reopening new records.
      for (const id of ['night_register', 'night_memorial', 'night_verdict', 'night_drawing', 'night_echo', 'night_seal']) clueSet.add(id);
    } else {
      clueSet.delete('night_call'); // An incomplete checkpoint can always reopen the last decision.
    }
    this.clues.forEach((c) => {
      c.discovered = clueSet.has(c.id);
    });

    this.discoveredDistricts = new Set<DistrictId>(save.discoveredDistricts || ['square']);
    this.mosqueDoorOpen = Boolean(save.mosqueDoorOpen);
    this.world.gasil.mosqueDoorPivot.rotation.y = this.mosqueDoorOpen ? -Math.PI * 0.52 : 0;
    const closedOutposts = new Set(save.closedOutposts ?? []);
    for (const id of OUTPOST_IDS) {
      const door = this.world.outpostDoors[id];
      door.open = !closedOutposts.has(id);
      door.pivot.rotation.y = door.open ? -Math.PI * 0.52 : 0;
    }
    const openHomes = new Set(save.openHomes ?? []);
    this.world.homes.forEach((home, i) => {
      home.open = openHomes.has(i);
      home.door.rotation.y = home.open ? -Math.PI * 0.52 : 0;
    });
    if (save.doors) {
      this.gasilDoorOpen = Boolean(save.doors.gasil);
      this.abandonedDoorOpen = Boolean(save.doors.abandoned);
      this.muhtarDoorOpen = Boolean(save.doors.muhtar);
      this.clinicDoorOpen = Boolean(save.doors.clinic);
      this.millDoorOpen = Boolean(save.doors.mill);
      this.cryptDoorOpen = Boolean(save.doors.crypt);
      this.shutterClosed = Boolean(save.doors.shutter);
    }
    // A pre-rebuild outdoor save may now intersect a moved wall or grave. Resolve
    // after restoring door states, so resuming never traps a player in new geometry.
    if (save.villageRevision !== 6) {
      this.resolveCollisions(this.playerPos);
      this.playerPos.y = groundHeightAt(this.playerPos.x, this.playerPos.z);
    }
    if (save.ritual) {
      this.stepPrepDone = Boolean(save.ritual.prep);
      this.stepWashDone = Boolean(save.ritual.wash);
      this.washStage = this.stepWashDone ? 4 : (save.ritual.washStage ?? 0);
      this.heldWashTool = save.ritual.heldWashTool ?? 'empty';
      this.soapAppliedFor = save.ritual.soapAppliedFor ?? null;
      if (this.heldWashTool !== 'empty') this.candleLit = false;
      this.rinseStage = save.ritual.finalCamphor ? 3 : (save.ritual.rinseStage ?? 0);
      this.dirtyBasinReady = Boolean(save.ritual.dirtyReady);
      this.dirtyBasinDrained = Boolean(save.ritual.dirtyDrained);
      this.gasilBulbOut = Boolean(save.ritual.bulbOut);
      this.stepFinalCamphorDone = Boolean(save.ritual.finalCamphor);
      this.stepDryDone = Boolean(save.ritual.dry);
      this.stepShroudDone = Boolean(save.ritual.shroud);
    }
    this.bodyTransport = save.bodyTransport ?? (this.stepShroudDone ? 'delivered' : 'slab');
    this.initialBody = save.initialBody ?? 'slab';
    this.bodyRisen = Boolean(save.bodyRisen) && !this.vigilLit && !this.stepShroudDone;
    this.windowAnomalyResolved = save.windowResolved ?? (this.shutterClosed && this.stepWashDone);
    this.windowAnomalyActive =
      save.windowActive ?? (this.stepWashDone && !this.dirtyBasinDrained && !this.shutterClosed);
    this.leftGasilWithoutVigilFlagged = this.rules.find((r) => r.id === 'rule_alone')?.violated ?? false;
    // A v2 save at the old final knot continues at the first unfiled night record, never resets.
    if (this.bodyTransport === 'delivered' || this.act >= 6) this.act = nightAct((id) => this.hasEntry(id));
    if (this.act >= 4) this.clues.find((c) => c.id === 'clue_kenan_confession')!.discovered = true;
    if (save.autopsyCases) {
      const defaults = createInitialAutopsyCases();
      (Object.keys(defaults) as AutopsyCaseId[]).forEach((cid) => {
        const savedCase = save.autopsyCases[cid];
        if (!savedCase) return;
        const base = defaults[cid];
        const mergedZones = { ...base.zones };
        (Object.keys(base.zones) as AutopsyZoneId[]).forEach((zid) => {
          if (savedCase.zones?.[zid]) {
            mergedZones[zid] = { ...base.zones[zid], ...savedCase.zones[zid] };
          }
        });
        const mergedAnomalies = { ...base.anomalies };
        Object.keys(base.anomalies).forEach((aid) => {
          if (savedCase.anomalies?.[aid]) {
            mergedAnomalies[aid] = { ...base.anomalies[aid], ...savedCase.anomalies[aid] };
          }
        });
        this.autopsyCases[cid] = {
          ...base,
          ...savedCase,
          zones: mergedZones,
          anomalies: mergedAnomalies,
        };
      });
    }
    if (save.npcFlags) {
      (Object.keys(this.world.npcs) as NpcId[]).forEach((nid) => {
        const flags = save.npcFlags[nid];
        if (flags) this.world.npcs[nid].spokenNodes = new Set(flags);
        if (save.npcTrust && typeof save.npcTrust[nid] === 'number') {
          this.world.npcs[nid].trust = save.npcTrust[nid];
        }
      });
    }
    if (save.glossaryUnlocked) {
      const unlockedGlossarySet = new Set(save.glossaryUnlocked);
      this.glossaryEntries.forEach((g) => {
        g.unlocked = unlockedGlossarySet.has(g.id);
      });
    }
    if (Array.isArray(save.playerGlossaryNotes)) {
      this.playerGlossaryNotes = save.playerGlossaryNotes.map((n) => ({ ...n }));
    }

    this.syncVisualMeshes();
    this.camera.position.set(this.playerPos.x, this.playerPos.y + PLAYER_EYE_HEIGHT, this.playerPos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.screen = 'playing';
    if (this.funeralDuty?.body === 'done') {
      this.finishFuneralDuty();
      return;
    }
    this.showCaption('Kaldığın yerden devam ediliyor...', 3.8);
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }

  private triggerAutoSave(showBanner = true): void {
    const npcFlags: Record<string, string[]> = {};
    const npcTrust: Record<string, number> = {};
    (Object.keys(this.world.npcs) as NpcId[]).forEach((nid) => {
      npcFlags[nid] = Array.from(this.world.npcs[nid].spokenNodes);
      npcTrust[nid] = this.world.npcs[nid].trust;
    });

    const meta = this.getObjectiveText();
    const payload: SaveGamePayload = {
      version: 2,
      villageRevision: 6,
      funeralDuty: this.funeralDuty ? {...this.funeralDuty,clues:[...this.funeralDuty.clues]} : undefined,
      survivalSeconds: this.survivalSeconds,
      storyEventsSeen: [...this.storyEventsSeen],
      caughtCount: this.caughtCount,
      additionalWashes: { ...this.extraWashes },
      openHomes: this.world.homes.flatMap((home, i) => home.open ? [i] : []),
      mosqueDoorOpen: this.mosqueDoorOpen,
      closedOutposts: OUTPOST_IDS.filter(id => !this.world.outpostDoors[id].open),
      finalCall: this.finalCall,
      bodyTransport: this.bodyTransport,
      initialBody: this.initialBody,
      bodyRisen: this.bodyRisen,
      puzzleSeed: this.puzzleSeed,
      windowActive: this.windowAnomalyActive,
      windowResolved: this.windowAnomalyResolved,
      savedAt: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      act: this.act,
      actTitle: meta.actTitle,
      playerPos: {
        x: Number(this.playerPos.x.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.yaw.toFixed(3)),
        pitch: Number(this.pitch.toFixed(3)),
      },
      candleLit: this.candleLit,
      candleOil: Math.round(this.candleOil),
      vigilLit: this.vigilLit,
      vigilTimer: Math.round(this.vigilTimer),
      dreadLevel: Math.round(this.dreadLevel),
      violations: this.violations,
      trustScore: this.trustScore,
      inventoryCollected: this.inventory.filter((i) => i.collected).map((i) => i.id),
      rulesViolated: this.rules.filter((r) => r.violated).map((r) => r.id),
      cluesDiscovered: this.clues.filter((c) => c.discovered).map((c) => c.id),
      discoveredDistricts: Array.from(this.discoveredDistricts),
      doors: {
        gasil: this.gasilDoorOpen,
        abandoned: this.abandonedDoorOpen,
        muhtar: this.muhtarDoorOpen,
        clinic: this.clinicDoorOpen,
        mill: this.millDoorOpen,
        crypt: this.cryptDoorOpen,
        shutter: this.shutterClosed,
      },
      ritual: {
        prep: this.stepPrepDone,
        wash: this.stepWashDone,
        washStage: this.washStage,
        heldWashTool: this.heldWashTool,
        soapAppliedFor: this.soapAppliedFor,
        rinseStage: this.rinseStage,
        dirtyReady: this.dirtyBasinReady,
        dirtyDrained: this.dirtyBasinDrained,
        bulbOut: this.gasilBulbOut,
        finalCamphor: this.stepFinalCamphorDone,
        dry: this.stepDryDone,
        shroud: this.stepShroudDone,
      },
      npcFlags,
      npcTrust,
      autopsyCases: (Object.keys(this.autopsyCases) as AutopsyCaseId[]).reduce(
        (acc, cid) => {
          const c = this.autopsyCases[cid];
          const strippedAnomalies: AutopsyCaseState['anomalies'] = {};
          Object.entries(c.anomalies || {}).forEach(([aid, anom]) => {
            strippedAnomalies[aid] = {
              ...anom,
              photoDataUrl: undefined,
            };
          });
          acc[cid] = {
            ...c,
            zones: { ...c.zones },
            anomalies: strippedAnomalies,
          };
          return acc;
        },
        {} as Record<AutopsyCaseId, AutopsyCaseState>,
      ),
      glossaryUnlocked: this.glossaryEntries.filter((g) => g.unlocked).map((g) => g.id),
      playerGlossaryNotes: this.playerGlossaryNotes.map((n) => ({ ...n })),
    };

    if (writeAutoSave(payload)) {
      this.refreshSaveMeta();
      if (showBanner) {
        this.saveNoticeText = 'Otomatik Kayıt Alındı';
        this.saveNoticeTimeout = this.elapsedTime + 2.6;
        this.audio.playSaveChime();
      }
    }
  }

  public resumeGame(): void {
    if (this.screen === 'paused') {
      this.audio.init();
      this.screen = 'playing';
      if (!this.isOverlayBlockingMove()) {
        this.requestPointerLockSafe();
      }
      this.pushHudState(true);
    }
  }

  public pauseGame(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      this.isNotebookOpen = false;
      this.keys = {};
      this.rightMouseDown = false;
      this.isZooming = false;
      this.isDraggingLook = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.pushHudState(true);
    }
  }

  public toggleNotebook(): void {
    if (
      this.screen !== 'playing' ||
      this.activeDialogueNpcId ||
      this.activeAutopsyCaseId ||
      this.registryCaseId ||
      this.nightPage
    )
      return;
    this.isNotebookOpen = !this.isNotebookOpen;
    this.keys = {};
    this.rightMouseDown = false;
    this.isZooming = false;
    this.isDraggingLook = false;
    this.audio.playPaperFlip();
    if (this.isNotebookOpen && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    } else if (!this.isNotebookOpen) {
      this.requestPointerLockSafe();
    }
    this.pushHudState(true);
  }

  public toggleCandle(): void {
    if (this.screen !== 'playing' || this.activeAutopsyCaseId || this.registryCaseId || this.nightPage)
      return;
    if (!this.candleLit && (this.heldWashTool !== 'empty' || (this.activeDuty()?.held ?? 'empty') !== 'empty' || this.initialBody === 'carried' || this.bodyTransport === 'carried' || ['carrying','burialCarry'].includes(this.activeDuty()?.body ?? '') || this.washAnim > 0)) {
      this.showCaption('Önce elindeki malzemeyi yerine bırak; yıkama iki el gerektirir.', 3); return;
    }
    if (!this.inventory.find((i) => i.id === 'defter')?.collected && this.act === 1) {
      this.showCaption('Henüz gassalın mumunu ve defterini almadın.', 2.8);
      return;
    }
    if (!this.candleLit && this.candleOil <= 0) {
      this.showCaption('Mum yağı bitti. Gasilhanede sabır mumunun yanındaki yağdan doldurabilirsin.', 4);
      return;
    }
    this.candleLit = !this.candleLit;
    this.handCandle.root.visible = this.candleLit;
    this.audio.playCandleToggle(this.candleLit);
    this.pushHudState(true);
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    storeMuted(next);
    this.pushHudState(true);
  }

  public returnToTitle(): void {
    if (this.screen === 'playing' || this.screen === 'paused') this.triggerAutoSave(false);
    this.screen = 'title';
    this.nightPage = null;
    this.registryCaseId = null;
    this.isNotebookOpen = false;
    this.activeAutopsyCaseId = null;
    this.activeDialogueNpcId = null;
    this.activeDialogueNodeId = null;
    this.refreshSaveMeta();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.pushHudState(true);
  }

  private unlockGlossaryEntry(id: string): boolean {
    const entry = this.glossaryEntries.find((g) => g.id === id);
    if (!entry || entry.unlocked) return false;
    entry.unlocked = true;
    entry.unlockedAt = new Date().toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return true;
  }

  public addGlossaryNote(title: string, category: GlossaryCategory, body: string): void {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) return;

    const note: PlayerGlossaryNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category,
      title: cleanTitle,
      body: cleanBody,
      createdAt: new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    this.playerGlossaryNotes = [note, ...this.playerGlossaryNotes];
    this.audio.playPaperFlip();
    this.triggerAutoSave(false);
    this.pushHudState(true);
  }

  public deleteGlossaryNote(noteId: string): void {
    const next = this.playerGlossaryNotes.filter((n) => n.id !== noteId);
    if (next.length === this.playerGlossaryNotes.length) return;
    this.playerGlossaryNotes = next;
    this.audio.playPaperFlip();
    this.triggerAutoSave(false);
    this.pushHudState(true);
  }

  // --- NPC Dialogue Methods ---
  private startDialogue(npcId: NpcId): void {
    this.activeDialogueNpcId = npcId;
    this.activeDialogueNodeId = 'root';
    this.keys = {};
    this.isDraggingLook = false;
    this.isZooming = false;
    if (npcId === 'serife') {
      this.unlockGlossaryEntry('lore_serife_window');
    }
    this.audio.playDialogueBlip();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.pushHudState(true);
  }

  public selectDialogueOption(optionId: string): void {
    if (!this.activeDialogueNpcId || !this.activeDialogueNodeId) return;
    const npcDef = VILLAGE_NPCS[this.activeDialogueNpcId];
    const actor = this.world.npcs[this.activeDialogueNpcId];
    const node = npcDef.nodes[this.activeDialogueNodeId];
    if (!node) return;

    const option = filterDialogueOptions(
      node.options,
      this.clues,
      this.autopsyCases,
      this.inventory,
    ).find((o) => o.id === optionId);
    if (!option) return;

    this.audio.playDialogueBlip();
    actor.spokenNodes.add(node.id);

    let stateChanged = false;
    if (typeof option.trustDelta === 'number') {
      actor.trust = THREE.MathUtils.clamp(actor.trust + option.trustDelta, 0, 100);
      this.trustScore = THREE.MathUtils.clamp(this.trustScore + option.trustDelta, 0, 100);
    }
    if (typeof option.dreadDelta === 'number') {
      this.dreadLevel = THREE.MathUtils.clamp(this.dreadLevel + option.dreadDelta, 0, 100);
    }
    if (option.unlockItemId) {
      const inv = this.inventory.find((i) => i.id === option.unlockItemId);
      if (inv && !inv.collected) {
        inv.collected = true;
        this.audio.playPickup();
        stateChanged = true;
        if (option.unlockItemId === 'clinic_key') {
          this.autopsyCases.case_mahmut.unlocked = true;
          this.showCaption('Sağlık Ocağı Anahtarı alındı! Doğu yolundan Sağlık Ocağına git.', 5.0);
        } else if (option.unlockItemId === 'crypt_key') {
          this.autopsyCases.case_unknown.unlocked = true;
          this.showCaption('Taş Mahzen Anahtarı alındı! Kuzeybatıdaki Taş Mahzeni aç.', 5.0);
        }
      }
    }
    if (option.unlockClueId) {
      const cl = this.clues.find((c) => c.id === option.unlockClueId);
      if (cl && !cl.discovered) {
        cl.discovered = true;
        stateChanged = true;
      }
    }
    if (option.unlockGlossaryIds) {
      for (const gid of option.unlockGlossaryIds) {
        if (this.unlockGlossaryEntry(gid)) {
          stateChanged = true;
        }
      }
    }
    if (option.advanceActTo && option.advanceActTo > this.act) {
      this.act = option.advanceActTo;
      if (this.act >= 2) this.autopsyCases.case_mahmut.unlocked = true;
      if (this.act >= 4) this.autopsyCases.case_unknown.unlocked = true;
      stateChanged = true;
    }

    if (stateChanged) {
      this.syncVisualMeshes();
      this.triggerAutoSave(true);
    }

    if (option.nextNodeId === null) {
      this.closeDialogue();
    } else {
      this.activeDialogueNodeId = option.nextNodeId;
      this.pushHudState(true);
    }
  }

  public closeDialogue(): void {
    this.activeDialogueNpcId = null;
    this.activeDialogueNodeId = null;
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }

  private getActiveDialogueState(): ActiveDialogueState | null {
    if (!this.activeDialogueNpcId || !this.activeDialogueNodeId) return null;
    const def = VILLAGE_NPCS[this.activeDialogueNpcId];
    const actor = this.world.npcs[this.activeDialogueNpcId];
    const node = def.nodes[this.activeDialogueNodeId];
    if (!node) return null;

    return {
      npcId: this.activeDialogueNpcId,
      speakerName: def.name,
      speakerRole: def.role,
      trustLevel: actor.trust,
      text: node.text,
      options: filterDialogueOptions(node.options, this.clues, this.autopsyCases, this.inventory),
    };
  }

  private openDeliveryFile(caseId: AutopsyCaseId): void {
    if (!this.autopsyCases[caseId].unlocked) {
      this.showCaption('Bu dosyanın teslim evrakı henüz gelmemiş.', 3);
      return;
    }
    this.registryCaseId = caseId;
    this.keys = {};
    this.isDraggingLook = false;
    this.virtualMoveX = this.virtualMoveY = 0;
    this.virtualSprint = this.rightMouseDown = false;
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    this.audio.playPaperFlip();
    this.pushHudState(true);
  }

  public closeDeliveryFile(): void {
    if (!this.registryCaseId) return;
    this.registryCaseId = null;
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }

  public inspectDelivery(): void {
    const caseId = this.registryCaseId;
    if (!caseId) return;
    this.registryCaseId = null;
    this.enterAutopsyMode(caseId);
  }

  public fileDelivery(answers: string[]): boolean {
    const caseId = this.registryCaseId;
    if (!caseId || this.autopsyCases[caseId].completed || !validDelivery(caseId, answers)) return false;
    this.sealCase(caseId, 'registry');
    return true;
  }

  // --- Forensic 3D Autopsy Workbench & Crime Scene Investigation Methods ---
  public enterAutopsyMode(caseId: AutopsyCaseId): void {
    const body = this.world.autopsyBodies[caseId];
    if (!body) return;

    this.activeAutopsyCaseId = caseId;
    this.activeAutopsyTool = 'magnifier';
    this.activeAutopsyCameraAngle = 'overview';
    this.hoveredAutopsyZone = null;
    this.hoveredAutopsyAnomalyId = null;
    this.cameraFlashAlpha = 0;
    this.autopsyPanOffset = { x: 0, y: 0 };
    this.keys = {};
    this.isDraggingLook = false;
    this.isZooming = false;

    this.syncAutopsyCameraTarget(body, 'overview');

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.syncVisualMeshes();
    this.audio.playExamineClick();
    this.showCaption(
      'Otopsi Masası: [1-3] ile bedeni incele, [4] Fotoğraf Makinesi ve kamera açılarıyla çevresel anomalileri belgele.',
      5.4,
    );
    this.pushHudState(true);
  }

  private syncAutopsyCameraTarget(
    body: WorldHandles['autopsyBodies'][AutopsyCaseId],
    angle: AutopsyCameraAngle,
  ): void {
    const preset = body.cameraPresets[angle] ?? body.cameraPresets.overview;
    body.group.updateWorldMatrix(true, false);
    this.autopsyCamPos.copy(preset.pos);
    body.group.localToWorld(this.autopsyCamPos);
    this.autopsyLookTarget.copy(preset.lookAt);
    body.group.localToWorld(this.autopsyLookTarget);
  }

  public exitAutopsyMode(): void {
    if (!this.activeAutopsyCaseId) return;
    this.world.autopsyLights.flashLight.intensity = 0;
    this.world.autopsyLights.examLight.intensity = 0;
    this.activeAutopsyCaseId = null;
    this.hoveredAutopsyZone = null;
    this.hoveredAutopsyAnomalyId = null;
    this.cameraFlashAlpha = 0;
    this.syncVisualMeshes();
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }

  public selectAutopsyTool(tool: AutopsyTool): void {
    this.activeAutopsyTool = tool;
    this.hoveredAutopsyZone = null;
    this.hoveredAutopsyAnomalyId = null;
    this.audio.playExamineClick();
    if (tool === 'camera' && this.activeAutopsyCameraAngle === 'overview') {
      this.showCaption(
        'Fotoğraf Makinesi seçildi. "Zemin & İzler" veya "Oda Çevresi" açısına geçip mavi işaretli anomalileri çek.',
        4.6,
      );
    }
    this.syncVisualMeshes();
    this.pushHudState(true);
  }

  public selectAutopsyCameraAngle(angle: AutopsyCameraAngle): void {
    if (!this.activeAutopsyCaseId) return;
    const body = this.world.autopsyBodies[this.activeAutopsyCaseId];
    if (!body) return;
    this.activeAutopsyCameraAngle = angle;
    this.autopsyPanOffset = { x: 0, y: 0 };
    this.hoveredAutopsyZone = null;
    this.hoveredAutopsyAnomalyId = null;
    this.syncAutopsyCameraTarget(body, angle);
    this.audio.playExamineClick();
    this.syncVisualMeshes();
    this.pushHudState(true);
  }

  public updateAutopsySelections(caseId: AutopsyCaseId, cause: string, time: string): void {
    const st = this.autopsyCases[caseId];
    if (!st) return;
    st.selectedCause = cause;
    st.selectedTime = time;
    st.diagnosisError = null;
    this.pushHudState(true);
  }

  public tagCrimeSceneAnomaly(caseId: AutopsyCaseId, anomalyId: string, tag: string): void {
    const st = this.autopsyCases[caseId];
    const anom = st?.anomalies?.[anomalyId];
    if (!st || !anom) return;
    anom.selectedTag = tag;
    st.diagnosisError = null;
    this.audio.playExamineClick();
    this.pushHudState(true);
  }

  public linkCrimeSceneAnomaly(
    caseId: AutopsyCaseId,
    anomalyId: string,
    zoneId: AutopsyZoneId | '',
  ): void {
    const st = this.autopsyCases[caseId];
    const anom = st?.anomalies?.[anomalyId];
    if (!st || !anom) return;
    anom.linkedZone = zoneId;
    st.diagnosisError = null;
    this.audio.playExamineClick();
    this.pushHudState(true);
  }

  public submitAutopsyDiagnosis(caseId: AutopsyCaseId): void {
    const st = this.autopsyCases[caseId];
    const diag = AUTOPSY_DIAGNOSIS[caseId];
    if (!st || !diag) return;

    const requiredInspected = (
      Object.values(st.zones) as Array<AutopsyCaseState['zones'][AutopsyZoneId]>
    ).filter((z) => z.externalFound).length;

    if (requiredInspected < 4 || !st.zones.chest.incised) {
      st.diagnosisError =
        'Mühürlemeden önce en az 4 bölgeyi büyüteçle incele ve göğüs bölgesine neşter uygula.';
      this.audio.playViolationSting();
      this.pushHudState(true);
      return;
    }

    const anomalies = Object.values(st.anomalies || {});
    if (anomalies.some((a) => !a.photographed)) {
      st.diagnosisError =
        'Mühürlemeden önce [4] Fotoğraf Makinesi ile olay yerindeki tüm çevresel anomalileri fotoğrafla.';
      this.audio.playViolationSting();
      this.pushHudState(true);
      return;
    }

    if (anomalies.some((a) => !a.selectedTag || a.selectedTag !== a.correctTag)) {
      st.diagnosisError =
        'Fotoğraflanan olay yeri anomalilerinden biri eksik veya yanlış etiketlenmiş. Kanıt etiketlerini kontrol et.';
      this.audio.playViolationSting();
      this.pushHudState(true);
      return;
    }

    if (anomalies.some((a) => !a.linkedZone || a.linkedZone !== a.correctZone)) {
      st.diagnosisError =
        'Olay yeri fotoğrafı yanlış otopsi bulgusuyla eşleştirilmiş. Anatomik bulguyla çapraz referansını düzelt.';
      this.audio.playViolationSting();
      this.pushHudState(true);
      return;
    }

    if (anomalies.some((a) => !st.zones[a.linkedZone as AutopsyZoneId]?.externalFound)) {
      st.diagnosisError = 'Eşleştirdiğin anatomik bölge henüz büyüteçle incelenmemiş.';
      this.audio.playViolationSting();
      this.pushHudState(true);
      return;
    }

    if (st.selectedCause !== diag.correctCause || st.selectedTime !== diag.correctTime) {
      st.diagnosisError =
        'Ölüm nedeni veya ölüm saati adli bulgularla örtüşmüyor. Bölge notlarını tekrar oku.';
      this.audio.playViolationSting();
      this.pushHudState(true);
      return;
    }

    this.sealCase(caseId, 'forensic');
  }

  private sealCase(caseId: AutopsyCaseId, method: 'registry' | 'forensic'): void {
    const st = this.autopsyCases[caseId];
    const diag = AUTOPSY_DIAGNOSIS[caseId];
    st.completed = true;
    st.completionMethod = method;
    st.selectedCause = diag.correctCause;
    st.selectedTime = diag.correctTime;
    st.diagnosisError = null;
    this.registryCaseId = null;
    const clue = this.clues.find((c) => c.id === diag.unlockClueId);
    if (clue) clue.discovered = true;

    if (caseId === 'case_arif') {
      this.autopsyCases.case_mahmut.unlocked = true;
    } else if (caseId === 'case_mahmut') {
      if (this.act < 3) this.act = 3;
    } else if (caseId === 'case_unknown') {
      if (this.act < 5) this.act = 5;
      this.dreadLevel = Math.min(100, this.dreadLevel + 22);
    }

    this.activeAutopsyCaseId = null;
    this.hoveredAutopsyZone = null;
    this.hoveredAutopsyAnomalyId = null;
    this.cameraFlashAlpha = 0;
    this.syncVisualMeshes();
    this.triggerAutoSave(true);
    this.showCaption(method === 'registry' ? DELIVERY_FILES[caseId].note : diag.summaryText, 6.8);
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }

  private captureCrimeSceneSnapshot(clientX: number, clientY: number): string | undefined {
    try {
      const glCanvas = this.renderer.domElement;
      const rect = glCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return undefined;

      if (!this.snapshotCanvas) {
        this.snapshotCanvas = document.createElement('canvas');
        this.snapshotCanvas.width = 220;
        this.snapshotCanvas.height = 140;
      }
      const ctx = this.snapshotCanvas.getContext('2d');
      if (!ctx) return undefined;

      // Render synchronously with the camera flash active so the frame buffer is populated before reading
      this.renderFrame();

      const scaleX = glCanvas.width / rect.width;
      const scaleY = glCanvas.height / rect.height;
      const centerX = (clientX - rect.left) * scaleX;
      const centerY = (clientY - rect.top) * scaleY;

      const cropW = Math.min(glCanvas.width, Math.max(180, glCanvas.width * 0.42));
      const cropH = cropW * (140 / 220);
      const sx = THREE.MathUtils.clamp(centerX - cropW * 0.5, 0, Math.max(0, glCanvas.width - cropW));
      const sy = THREE.MathUtils.clamp(centerY - cropH * 0.5, 0, Math.max(0, glCanvas.height - cropH));

      ctx.drawImage(glCanvas, sx, sy, cropW, cropH, 0, 0, 220, 140);
      return this.snapshotCanvas.toDataURL('image/jpeg', 0.72);
    } catch {
      return undefined;
    }
  }

  private handleAutopsyCanvasClick(clientX: number, clientY: number): void {
    if (!this.activeAutopsyCaseId) return;
    const body = this.world.autopsyBodies[this.activeAutopsyCaseId];
    const st = this.autopsyCases[this.activeAutopsyCaseId];
    if (!body || !st) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_pointerNdc, this.camera);

    if (this.activeAutopsyTool === 'camera') {
      _raycaster.layers.set(AUTOPSY_ANOMALY_LAYER);
      _raycaster.far = 8.0;
      const hits = _raycaster.intersectObjects(Object.values(body.anomalyMeshes), false);
      if (hits.length === 0) {
        this.showCaption(
          'Kadrajda çevresel anomali yok. Kamera açısını değiştirip (Zemin & İzler / Oda Çevresi) tekrar dene.',
          3.4,
        );
        return;
      }

      const anomalyId = hits[0].object.userData.autopsyAnomalyId as string;
      const anomaly = st.anomalies?.[anomalyId];
      if (!anomaly) return;

      const anchorPair = this.world.autopsyLights.anchors[this.activeAutopsyCaseId];
      anchorPair.flashAnchor.getWorldPosition(this.world.autopsyLights.flashLight.position);
      this.world.autopsyLights.flashLight.intensity = 6.0;
      this.cameraFlashAlpha = 0.85;
      this.audio.playCameraShutter();

      const photoUrl = this.captureCrimeSceneSnapshot(clientX, clientY);
      anomaly.photographed = true;
      if (photoUrl) anomaly.photoDataUrl = photoUrl;
      st.diagnosisError = null;

      this.showCaption(
        `Olay yeri fotoğrafı çekildi: ${anomaly.label}. Sağdan etiketleyip otopsi bulgusuyla eşleştir.`,
        4.8,
      );
      this.syncVisualMeshes();
      this.pushHudState(true);
      return;
    }

    _raycaster.layers.set(AUTOPSY_LAYER);
    _raycaster.far = 6.0;

    const hits = _raycaster.intersectObjects(Object.values(body.zoneMeshes), false);
    if (hits.length === 0) return;

    const zoneId = hits[0].object.userData.autopsyZoneId as AutopsyZoneId;
    const zone = st.zones[zoneId];
    if (!zone) return;

    if (this.activeAutopsyTool === 'magnifier') {
      zone.externalFound = true;
      this.audio.playExamineClick();
      this.showCaption(`${zone.zoneLabel}: ${zone.externalNote}`, 4.8);
    } else if (this.activeAutopsyTool === 'scalpel') {
      if (!zone.requiresScalpel) {
        this.showCaption(`${zone.zoneLabel} için kesi gerekmiyor — büyüteç veya forseps kullan.`, 3.2);
      } else {
        zone.externalFound = true;
        zone.incised = true;
        this.audio.playScalpelCut();
        this.showCaption(`Kesi açıldı (${zone.zoneLabel}): ${zone.internalNote}`, 5.2);
      }
    } else if (this.activeAutopsyTool === 'forceps') {
      if (!zone.requiresForceps) {
        this.showCaption(`${zone.zoneLabel} üzerinde çıkarılacak fiziksel örnek yok.`, 3.0);
      } else if (zone.requiresScalpel && !zone.incised) {
        this.showCaption('İç örneği almadan önce neşterle göğüs boşluğunu açmalısın.', 3.4);
      } else {
        zone.externalFound = true;
        zone.sampleExtracted = true;
        this.audio.playForcepsSample();
        this.showCaption(`Kanıt çıkarıldı: ${zone.sampleItemName}`, 4.5);
      }
    }

    this.syncVisualMeshes();
    this.pushHudState(true);
  }

  private requestPointerLockSafe(): void {
    if (this.disposed || this.isOverlayBlockingMove()) return;
    if (document.pointerLockElement === this.renderer.domElement) return;
    if (performance.now() - this.lastPointerLockExitTime < 1350) return;

    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as
        Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Fallback drag-look & arrow keys remain active
        });
      }
    } catch {
      // Fallback drag-look stays active if pointer lock is blocked
    }
  }

  private showCaption(text: string, durationSec = 4.5): void {
    this.captionText = text;
    this.captionTimeout = this.elapsedTime + durationSec;
    this.pushHudState(true);
  }

  private violateRule(ruleId: string, message: string): void {
    const rule = this.rules.find((r) => r.id === ruleId);
    if (rule && !rule.violated) {
      rule.violated = true;
    }
    this.violations += 1;
    this.dreadLevel = Math.min(100, this.dreadLevel + 26);
    this.audio.playViolationSting();
    this.showCaption(message, 5.5);
    this.pushHudState(true);
  }

  private hasEntry(id: string) {
    return this.clues.some((c) => c.id === id && c.discovered);
  }
  private nextNight() {
    return nextNightPage((id) => this.hasEntry(id));
  }
  private accessFromHere(id: string) {
    const p = this.playerPos;
    if (
      [
        'tenesir_slab',
        'vigil_candle',
        'gasil_drain',
        'gasil_shutter',
        'receiving_mahmut',
        'wash_mahmut',
        'wash_yolcu',
        'wash_soap',
        'wash_ewer',
        'duty_camphor',
        'duty_shroud',
        'dirty_bucket',
        'night_call',
        'night_tag',
      ].includes(id)
    )
      return this.isInsideGasilhane(p);
    if (id === 'autopsy_case_unknown') return this.isInsideCrypt(p);
    if (id === 'autopsy_case_mahmut') return this.isInsideClinic(p);
    if (id === 'clue_mill_ledger') return this.isInsideMill(p);
    if (id === 'item_gulsuyu' || id === 'clue_serife_letter') return this.isInsideAbandoned(p);
    if (['item_kafur', 'clue_muhtar_note', 'clue_crash_report', 'clue_photo'].includes(id))
      return this.isInsideMuhtar(p);
    const room = insideOutpost(p.x, p.z);
    if (id === 'night_drawing' || id === 'night_register' || id === 'night_bag' || id === 'night_roll' || id === 'seyir_tahta') return room === 'school';
    if (id === 'night_verdict' || id === 'night_ticket' || id === 'night_spool') return room === 'station';
    if (id === 'night_line' || id === 'night_echo') return room === 'exchange';
    if (id === 'seyir_sef') return !room && this.world.keeper.root.visible;
    if (id === 'night_bell' || id === 'night_signal' || id === 'seyir_peron' || id === 'seyir_abone')
      return !room;
    return true;
  }
  public closeNightPage() {
    if (!this.nightPage) return;
    this.nightPage = null;
    this.requestPointerLockSafe();
    this.pushHudState(true);
  }
  public soundNightKey(value: number) {
    if (this.nightPage === 'night_bell') this.audio.playSchoolBell(value === 1);
    else if (this.nightPage === 'night_line') this.audio.playExamineClick();
  }
  public fileNightPage(input: number[]) {
    const id = this.nightPage;
    if (
      this.screen !== 'playing' ||
      this.act < 6 ||
      !id ||
      id !== this.nextNight() ||
      !correctPage(id, input, this.puzzleSeed)
    )
      return false;
    this.clues.find((c) => c.id === id)!.discovered = true;
    this.nightPage = null;
    this.activeInteractId = null;
    this.activeInteractLabel = null;
    this.act = nightAct((k) => this.hasEntry(k));
    if (id === 'night_call') this.finalCall = input[0] === 0 ? 'report' : 'farewell';
    this.syncVisualMeshes();
    this.triggerAutoSave(true);
    if (id === 'night_call') {
      this.showCaption('Hat açıldı. İstasyondaki son perona ulaş ve köyden kaç.', 7);
      this.requestPointerLockSafe();
      this.pushHudState(true);
      return true;
    }
    if (id === 'night_line') this.audio.playTelephone();
    else if (id === 'night_bell') this.audio.playFloorboardCreak(0.85);
    else if (id === 'night_spool') this.audio.playWhisper(0.8);
    else this.audio.playPaperFlip();
    this.showCaption(nightPageFor(id, this.puzzleSeed).entry, 6);
    this.requestPointerLockSafe();
    this.pushHudState(true);
    return true;
  }

  private activeDuty(): FuneralDutyState|null {
    return this.funeralDuty && this.funeralDuty.body!=='done' ? this.funeralDuty : null;
  }

  private dutyTarget(id:string):string|null {
    return ({transport_bed:'arrival',tenesir_slab:'slab',vigil_candle:'candle',wash_soap:'soap',wash_ewer:'ewer',dirty_bucket:'bucket',gasil_drain:'drain',yard_drain:'discard',duty_camphor:'camphor',duty_shroud:'shroud',duty_burial:'cemetery'} as Record<string,string>)[id] ?? null;
  }

  private performDuty(id:string,work=false):void {
    const duty=this.activeDuty();if(!duty)return;
    const before=duty.night, result=interactRitual(duty,id,isEvening(this.survivalSeconds),work);
    if(duty.held!=='empty'||duty.body==='carrying'||duty.body==='burialCarry')this.putAwayCandle();
    if(duty.night>before)this.survivalSeconds=(Math.floor(this.survivalSeconds/SECONDS_PER_DAY)+1)*SECONDS_PER_DAY;
    if(id==='slab'&&work){
      const tool=duty.held;
      this.startWashAnimation(tool==='soap'?'soap':tool==='ewer'?'ewer':tool==='camphor'?'camphor':tool==='shroud'?'shroud':'cloth');
    }else if(id==='drain'||id==='discard')this.startWashAnimation('bucket');
    if(id==='slab'||id==='drain'||id==='discard')this.audio.playWaterPour();else this.audio.playPickup();
    this.showCaption(result,5);this.syncVisualMeshes();this.triggerAutoSave(false);
    if(duty.body==='done'){this.finishFuneralDuty();return;}
    this.pushHudState(true);
  }

  private finishFuneralDuty():void {
    this.screen='ending_peace';
    this.endingReason='Beş cenazeyi de usulünce hazırlayıp defnettin. Kuzdağ’daki gassallık vazifen sona erdi.';
    if(document.pointerLockElement===this.renderer.domElement)document.exitPointerLock();
    this.audio.playDawnSereneChord();
    this.pushHudState(true);
  }

  private finishDutyWork():void {
    if(!this.dutyWork || !this.activeDuty() || this.activeInteractId!=='tenesir_slab')return;
    this.dutyWork=null;this.performDuty('slab',true);
  }

  private getInteractLabel(id: string): string | null {
    if (!this.accessFromHere(id)) return null;
    const duty=this.activeDuty();
    if(duty){
      if(id==='wash_mahmut'||id==='wash_yolcu'||id==='night_tag')return null;
      const target=this.dutyTarget(id);
      if(target){
        if(target==='arrival')return duty.body==='arrival'?(isEvening(this.survivalSeconds)?'[E] Cenazeyi sedyeden al':'Cenaze gece gelecek'):null;
        if(target==='cemetery')return duty.body==='burialCarry'?'[E] Cenazeyi defnet':null;
        if(target==='slab')return duty.body==='carrying'?'[E] Cenazeyi teneşire yerleştir':duty.body!=='slab'?null:duty.stage===6?'[E] Kefenli cenazeyi kaldır':`[F] ${ritualObjective(duty)}${duty.stage<3?' · A / D':''}`;
        if(target==='candle')return duty.body==='slab'&&!duty.candle?'[E] Sabır mumunu yak':null;
        if(target==='bucket')return duty.body==='slab'&&duty.dirty?'[E] Kirli su kovasını al / bırak':null;
        if(target==='drain'||target==='discard')return duty.dirty&&duty.held==='bucket'?(target==='drain'?'[E] Kirli suyu gidere dök':'[E] Kirli suyu dışarı dök'):null;
        if(duty.body!=='slab')return null;
        const names:Record<string,string>={soap:'Sabun',ewer:'İbrik',camphor:'Kâfur',shroud:'Kefen'};
        return names[target]?`[E] ${names[target]} ${duty.held===target?'yerine bırak':'al'}`:null;
      }
    }
    if(id==='duty_camphor'||id==='duty_shroud'||id==='duty_burial')return null;
    if(id==='transport_bed'&&!this.funeralDuty&&this.act>=6&&this.bodyTransport==='delivered')return '[E] Gassallık vazifesine başla';
    if (id === 'mosque_door') return `[E] Cami kapısını ${this.mosqueDoorOpen ? 'kapat' : 'aç'}`;
    if (id === 'transport_bed') {
      if(this.initialBody==='bed')return '[E] Cenazeyi sedyeden al';
      if(this.initialBody==='carried')return '[E] Cenazeyi sedyeye geri bırak';
      return this.bodyTransport === 'carried' ? '[E] Cenazeyi nakil sedyesine yerleştir' : null;
    }
    if (id.startsWith('outpost_door_')) {
      const name = id.slice('outpost_door_'.length) as Outpost;
      const door = this.world.outpostDoors[name];
      return door ? `[E] ${OUTPOSTS[name].name} kapısını ${door.open ? 'kapat' : 'aç'}` : null;
    }
    if (id.startsWith('home_door_')) {
      const home = this.world.homes[Number(id.slice('home_door_'.length))];
      return home ? `[E] Ev kapısını ${home.open ? 'kapat' : 'aç'}` : null;
    }
    if (isNightId(id)) {
      if (this.act < 6 || (id !== this.nextNight() && !this.hasEntry(id))) return null;
      const quiet = nightStealthPrompt(id, this.isCrouching, this.candleLit);
      if (quiet && !this.hasEntry(id)) return quiet;
      return `[E] ${this.hasEntry(id) ? 'Kaydı yeniden oku' : PAGES[id].prompt}`;
    }
    if (Object.hasOwn(FIELD_NOTES, id))
      return `[E] ${FIELD_NOTES[id as keyof typeof FIELD_NOTES].title} · İncele`;
    if (id === 'wash_soap' || id === 'wash_ewer') {
      const tool = id === 'wash_soap' ? 'soap' : 'ewer';
      const collected = this.inventory.find(i => i.id === (tool === 'soap' ? 'sabun' : 'ibrik'))?.collected;
      if (!collected || this.act < 2) return null;
      const name = tool === 'soap' ? 'sabunu' : 'temiz su ibriğini';
      return this.heldWashTool === tool ? `[E] ${name} yerine bırak` : this.heldWashTool === 'empty' ? `[E] ${name} eline al` : 'Önce elindeki malzemeyi bırak';
    }
    if (id === 'dirty_bucket') return this.dirtyBasinReady && !this.dirtyBasinDrained ? this.heldWashTool === 'empty' ? '[E] Kirli su kovasını iki elinle al' : this.heldWashTool === 'dirty' ? '[E] Kirli su kovasını yerine bırak' : 'Önce elindeki malzemeyi bırak' : null;
    if (id === 'receiving_mahmut')
      return this.world.receiving.mahmut.visible ? '[E] Şoför Mahmut’un nakil fişini oku' : null;
    if (id === 'wash_mahmut' || id === 'wash_yolcu') {
      const who = id === 'wash_mahmut' ? 'mahmut' : 'yolcu';
      if (!this.world.receiving[who].visible || (who === 'yolcu' && !this.hasEntry('night_tag'))) return null;
      const stage = this.extraWashes[who];
      return stage < 4 ? `[F] ${who === 'mahmut' ? 'Mahmut' : 'Yolcu'} · ${washInstruction(stage, this.soapAppliedFor === who)}${stage<3?' · A / D':''}` : null;
    }
    if (id.startsWith('npc_')) {
      const npcId = id.replace('npc_', '') as NpcId;
      const def = VILLAGE_NPCS[npcId];
      return def ? `[E] ${def.name} ile Konuş` : null;
    }

    if (id.startsWith('item_')) {
      const invId = id.replace('item_', '');
      const item = this.inventory.find((i) => i.id === invId);
      if (!item || item.collected) return null;
      if (invId === 'gulsuyu' && this.act < 3) return null;
      if (invId === 'kafur' && this.act < 4) return null;
      return `[E] ${item.name} Al`;
    }

    switch (id) {
      case 'gasil_door':
        return this.gasilDoorOpen ? '[E] Gasilhane Kapısını Kapat' : '[E] Gasilhane Kapısını Aç';
      case 'abandoned_door':
        return this.act < 3
          ? 'Kapı Sürgülü (Bölüm III’te açılabilir)'
          : this.abandonedDoorOpen
            ? '[E] Eski Ev Kapısını Kapat'
            : '[E] Eski Ev Kapısını Aç';
      case 'muhtar_door':
        return this.act < 4
          ? 'Kapı Kilitli (Önce Katip Kenan ile yüzleş)'
          : this.muhtarDoorOpen
            ? '[E] Muhtarlık Kapısını Kapat'
            : '[E] Muhtarlık Kapısını Aç';
      case 'clinic_door': {
        const hasKey = this.inventory.find((i) => i.id === 'clinic_key')?.collected;
        if (!hasKey) return 'Sağlık Ocağı Kilitli (Bekçi Hasan’dan anahtar al)';
        return this.clinicDoorOpen ? '[E] Sağlık Ocağı Kapısını Kapat' : '[E] Sağlık Ocağı Kapısını Aç';
      }
      case 'mill_door':
        return this.millDoorOpen ? '[E] Su Değirmeni Kapısını Kapat' : '[E] Su Değirmeni Kapısını Aç';
      case 'crypt_door': {
        const hasCryptKey = this.inventory.find((i) => i.id === 'crypt_key')?.collected;
        if (!hasCryptKey) return 'Taş Mahzen Kilitli (Mezarcı İdris’ten anahtar al)';
        return this.cryptDoorOpen ? '[E] Taş Mahzen Kapısını Kapat' : '[E] Taş Mahzen Kapısını Aç';
      }
      case 'gasil_shutter':
        return this.shutterClosed ? '[E] Kepengi Arala' : '[E] Ahşap Kepengi Kapat';
      case 'autopsy_case_mahmut':
        if (this.autopsyCases.case_mahmut.completed) {
          return '[E] Şoför Mahmut Dosyasını Tekrar İncele';
        }
        return '[E] Şoför Mahmut’un Teslim Dosyasını Aç';
      case 'autopsy_case_unknown':
        if (this.autopsyCases.case_unknown.completed) {
          return '[E] İsimsiz Yolcu Dosyasını Tekrar İncele';
        }
        return '[E] İsimsiz Yolcunun Dosyasını Aç';
      case 'tenesir_slab': {
        if(this.initialBody==='bed')return null;
        if(this.initialBody==='carried')return '[E] Cenazeyi teneşire yerleştir';
        if (!this.autopsyCases.case_arif.completed) {
          return '[E] Hacı Arif Efendi’nin Teslim Dosyasını Aç';
        }
        if (this.act === 1) {
          const ready = ['defter', 'kefen', 'sabun', 'ibrik'].every(
            (req) => this.inventory.find((i) => i.id === req)?.collected,
          );
          return ready ? '[E] Gusül Hazırlığına Başla' : 'Önce köydeki 4 malzemeyi topla';
        }
        if (this.bodyRisen) return 'Sabır mumunu yak; cenaze teneşire geri uzansın';
        if (this.act === 2) {
          if (!this.stepPrepDone) return '[E] Örtüyü (Setr-i Avret) Ser ve Suyu Hazırla';
          if (!this.stepWashDone) return `[F] ${washInstruction(this.washStage, this.soapAppliedFor === 'arif')}${this.washStage<3?' · A / D':''}`;
          if (this.windowAnomalyActive && !this.shutterClosed) return 'Önce pencere kepengini kapat!';
          if (!this.dirtyBasinDrained) return 'Önce kirli su leğenini iç gidere boşalt';
          return 'Bekçi Hasan’dan Sağlık Ocağı Anahtarını alıp Şoför Mahmut’u incele';
        }
        if (this.act === 3) {
          return 'Değirmen & Viraj kanıtlarını topla, Katip Kenan ile yüzleş';
        }
        if (this.act === 4) {
          return 'Mezarlık Taş Mahzende 3. vakayı çöz ve Muhtarlıktan Kafur al';
        }
        if (this.act === 5) {
          const hasKafur = this.inventory.find((i) => i.id === 'kafur')?.collected;
          const hasGulsuyu = this.inventory.find((i) => i.id === 'gulsuyu')?.collected;
          if (!hasKafur) return 'Önce Muhtarlık odasından Kafur Kavanozunu al';
          if (!hasGulsuyu) return 'Önce Eski Köy Evinden Gülsuyu & Havlu al';
          if (!this.stepFinalCamphorDone) return '[E] Kafurlu Su ile Üç Kez Son Durulamayı Yap';
          if (!this.stepDryDone) return '[E] Temiz Havlu ve Gülsuyu ile Kurula';
          if (!this.stepShroudDone) return '[E] Kefenle ve Baş-Bel-Ayak Bağlarını Bağla';
          if (this.bodyTransport === 'slab') return '[E] Kefenli cenazeyi dikkatle kaldır';
          if (this.bodyTransport === 'carried') return '[E] Cenazeyi teneşire geri bırak';
        }
        return null;
      }
      case 'gasil_drain':
        return this.dirtyBasinReady && !this.dirtyBasinDrained
          ? this.heldWashTool === 'dirty' ? '[E] Kirli Suyu Taş Gidere Boşalt' : 'Önce kirli su kovasını al'
          : null;
      case 'yard_drain':
        return this.dirtyBasinReady && !this.dirtyBasinDrained
          ? this.heldWashTool === 'dirty' ? '[E] Kirli Suyu Avlu Oluğuna Dök' : 'Önce kirli su kovasını al'
          : null;
      case 'vigil_candle':
        return this.act < 2 ? null : !this.vigilLit ? '[E] Başucunda Sabır Mumunu Yak' : this.candleOil < 100 ? '[E] Gaz lambası haznesinden mum yağını doldur' : null;
      case 'clue_serife_letter':
        return this.act >= 3 ? '[E] Şerife Nine’nin Mektubunu Oku' : null;
      case 'clue_mill_ledger':
        return '[E] Değirmenin Eski Defterini Oku';
      case 'clue_crash_manifest':
        return '[E] Minibüs Enkazındaki Yolcu Listesini Al';
      case 'clue_muhtar_note':
        return this.act >= 4 ? '[E] Muhtarın Son Tutanağını Oku' : null;
      case 'clue_crash_report':
        return this.act >= 4 ? '[E] Jandarma Telsiz Kaydını İncele' : null;
      case 'clue_photo':
        return this.act >= 4 ? '[E] Duvar Fotoğrafını İncele' : null;
      default:
        return null;
    }
  }

  private manualWashTarget(): {id:string;who:WashPerson;stage:number}|null {
    const id=this.activeInteractId;
    if(this.activeDuty())return null;
    if(id==='tenesir_slab'&&this.act===2&&this.stepPrepDone&&!this.stepWashDone&&!this.bodyRisen)
      return {id,who:'arif',stage:this.washStage};
    if(id==='wash_mahmut'||id==='wash_yolcu'){
      const who=id==='wash_mahmut'?'mahmut':'yolcu';
      if(this.world.receiving[who].visible&&(who!=='yolcu'||this.hasEntry('night_tag'))&&this.extraWashes[who]<4)
        return {id,who,stage:this.extraWashes[who]};
    }
    return null;
  }

  private finishManualWash(): void {
    if(!this.manualWash || this.manualWashTarget()?.id!==this.manualWash.id)return;
    this.manualWash=null;this.finishingManualWash=true;
    try {this.handleInteract();} finally {this.finishingManualWash=false;}
  }

  private handleInteract(): void {
    if (!this.activeDuty() && !this.finishingManualWash && this.manualWashTarget()) {
      this.showCaption('F tuşunu basılı tut; yıkarken A ve D tuşlarına sırayla bas.',3.5);return;
    }
    if (this.screen !== 'playing' || this.isOverlayBlockingMove() || this.scareFigure || !this.activeInteractId) return;
    const id = this.activeInteractId;

    if (!this.getInteractLabel(id)) return;
    if(id==='transport_bed'&&!this.funeralDuty&&this.act>=6&&this.bodyTransport==='delivered'){
      if(this.heldWashTool!=='empty'){this.showCaption('Vazifeye başlamadan önce elindeki malzemeyi yerine bırak.',4);return;}
      this.putAwayCandle();
      this.funeralDuty=newRitual();this.syncVisualMeshes();this.triggerAutoSave(false);
      this.showCaption(ritualObjective(this.funeralDuty,isEvening(this.survivalSeconds)),6);this.pushHudState(true);return;
    }
    const duty=this.activeDuty(), dutyTarget=this.dutyTarget(id);
    if(duty&&dutyTarget){this.performDuty(dutyTarget);return;}
    if (id === 'mosque_door') {
      this.mosqueDoorOpen = !this.mosqueDoorOpen;
      this.audio.playDoorCreak();
      this.triggerAutoSave(false);
      this.pushHudState(true);
      return;
    }
    if(id==='transport_bed' && this.initialBody!=='slab'){
      if(this.heldWashTool!=='empty'){this.showCaption('Önce elindeki malzemeyi yerine bırak.',4);return;}
      this.putAwayCandle();this.initialBody=this.initialBody==='bed'?'carried':'bed';
      this.showCaption(this.initialBody==='carried'?'Cenazeyi gasilhaneye götür ve teneşire yerleştir.':'Cenaze sedyeye geri bırakıldı.',5);
      this.audio.playPickup();this.syncVisualMeshes();this.triggerAutoSave(false);this.pushHudState(true);return;
    }
    if(id==='tenesir_slab' && this.initialBody==='carried'){
      this.initialBody='slab';this.audio.playPickup();this.syncVisualMeshes();
      this.showCaption('Cenaze teneşire yerleştirildi. Teslim dosyasını inceleyebilirsin.',5);
      this.triggerAutoSave(false);this.pushHudState(true);return;
    }
    if (id === 'transport_bed' && this.bodyTransport === 'carried') {
      this.bodyTransport = 'delivered';
      this.act = 6;
      this.audio.playTelephone();
      this.syncVisualMeshes();
      this.showCaption('Cenaze teslim edildi. Yeni gassallık vazifesine bu sedyeden başlayabilir veya Kuzdağ kayıtlarını incelemeye devam edebilirsin.', 8);
      this.triggerAutoSave(true); this.pushHudState(true);
      return;
    }
    if (id.startsWith('outpost_door_')) {
      const door = this.world.outpostDoors[id.slice('outpost_door_'.length) as Outpost];
      if (!door) return;
      door.open = !door.open;
      this.audio.playDoorCreak();
      this.triggerAutoSave(false);
      this.pushHudState(true);
      return;
    }
    if (id.startsWith('home_door_')) {
      const home = this.world.homes[Number(id.slice('home_door_'.length))];
      if (!home) return;
      home.open = !home.open;
      this.triggerAutoSave(false);
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }
    if (isNightId(id)) {
      const quiet = nightStealthPrompt(id, this.isCrouching, this.candleLit);
      if (quiet && !this.hasEntry(id)) {
        this.showCaption(quiet, 3.5);
        return;
      }
      this.nightPage = id;
      this.keys = {};
      this.virtualMoveX = this.virtualMoveY = 0;
      this.virtualSprint = this.rightMouseDown = this.isDraggingLook = false;
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
      if (id === 'night_call') this.audio.playTelephone();
      else this.audio.playPaperFlip();
      this.pushHudState(true);
      return;
    }
    if (Object.hasOwn(FIELD_NOTES, id)) {
      const c = this.clues.find((c) => c.id === id)!;
      if (!c.discovered) {
        c.discovered = true;
        this.triggerAutoSave(true);
      }
      if (id === 'seyir_sef') this.audio.playWhisper(0.85);
      else this.audio.playPaperFlip();
      this.showCaption(c.body, 6);
      return;
    }
    if (id === 'wash_soap' || id === 'wash_ewer') {
      const tool = id === 'wash_soap' ? 'soap' : 'ewer';
      if (this.heldWashTool !== 'empty' && this.heldWashTool !== tool) { this.showCaption('Önce elindeki malzemeyi yerine bırak.', 3); return; }
      this.heldWashTool = this.heldWashTool === tool ? 'empty' : tool;
      if (this.heldWashTool !== 'empty') this.putAwayCandle();
      this.washAnim = 0; this.syncVisualMeshes();
      this.audio.playPickup(); this.triggerAutoSave(false); this.pushHudState(true); return;
    }
    if (id === 'dirty_bucket') {
      if (!this.dirtyBasinReady || this.dirtyBasinDrained || !['empty', 'dirty'].includes(this.heldWashTool)) return;
      const taking = this.heldWashTool === 'empty';
      this.putAwayCandle(); this.heldWashTool = taking ? 'dirty' : 'empty'; this.washAnim = 0;
      this.syncVisualMeshes(); this.audio.playPickup(); this.showCaption(taking ? 'Kirli suyu aldın. İçerideki taş gidere taşı.' : 'Kirli su kovasını yerine bıraktın.', 4);
      this.triggerAutoSave(false); this.pushHudState(true); return;
    }
    if (id === 'wash_mahmut' || id === 'wash_yolcu') {
      const who = id === 'wash_mahmut' ? 'mahmut' : 'yolcu';
      if (!this.world.receiving[who].visible || (who === 'yolcu' && !this.hasEntry('night_tag')) || this.extraWashes[who] >= 4) return;
      const stage = this.extraWashes[who];
      if (!this.performWashStep(who, stage)) return;
      this.extraWashes[who]++;
      this.audio.playWaterPour();
      this.showCaption(this.extraWashes[who] === 4 ? `${who === 'mahmut' ? 'Mahmut' : 'Yolcu'} için yıkama tamamlandı.` : 'Yıkama sürüyor; sıradaki adımı uygulamak için yeniden etkileşime gir.', 4);
      this.triggerAutoSave(false); this.pushHudState(true); return;
    }
    if (id === 'receiving_mahmut') {
      this.showCaption(
        '072 · Şoför Mahmut. Sağlık ocağından mühürlü olarak alındı. Teslim alan: Bekçi Hasan.',
        5,
      );
      return;
    }
    // 0. NPCs
    if (id.startsWith('npc_')) {
      const npcId = id.replace('npc_', '') as NpcId;
      this.startDialogue(npcId);
      return;
    }

    // 1. Pickups
    if (id.startsWith('item_')) {
      const invId = id.replace('item_', '');
      const item = this.inventory.find((i) => i.id === invId);
      if (!item || item.collected) return;
      if (this.heldWashTool !== 'empty') { this.showCaption('Önce elindeki malzemeyi yerine bırak.', 3); return; }
      if (invId === 'gulsuyu' && this.act < 3) return;
      if (invId === 'kafur' && this.act < 4) return;

      item.collected = true;
      if (invId === 'sabun' || invId === 'ibrik' || invId === 'gulsuyu') { this.putAwayCandle(); this.startWashAnimation(invId === 'sabun' ? 'soap' : invId === 'ibrik' ? 'ewer' : 'cloth'); }
      this.audio.playPickup();
      this.syncVisualMeshes();

      if (invId === 'defter') {
        this.candleLit = true;
        this.handCandle.root.visible = true;
        this.unlockGlossaryEntry('lore_arif_alone');
        this.showCaption('Gassalın Defteri ve mumu alındı. [Tab] ile Harita/Sözlük/Kuralları aç.', 5.0);
      } else if (invId === 'gulsuyu') {
        this.candleOil = 100;
        this.showCaption('Gülsuyu, temiz havlu ve yedek mum yağı alındı!', 4.6);
      } else if (invId === 'mill_toxin') {
        this.unlockGlossaryEntry('lore_serife_boganak');
        this.showCaption('Değirmen kıyısından Boğanak Otu numunesi toplandı!', 4.4);
      } else if (invId === 'kafur') {
        const torn = this.clues.find((c) => c.id === 'clue_torn_page');
        if (torn) torn.discovered = true;
        if (this.autopsyCases.case_unknown.completed && this.act < 5) {
          this.act = 5;
        }
        this.showCaption(
          'Kafur kavanozu ve yırtık sayfa alındı! Gasilhanede Son Vazifeyi tamamla.',
          5.6,
        );
      } else {
        this.showCaption(`${item.name} alındı.`, 3.0);
      }

      if (
        this.act === 1 &&
        ['defter', 'kefen', 'sabun', 'ibrik'].every(
          (r) => this.inventory.find((i) => i.id === r)?.collected,
        )
      ) {
        this.showCaption(
          'Hazırlık malzemeleri tamam. Gasilhanede teslim dosyasını mühürle ve gusle başla.',
          5.0,
        );
      }
      this.triggerAutoSave(true);
      this.pushHudState(true);
      return;
    }

    // 2. Doors & Shutters
    if (id === 'gasil_door') {
      this.gasilDoorOpen = !this.gasilDoorOpen;
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }

    if (id === 'abandoned_door') {
      if (this.act < 3) {
        this.showCaption('Eski evin kapısı içeriden sürgülü (Bölüm III’te açılır).', 2.8);
        return;
      }
      this.abandonedDoorOpen = !this.abandonedDoorOpen;
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }

    if (id === 'muhtar_door') {
      if (this.act < 4) {
        this.showCaption('Önce Eski Su Değirmeni kanıtıyla Katip Kenan’la yüzleşmelisin.', 3.2);
        return;
      }
      this.muhtarDoorOpen = !this.muhtarDoorOpen;
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }

    if (id === 'clinic_door') {
      const hasKey = this.inventory.find((i) => i.id === 'clinic_key')?.collected;
      if (!hasKey) {
        this.showCaption('Sağlık Ocağı kilitli. Önce Vaka I bulgularını Bekçi Hasan’a götür.', 3.4);
        return;
      }
      this.clinicDoorOpen = !this.clinicDoorOpen;
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }

    if (id === 'mill_door') {
      this.millDoorOpen = !this.millDoorOpen;
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }

    if (id === 'crypt_door') {
      const hasCryptKey = this.inventory.find((i) => i.id === 'crypt_key')?.collected;
      if (!hasCryptKey) {
        this.showCaption('Taş Mahzen kilitli. Mezarlık Tepesindeki Mezarcı İdris ile konuş.', 3.4);
        return;
      }
      this.cryptDoorOpen = !this.cryptDoorOpen;
      this.audio.playDoorCreak();
      this.pushHudState(true);
      return;
    }

    if (id === 'gasil_shutter') {
      this.shutterClosed = !this.shutterClosed;
      this.audio.playDoorCreak();
      if (this.shutterClosed && this.windowAnomalyActive) {
        this.windowAnomalyActive = false;
        this.windowAnomalyResolved = true;
        this.world.gasil.windowShadowFigure.visible = false;
        this.showCaption('Kepengi kapattın. Dışarıdaki tıklama kesildi.', 3.8);
      }
      this.pushHudState(true);
      return;
    }

    // 3. Vigil Candle
    if (id === 'vigil_candle') {
      if (this.act >= 2 && !this.vigilLit) {
        this.vigilLit = true;
        if (this.vigilTimer <= 0) this.vigilTimer = 180;
        const wasRisen = this.bodyRisen;
        this.bodyRisen = false;
        this.audio.playCandleToggle(true);
        this.syncVisualMeshes();
        this.showCaption(wasRisen ? 'Mum yanınca cenaze yavaşça teneşire geri uzandı.' : 'Başucunda Sabır Mumu yakıldı. Şimdi gecikmeden köye çıkabilirsin.', 5);
        this.triggerAutoSave(false);
        this.pushHudState(true);
      } else if (this.act >= 2 && this.candleOil < 100) {
        this.candleOil = 100;
        this.audio.playPickup();
        this.showCaption('Gasilhanedeki yedek yağla mumunu doldurdun.', 3.5);
        this.triggerAutoSave(false);
        this.pushHudState(true);
      }
      return;
    }

    // 4. Drains (Rule 2)
    if (id === 'gasil_drain' && this.dirtyBasinReady && !this.dirtyBasinDrained && this.heldWashTool === 'dirty') {
      this.dirtyBasinDrained = true;
      this.dirtyBasinReady = false; this.heldWashTool = 'empty';
      this.startWashAnimation('bucket');
      this.audio.playWaterPour();
      this.syncVisualMeshes();
      this.triggerAutoSave(true);
      this.showCaption(
        'Kirli suyu güvenle iç gidere boşalttın. Sabır Mumunu yak, sonra Bekçi Hasan’la görüş.',
        6.2,
      );
      this.pushHudState(true);
      return;
    }

    if (id === 'yard_drain' && this.dirtyBasinReady && !this.dirtyBasinDrained && this.heldWashTool === 'dirty') {
      this.dirtyBasinDrained = true;
      this.dirtyBasinReady = false; this.heldWashTool = 'empty';
      this.startWashAnimation('bucket');
      this.gasilBulbOut = true;
      this.unlockGlossaryEntry('anom_bulb');
      this.unlockGlossaryEntry('anom_drain');
      this.audio.playWaterPour();
      this.syncVisualMeshes();
      this.violateRule(
        'rule_water',
        'KURAL İHLALİ: Gece dışarıya kirli su döktün! Ampul patladı, yağmurun içinden soğuk bir uğultu yükseldi.',
      );
      // The rule violation has a visible consequence as well as the broken bulb.
      this.startCreatureScare(this.world.sisGozcusu);
      this.nextScareTime = this.elapsedTime + 45 + Math.random() * 45;
      this.triggerAutoSave(false);
      this.pushHudState(true);
      return;
    }

    // 5. Clues & Documents
    const clueIds = [
      'clue_serife_letter',
      'clue_mill_ledger',
      'clue_crash_manifest',
      'clue_muhtar_note',
      'clue_crash_report',
      'clue_photo',
    ];
    if (clueIds.includes(id)) {
      const clue = this.clues.find((c) => c.id === id);
      if (clue) {
        clue.discovered = true;
        this.audio.playPaperFlip();
        if (id === 'clue_serife_letter') {
          this.unlockGlossaryEntry('lore_serife_window');
        }
        if (id === 'clue_crash_report' || id === 'clue_crash_manifest') {
          this.dreadLevel = Math.min(100, this.dreadLevel + 14);
        }
        this.triggerAutoSave(true);
        this.showCaption(`${clue.title} deftere eklendi [Tab].`, 4.4);
        this.pushHudState(true);
      }
      return;
    }

    // 6. Forensic Autopsy Tables (Cases II & III)
    if (id === 'autopsy_case_mahmut') {
      this.openDeliveryFile('case_mahmut');
      return;
    }
    if (id === 'autopsy_case_unknown') {
      this.openDeliveryFile('case_unknown');
      return;
    }

    // 7. Marble Tenesir (Case I Autopsy -> Respectful Gusül Steps)
    if (id === 'tenesir_slab') {
      if (this.bodyRisen) { this.showCaption('Önce başucundaki Sabır Mumunu yak.', 3.5); return; }
      if (!this.autopsyCases.case_arif.completed) {
        this.openDeliveryFile('case_arif');
        return;
      }

      if (this.act === 1) {
        const ready = ['defter', 'kefen', 'sabun', 'ibrik'].every(
          (req) => this.inventory.find((i) => i.id === req)?.collected,
        );
        if (!ready) {
          this.showCaption('Önce köydeki 4 gusül malzemesini toplamalısın.', 3.2);
          return;
        }
        this.act = 2;
      }

      if (this.act === 2) {
        if (!this.stepPrepDone) {
          this.stepPrepDone = true;
          this.audio.playWaterPour();
          this.syncVisualMeshes();
          this.showCaption('Setr-i avret örtüsü serildi, ılık su hazırlandı.', 3.6);
        } else if (!this.stepWashDone) {
          if (!this.performWashStep('arif', this.washStage)) return;
          this.washStage++;
          this.audio.playWaterPour();
          if (this.washStage < 4) {
            this.showCaption(['Yüz ve eller özenle temizlendi.', 'Sağ taraf yıkandı; şimdi sol tarafa geç.', 'Sol taraf yıkandı; temiz suyla durula.'][this.washStage - 1], 3.5);
            this.triggerAutoSave(false);
            this.pushHudState(true);
            return;
          }
          this.stepWashDone = true;
          this.dirtyBasinReady = true;
          this.audio.playWaterPour();
          this.windowAnomalyActive = true;
          this.windowStareTimer = 0;
          this.windowWhisperFxTimer = 0;
          this.unlockGlossaryEntry('anom_window');
          this.dreadLevel = Math.min(100, this.dreadLevel + 18);
          this.syncVisualMeshes();
          this.audio.playWindowKnock();
          this.showCaption(
            'Sabunlu yıkama tamamlandı... Pencereye bir şey vurdu! Bakma, kepengi kapat!',
            5.6,
          );
        } else if (this.windowAnomalyActive && !this.shutterClosed) {
          this.showCaption('Önce sol duvardaki ahşap kepengi kapat!', 3.2);
        } else if (!this.dirtyBasinDrained) {
          this.showCaption('Leğendeki kirli suyu gasilhane içindeki taş gidere dök.', 3.6);
        } else {
          this.showCaption('Şimdi Sabır Mumunu yakıp Bekçi Hasan’dan Sağlık Ocağı Anahtarını al.', 4.4);
        }
        this.triggerAutoSave(false);
        this.pushHudState(true);
        return;
      }

      if (this.act === 5) {
        const hasKafur = this.inventory.find((i) => i.id === 'kafur')?.collected;
        const hasGulsuyu = this.inventory.find((i) => i.id === 'gulsuyu')?.collected;
        if (!hasKafur) {
          this.showCaption('Önce Muhtarlık odasından Kafur Kavanozunu getir.', 3.5);
          return;
        }
        if (!hasGulsuyu) {
          this.showCaption('Önce Eski Köy Evinden Gülsuyu & Temiz Havlu getir.', 3.5);
          return;
        }

        if (!this.stepFinalCamphorDone) {
          if (this.heldWashTool !== 'ewer') { this.showCaption('Önce temiz su ibriğini eline al.', 3); return; }
          this.rinseStage++;
          this.startWashAnimation('ewer');
          this.audio.playWaterPour();
          if (this.rinseStage < 3) {
            this.showCaption(`${this.rinseStage}. durulama tamamlandı; devam etmek için yeniden uygula.`, 3.5);
            this.triggerAutoSave(false);
            this.pushHudState(true);
            return;
          }
          this.stepFinalCamphorDone = true;
          this.showCaption(
            'Kafurlu suyla üç kez son durulama yapıldı. Şimdi havlu ve gülsuyu ile kurula.',
            4.2,
          );
        } else if (!this.stepDryDone) {
          if (this.heldWashTool !== 'empty') { this.showCaption('Önce ibriği yerine bırak ve ellerinle havluyu al.', 3); return; }
          this.putAwayCandle(); this.stepDryDone = true;
          this.startWashAnimation('cloth');
          this.audio.playPickup();
          this.showCaption('Kurulama ve gülsuyu tamamlandı. Son adım: kefenle ve bağları bağla.', 4.2);
        } else if (!this.stepShroudDone) {
          if (this.heldWashTool !== 'empty') { this.showCaption('Kefen için iki elini de boşalt.', 3); return; }
          this.putAwayCandle(); this.stepShroudDone = true;
          this.bodyRisen = false;
          this.syncVisualMeshes();
          this.showCaption('Kefen bağlandı. Cenazeyi kaldırıp kapı dışındaki nakil sedyesine taşı.', 6.5);
        } else if (this.bodyTransport !== 'delivered') {
          if (this.heldWashTool !== 'empty') { this.showCaption('Cenazeyi taşımadan önce malzemeyi bırak.', 3); return; }
          this.putAwayCandle();
          this.bodyTransport = this.bodyTransport === 'slab' ? 'carried' : 'slab';
          this.syncVisualMeshes();
          this.showCaption(this.bodyTransport === 'carried' ? 'Cenazeyi taşıyorsun. Dışarıdaki sedyeye götür.' : 'Cenaze teneşire geri bırakıldı.', 4);
        }
        this.triggerAutoSave(true);
        this.pushHudState(true);
      }
    }
  }

  private triggerEnding(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    const completedCases = (Object.values(this.autopsyCases) as AutopsyCaseState[]).filter(
      (c) => c.completed,
    ).length;
    const discoveredClues = this.clues.filter(
      (c) => c.discovered && c.id.startsWith('clue_') && c.id !== 'clue_kenan_confession',
    ).length;

    if (
      this.finalCall === 'report' &&
      this.violations <= 1 &&
      completedCases === 3 &&
      discoveredClues >= 6
    ) {
      this.screen = 'ending_truth';
      this.endingReason =
        'Hem halk inanışlarına sadık kaldın hem de üç cenaze dosyasını mühürleyip Katip Kenan’ın Boğanak komplosunu açığa çıkardın. Son perondan köyü terk ettin. Şafakta jandarma köye ulaştı; Hacı Arif de, 22:42’de yitip giden ruhun da huzura erdi.';
      this.audio.playDawnSereneChord();
      this.dreadLevel = 0;
      this.scene.background = new THREE.Color(0x2d3a4b);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x2d3a4b);
        this.scene.fog.density = 0.016;
      }
    } else if (this.violations <= 1) {
      this.screen = 'ending_peace';
      this.endingReason =
        'Son perondan köyü terk ettin. Halk inanışlarına ve son vazifene sadık kaldın. Yağmur dindi, doğudan sabah ezanı yükseldi.';
      this.audio.playDawnSereneChord();
      this.dreadLevel = 0;
      this.scene.background = new THREE.Color(0x2a3544);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x2a3544);
        this.scene.fog.density = 0.018;
      }
    } else {
      this.screen = 'ending_twist';
      this.endingReason =
        'Yasakları çiğnedin. Ahizeyi bırakırken elin bileğindeki saate çarptı — 22:42’de camı kırık durmuş saat. Virajda ölen yolcu sendin.';
      this.audio.playViolationSting();
    }
    this.pushHudState(true);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', this.onWebGlContextLost);
    canvas.addEventListener('webglcontextrestored', this.onWebGlContextRestored);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  private onWebGlContextLost = (e: Event): void => {
    e.preventDefault();
    this.isContextLost = true;
    this.softwareFence = null;
  };

  private onWebGlContextRestored = (): void => {
    this.isContextLost = false;
    this.postProcessing?.dispose();
    this.postProcessing = null;
    this.scene.environment = null;
    this.envTarget?.dispose();
    this.envTarget = null;
    this.effectsFailed = false;
    this.lastAppliedQualityKey = '';
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.syncQualityTierFromSettings();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.lastAppliedQualityKey = '';
    this.syncQualityTierFromSettings();
  };

  private onWindowBlur = (): void => {
    this.keys = {};
    this.isDraggingLook = false;
    this.rightMouseDown = false;
    this.isZooming = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (this.isPointerLocked && !locked) {
      this.manualWash=null;this.dutyWork=null;
      this.lastPointerLockExitTime = performance.now();
    }
    this.isPointerLocked = locked;
    this.pushHudState(true);
  };

  private onPointerLockError = (): void => {
    this.isPointerLocked = false;
    this.lastPointerLockExitTime = performance.now();
    this.pushHudState(true);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (
      this.screen !== 'playing' ||
      this.isNotebookOpen ||
      this.activeDialogueNpcId ||
      this.registryCaseId ||
      this.nightPage
    )
      return;
    this.audio.init();

    if (this.activeAutopsyCaseId) {
      if (e.button === 0) {
        this.handleAutopsyCanvasClick(e.clientX, e.clientY);
      }
      return;
    }

    if (e.button === 2) {
      this.rightMouseDown = true;
      return;
    }
    if (e.button === 0) {
      if (this.isPointerLocked) {
        if (this.activeInteractId) {
          this.handleInteract();
        }
      } else {
        this.requestPointerLockSafe();
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (
      this.screen !== 'playing' ||
      this.isNotebookOpen ||
      this.activeDialogueNpcId ||
      this.registryCaseId ||
      this.nightPage
    )
      return;

    if (this.activeAutopsyCaseId) {
      const body = this.world.autopsyBodies[this.activeAutopsyCaseId];
      if (!body) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.autopsyPanOffset.x = THREE.MathUtils.clamp(_pointerNdc.x * 0.08, -0.08, 0.08);
      this.autopsyPanOffset.y = THREE.MathUtils.clamp(_pointerNdc.y * 0.05, -0.05, 0.05);

      _raycaster.setFromCamera(_pointerNdc, this.camera);
      if (this.activeAutopsyTool === 'camera') {
        _raycaster.layers.set(AUTOPSY_ANOMALY_LAYER);
        _raycaster.far = 8.0;
        const hits = _raycaster.intersectObjects(Object.values(body.anomalyMeshes), false);
        const nextAnomaly =
          hits.length > 0 ? (hits[0].object.userData.autopsyAnomalyId as string) : null;
        if (nextAnomaly !== this.hoveredAutopsyAnomalyId || this.hoveredAutopsyZone !== null) {
          this.hoveredAutopsyAnomalyId = nextAnomaly;
          this.hoveredAutopsyZone = null;
          this.syncVisualMeshes();
        }
      } else {
        _raycaster.layers.set(AUTOPSY_LAYER);
        _raycaster.far = 6.0;
        const hits = _raycaster.intersectObjects(Object.values(body.zoneMeshes), false);
        const nextZone =
          hits.length > 0 ? (hits[0].object.userData.autopsyZoneId as AutopsyZoneId) : null;
        if (nextZone !== this.hoveredAutopsyZone || this.hoveredAutopsyAnomalyId !== null) {
          this.hoveredAutopsyZone = nextZone;
          this.hoveredAutopsyAnomalyId = null;
          this.syncVisualMeshes();
        }
      }
      return;
    }

    const sens = this.controlSettings.mouseSensitivity * (this.isZooming ? 0.55 : 1.0);
    const ySign = this.controlSettings.invertY ? -1 : 1;

    if (this.isPointerLocked) {
      this.targetYaw -= e.movementX * 0.0022 * sens;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - e.movementY * 0.0022 * sens * ySign,
        -1.28,
        1.28,
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (!this.hasLooked && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        this.hasLooked = true;
        this.pushHudState(true);
      }
      this.targetYaw -= dx * 0.0035 * sens;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - dy * 0.0035 * sens * ySign,
        -1.28,
        1.28,
      );
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.rightMouseDown = false;
    }
    if (e.button === 0) {
      this.isDraggingLook = false;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    // The modal owns Tab, Escape and form input while filing a record.
    if (
      this.nightPage ||
      this.registryCaseId ||
      (this.screen === 'paused' && document.querySelector('dialog[open]'))
    )
      return;
    const target = e.target as HTMLElement | null;
    const isTypingTarget =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement;

    if (isTypingTarget) {
      if (e.code === 'Escape') {
        target.blur();
      }
      return;
    }

    // Prevent browser shortcuts such as Ctrl+W where the browser permits it.
    if (this.screen === 'playing' && (e.ctrlKey || e.code === 'ControlLeft' || e.code === 'ControlRight')) e.preventDefault();
    if(this.dutyWork && (e.code==='KeyA'||e.code==='KeyD')){
      if(!e.repeat&&this.activeDuty()&&this.activeInteractId==='tenesir_slab'&&this.dutyWork.stage<3&&!this.isOverlayBlockingMove()){
        this.dutyWork.progress=scrubStroke(this.dutyWork.progress,e.code==='KeyA'?'left':'right');
        this.startWashAnimation(this.activeDuty()?.held==='soap'?'soap':'cloth');
        if(this.dutyWork.progress.strokes>=SCRUB_STROKES)this.finishDutyWork();
      }
      return;
    }
    if(this.dutyWork && (e.code==='KeyW'||e.code==='KeyS'))this.dutyWork=null;
    if (this.manualWash && (e.code==='KeyA'||e.code==='KeyD')) {
      if(!e.repeat && this.screen==='playing' && !this.isOverlayBlockingMove() && this.manualWashTarget()?.id===this.manualWash.id && this.manualWash.stage<3){
        this.manualWash.progress=scrubStroke(this.manualWash.progress,e.code==='KeyA'?'left':'right');
        this.startWashAnimation(this.heldWashTool==='soap'?'soap':'cloth');
        if(this.manualWash.progress.strokes>=SCRUB_STROKES)this.finishManualWash();
      }
      return;
    }
    if(this.manualWash && (e.code==='KeyW'||e.code==='KeyS'))this.manualWash=null;
    const wasDown = Boolean(this.keys[e.code]);
    this.keys[e.code] = true;

    if (this.screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startNewGame();
      return;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.activeDialogueNpcId) {
        this.closeDialogue();
      } else if (this.activeAutopsyCaseId) {
        this.exitAutopsyMode();
      } else if (this.isNotebookOpen) {
        this.toggleNotebook();
      } else if (this.screen === 'playing') {
        this.pauseGame();
      } else if (this.screen === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.activeAutopsyCaseId) {
      if (e.code === 'Digit1') this.selectAutopsyTool('magnifier');
      else if (e.code === 'Digit2') this.selectAutopsyTool('scalpel');
      else if (e.code === 'Digit3') this.selectAutopsyTool('forceps');
      else if (e.code === 'Digit4') this.selectAutopsyTool('camera');
      return;
    }

    if (this.activeDialogueNpcId) return;

    if (e.code === 'Tab') {
      e.preventDefault();
      this.toggleNotebook();
      return;
    }

    if (this.isNotebookOpen) return;

    if (e.code === 'KeyE' && !wasDown) {
      this.handleInteract();
    } else if (e.code === 'KeyF' && !wasDown) {
      const duty=this.activeDuty();
      if(duty&&this.activeInteractId==='tenesir_slab'&&duty.body==='slab'&&duty.stage<6&&!this.isOverlayBlockingMove()){
        const problem=workProblem(duty);
        if(problem)this.showCaption(problem,4);
        else if(!['KeyW','KeyA','KeyS','KeyD'].some(k=>this.keys[k]))this.dutyWork={stage:duty.stage,progress:newScrub(),seconds:0};
        return;
      }
      const target=this.manualWashTarget();
      if(target){
        const applied=this.soapAppliedFor===target.who;
        if(!this.vigilLit){this.showCaption('Yıkamaya başlamadan sabır mumunu yak.',4);return;}
        if(this.heldWashTool!==requiredWashTool(target.stage,applied) || (this.soapAppliedFor && !applied))this.showCaption(washInstruction(target.stage,applied),4);
        else if(!['KeyW','KeyA','KeyS','KeyD'].some(k=>this.keys[k]))this.manualWash={id:target.id,stage:target.stage,progress:newScrub(),seconds:0};
      } else this.toggleCandle();
    } else if (e.code === 'KeyM' && !wasDown) {
      this.toggleMute();
    } else if (e.code === 'KeyC' && !wasDown && this.controlSettings.crouchToggle) {
      this.crouchToggled = !this.crouchToggled;
      this.pushHudState(true);
    } else if (e.code === 'Space' && !wasDown && this.crouchToggled) {
      this.crouchToggled = false;
      this.pushHudState(true);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if(e.code==='KeyF'){this.manualWash=null;this.dutyWork=null;}
  };

  private isInsideGasilhane(p: THREE.Vector3): boolean {
    return p.x >= -13.9 && p.x <= -7.1 && p.z >= 2.8 && p.z <= 10.4;
  }

  private isInsideAbandoned(p: THREE.Vector3): boolean {
    return p.x >= -13.8 && p.x <= -7.8 && p.z >= -13.3 && p.z <= -7.7;
  }

  private isInsideMuhtar(p: THREE.Vector3): boolean {
    return Math.abs(p.x - MUHTAR.x) <= 3.2 && Math.abs(p.z - MUHTAR.z) <= 3;
  }

  private isInsideClinic(p: THREE.Vector3): boolean {
    return Math.abs(p.x - CLINIC.x) <= 3.7 && Math.abs(p.z - CLINIC.z) <= 3.3;
  }

  private isInsideMill(p: THREE.Vector3): boolean {
    return p.x >= -39.1 && p.x <= -32.9 && p.z >= 5.1 && p.z <= 10.9;
  }

  private isInsideCrypt(p: THREE.Vector3): boolean {
    return p.x >= -34.7 && p.x <= -30.1 && p.z >= -41.6 && p.z <= -36.8;
  }

  private isOnBridge(p: THREE.Vector3): boolean {
    return p.x >= -27.4 && p.x <= -20.6 && p.z >= 6.4 && p.z <= 9.6;
  }

  private isUnderPorchOrAlcove(p: THREE.Vector3): boolean {
    const muhtarPorch = p.x >= MUHTAR.x - 5.2 && p.x <= MUHTAR.x - 3.1 && Math.abs(p.z - MUHTAR.z) <= 1.8;
    const abandonedPorch = p.x >= -7.8 && p.x <= -6.1 && p.z >= -12.3 && p.z <= -8.7;
    const mosquePorch = p.x >= -6.3 && p.x <= -4.4 && p.z >= -1.8 && p.z <= 4.5;
    return muhtarPorch || abandonedPorch || mosquePorch;
  }

  private getCurrentDistrict(p: THREE.Vector3): DistrictId {
    return districtAt(p.x, p.z);
  }

  private resolveCollisions(nextPos: THREE.Vector3): void {
    nextPos.x = THREE.MathUtils.clamp(nextPos.x, VALLEY.x1, VALLEY.x2);
    nextPos.z = THREE.MathUtils.clamp(nextPos.z, VALLEY.z1, VALLEY.z2);

    for (const c of this.world.colliders) pushOutsideBox(nextPos, c, PLAYER_RADIUS);
    for (const home of this.world.homes) if (!home.open) pushOutsideBox(nextPos, home.doorCollider, PLAYER_RADIUS);
    for (const id of OUTPOST_IDS) {
      const door = this.world.outpostDoors[id];
      if (!door.open) pushOutsideBox(nextPos, door.collider, PLAYER_RADIUS);
    }

    // Give solid residents a small footprint, while preserving enough room to pass.
    for (const actor of Object.values(this.world.npcs)) {
      const dx = nextPos.x - actor.pos.x, dz = nextPos.z - actor.pos.z;
      const dist = Math.hypot(dx, dz), radius = PLAYER_RADIUS + 0.12;
      if (dist < radius) {
        if (dist < 0.0001) nextPos.x += radius;
        else { nextPos.x += dx / dist * (radius - dist); nextPos.z += dz / dist * (radius - dist); }
      }
    }
    if (!this.mosqueDoorOpen && Math.abs(nextPos.x + 7.1) < 0.45 && nextPos.z > -0.45 && nextPos.z < 1.05) {
      nextPos.x = nextPos.x > -7.1 ? -6.65 : -7.55;
    }
    if (!this.gasilDoorOpen && Math.abs(nextPos.x - -7.1) < 0.45 && nextPos.z > 5.2 && nextPos.z < 6.8) {
      nextPos.x = nextPos.x > -7.1 ? -7.1 + 0.45 : -7.1 - 0.45;
    }
    if (
      !this.abandonedDoorOpen &&
      Math.abs(nextPos.x - -7.8) < 0.45 &&
      nextPos.z > -11.3 &&
      nextPos.z < -9.7
    ) {
      nextPos.x = nextPos.x > -7.8 ? -7.8 + 0.45 : -7.8 - 0.45;
    }
    if (
      !this.muhtarDoorOpen &&
      Math.abs(nextPos.x - (MUHTAR.x - 3.2)) < 0.45 &&
      nextPos.z > MUHTAR.z - 0.8 &&
      nextPos.z < MUHTAR.z + 0.8
    ) {
      nextPos.x = nextPos.x > MUHTAR.x - 3.2 ? MUHTAR.x - 2.75 : MUHTAR.x - 3.65;
    }
    if (
      !this.clinicDoorOpen &&
      Math.abs(nextPos.x - (CLINIC.x - 3.7)) < 0.45 &&
      nextPos.z > CLINIC.z - 0.8 &&
      nextPos.z < CLINIC.z + 0.8
    ) {
      nextPos.x = nextPos.x > CLINIC.x - 3.7 ? CLINIC.x - 3.25 : CLINIC.x - 4.15;
    }
    if (!this.millDoorOpen && Math.abs(nextPos.x - -32.9) < 0.45 && nextPos.z > 7.2 && nextPos.z < 8.8) {
      nextPos.x = nextPos.x > -32.9 ? -32.9 + 0.45 : -32.9 - 0.45;
    }
    if (
      !this.cryptDoorOpen &&
      Math.abs(nextPos.z - -36.8) < 0.45 &&
      nextPos.x > -33.15 &&
      nextPos.x < -31.65
    ) {
      nextPos.z = nextPos.z > -36.8 ? -36.8 + 0.45 : -36.8 - 0.45;
    }
  }

  private renderFrame(): void {
    if (this.isContextLost) return;
    this.world.horizon.position.copy(this.camera.position);
    this.world.updateDetail(this.camera.position, this.resolvedQualityTier);
    if (this.usingVertexLight) {
      const exam = this.world.autopsyLights;
      const lamp =
        exam.flashLight.intensity > 0.05
          ? exam.flashLight
          : exam.examLight.intensity > 0.05
            ? exam.examLight
            : this.world.worldLightPool[0];
      this.vertexLight.update(
        this.world.hemiLight.intensity,
        this.world.sunKeyLight.intensity,
        lamp,
        this.handCandle.light.intensity,
      );
    }
    if (this.postProcessing) {
      this.postProcessing.update(
        this.elapsedTime,
        THREE.MathUtils.clamp(this.dreadLevel / 100, 0, 1),
        this.dangerProximity,
      );
      this.postProcessing.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private evaluateAdaptiveQuality(rawDt: number): void {
    if (
      this.isSoftwareGl ||
      this.screen !== 'playing' ||
      this.controlSettings.graphicsQuality !== 'auto'
    ) {
      return;
    }
    const frameMs = THREE.MathUtils.clamp(rawDt * 1000, 4, 100);
    this.emaFrameMs = this.emaFrameMs * 0.9 + frameMs * 0.1;
    this.qualityEvalTimer += Math.min(rawDt, 0.1);
    if (this.qualityEvalTimer < 1.2) return;
    this.qualityEvalTimer = 0;

    this.fastWindows = this.emaFrameMs < 18.2 ? this.fastWindows + 1 : 0;
    const nextTier = adaptiveTier(
      this.resolvedQualityTier,
      this.autoCeiling,
      this.emaFrameMs,
      this.fastWindows,
    );
    if (nextTier !== this.resolvedQualityTier) {
      this.fastWindows = 0;
      this.applyGraphicsQuality(nextTier);
      this.pushHudState(true);
    }
  }

  private startLoop(): void {
    let lastFrameAt = performance.now();
    let lastSoftwareDraw = -Infinity;
    const gl = this.isSoftwareGl ? (this.renderer.getContext() as WebGL2RenderingContext) : null;
    // Service controls independently of a busy software GPU. Only submit a new
    // frame when the previous one has finished; never gate simulation on a fence.
    const schedule = () => {
      this.frameId = gl ? window.setTimeout(tick, 16) : requestAnimationFrame(tick);
    };
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - lastFrameAt) / 1000;
      lastFrameAt = now;
      // Reading a delivery sheet is untimed. Keep the last composed frame
      // beneath the dialog instead of drawing the whole village behind it.
      if (
        this.isContextLost ||
        this.screen === 'paused' ||
        this.registryCaseId ||
        this.nightPage ||
        document.hidden
      ) {
        this.frameId = window.setTimeout(tick, 100);
        return;
      }
      const dt = Math.min(rawDt, this.isSoftwareGl ? 0.12 : 0.05);
      const steps = Math.max(1, Math.ceil(dt / 0.05));
      this.evaluateAdaptiveQuality(rawDt);
      for (let i = 0; i < steps; i++) {
        this.elapsedTime += dt / steps;
        this.updateSimulation(dt / steps);
      }

      if (this.renderer.shadowMap.enabled && !this.isSoftwareGl && this.shadowRefreshStride > 0) {
        this.shadowFrameCounter += 1;
        if (this.shadowFrameCounter >= this.shadowRefreshStride) {
          this.shadowFrameCounter = 0;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }

      if (gl && this.softwareFence) {
        const status = gl.clientWaitSync(this.softwareFence, 0, 0);
        // Some drivers never signal after context restoration. Retry a draw,
        // not a blocking wait, if the fence has outlived a full second.
        if (status !== gl.TIMEOUT_EXPIRED || now - lastSoftwareDraw > 1000) {
          if (
            status !== gl.WAIT_FAILED &&
            status !== gl.TIMEOUT_EXPIRED &&
            this.softwareBudget.sample(now - lastSoftwareDraw)
          )
            this.applyGraphicsQuality('minimum');
          gl.deleteSync(this.softwareFence);
          this.softwareFence = null;
        }
      }
      if (!gl || (!this.softwareFence && now - lastSoftwareDraw >= 30)) {
        this.renderFrame();
        if (gl && !this.isContextLost) {
          this.softwareFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          lastSoftwareDraw = now;
        }
      }
      schedule();
    };
    schedule();
  }

  private putAwayCandle(): void {
    if (this.candleLit) { this.candleLit = false; this.handCandle.root.visible = false; this.handCandle.light.intensity = 0; this.showCaption('İki elini kullanmak için mumu söndürüp bıraktın.', 3); }
  }

  private updateHeldWashVisual(): void {
    if (!this.washingHand || !this.washTools) return;
    const held = this.activeDuty()?.held ?? this.heldWashTool;
    this.washingHand.visible = this.screen === 'playing' && !this.activeAutopsyCaseId;
    if (this.washAnim <= 0) for (const [name, group] of Object.entries(this.washTools))
      group.visible = name === (held === 'dirty' ? 'bucket' : held);
  }

  private performWashStep(who: WashPerson, stage: number): boolean {
    const applied = this.soapAppliedFor === who;
    const required = requiredWashTool(stage, applied);
    if (this.heldWashTool !== required) { this.showCaption(washInstruction(stage, applied), 4); return false; }
    if (this.soapAppliedFor && !applied) { this.showCaption('Önce sabun sürdüğün cenazeyi ellerinle yıkamayı tamamla.', 4); return false; }
    this.putAwayCandle();
    if ((stage === 1 || stage === 2) && !applied) {
      this.soapAppliedFor = who; this.startWashAnimation('soap');
      this.showCaption('Sabunu sürdün. Sabunu yerine bırakıp iki elle yıka.', 4);
      this.triggerAutoSave(false); this.pushHudState(true); return false;
    }
    this.soapAppliedFor = null;
    this.startWashAnimation(stage === 3 ? 'ewer' : 'cloth');
    return true;
  }

  private startWashAnimation(tool: 'cloth' | 'soap' | 'bucket' | 'ewer' | 'camphor' | 'shroud'): void {
    this.washAnim = 1.5;
    for (const [name, group] of Object.entries(this.washTools)) group.visible = name === tool;
    this.washingHand.visible = true;
  }

  /** Show the actual attacker model (or its existing fallback) in camera space, not a separate monster. */
  private startCreatureScare(source: THREE.Object3D, fatal = false): void {
    if (this.scareFigure) this.camera.remove(this.scareFigure);
    const figure = source.clone(true);
    figure.visible = true; figure.position.set(0, -1.6, -1.52); figure.rotation.set(0, Math.PI, 0); figure.scale.setScalar(1.08);
    const face = this.scareFace.clone(true);
    face.position.set(0, 1.72, 0.18);
    figure.add(face);
    this.camera.add(figure); this.scareFigure = figure; this.scareTime = 1.4; this.scareFatal = fatal;
    this.audio.playViolationSting();
  }

  private updateCreatureScare(dt: number): boolean {
    if (!this.scareFigure) return false;
    this.scareTime = Math.max(0, this.scareTime - dt);
    const phase = 1.4 - this.scareTime;
    const lunge = Math.sin(Math.min(1, phase * 1.85) * Math.PI / 2);
    this.scareFigure.position.z = -1.62 + lunge * 0.88;
    this.scareFigure.position.x = Math.sin(phase * 18) * 0.055;
    this.scareFigure.rotation.z = Math.sin(phase * 28) * 0.14;
    this.scareFigure.rotation.x = 0.16 + Math.sin(phase * 17) * 0.11;
    this.scareFigure.rotation.y = Math.PI + Math.sin(phase * 19) * 0.13;
    this.scareFigure.scale.setScalar(1.08 + lunge * 0.14);
    const head = this.scareFigure.getObjectByName('scare-head');
    const left = this.scareFigure.getObjectByName('scare-left');
    const right = this.scareFigure.getObjectByName('scare-right');
    const jaw = this.scareFigure.getObjectByName('scare-jaw');
    if (head) head.rotation.z = Math.sin(phase * 9) * 0.17;
    if (left) left.rotation.x = -0.9 * Math.sin(Math.min(1, phase * 2) * Math.PI / 2);
    if (right) right.rotation.x = -0.9 * Math.sin(Math.min(1, phase * 2) * Math.PI / 2);
    if (jaw) jaw.rotation.x = 0.25 + Math.max(0, Math.sin(phase * 13)) * 0.42;
    if (this.scareTime === 0) {
      this.camera.remove(this.scareFigure); this.scareFigure = null;
      if (this.scareFatal) {
        this.scareFatal = false; this.screen = 'game_over';
        this.endingReason = 'Kara Basma ve Sis Gözcüsü seni yağmurlu sokakta yakaladı. Köyün sisi seni yuttu.';
        if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
        this.pushHudState(true);
      }
    }
    return true;
  }

  private updateSimulation(dt: number): void {
    // Animate watermill wheel constantly
    if (this.world?.millAndBridge) {
      this.world.millAndBridge.wheelPivot.rotation.x += dt * 0.72;
    }

    this.washingHand.visible = (this.screen === 'playing' || this.screen === 'paused') && !this.activeAutopsyCaseId;
    this.handCandle.root.visible = this.candleLit;

    // 1. Title Screen Camera Orbit
    if (this.screen === 'title') {
      const t = this.elapsedTime * 0.14;
      this.camera.position.set(
        Math.sin(t) * 8.5,
        groundHeightAt(0, 12) + 4.2 + Math.sin(t * 1.4) * 0.45,
        16.5 + Math.cos(t) * 4.5,
      );
      this.camera.lookAt(-5.5, 2.4, 2.0);
      this.dangerProximity = 0;
      this.updateEnvironmentVisuals(dt, false, 0);
      return;
    }

    if (this.screen !== 'playing') {this.manualWash=null;this.dutyWork=null;return;}
    if(this.dutyWork){
      const duty=this.activeDuty();
      if(!this.keys.KeyF || this.isOverlayBlockingMove() || this.activeInteractId!=='tenesir_slab' || !duty || duty.body!=='slab' || duty.stage!==this.dutyWork.stage || document.hidden)this.dutyWork=null;
      else if(this.dutyWork.stage>=3){this.dutyWork.seconds+=dt;if(this.dutyWork.seconds>=1.2)this.finishDutyWork();}
    }
    if(this.manualWash){
      if(!this.keys.KeyF || this.isOverlayBlockingMove() || this.manualWashTarget()?.id!==this.manualWash.id || document.hidden)this.manualWash=null;
      else if(this.manualWash.stage>=3){
        this.manualWash.seconds+=dt;
        if(this.manualWash.seconds>=1.2)this.finishManualWash();
      }
    }
    if (!this.isOverlayBlockingMove() && this.updateCreatureScare(dt)) return;

    if (this.registryCaseId || this.nightPage) return;
    if (!this.isOverlayBlockingMove()) {
      const oldDay = survivalDay(this.survivalSeconds), wasEvening=isEvening(this.survivalSeconds);
      this.survivalSeconds += dt;
      if(this.activeDuty()&&wasEvening!==isEvening(this.survivalSeconds))this.syncVisualMeshes();
      this.survivalSaveClock += dt;
      if (survivalDay(this.survivalSeconds) !== oldDay) {
        this.showCaption(`${survivalDay(this.survivalSeconds)}. gün: Sis hâlâ dağılmadı. Hayatta kal.`, 5);
      }
      if (this.survivalSaveClock >= 30) {
        this.survivalSaveClock = 0;
        this.triggerAutoSave(false);
      }
      if (this.finalCall && atEscapePoint(this.playerPos.x, this.playerPos.z)) {
        this.triggerEnding();
        return;
      }
    }

    this.world.homes.forEach(home => {
      home.door.rotation.y = THREE.MathUtils.damp(home.door.rotation.y, home.open ? -Math.PI * 0.52 : 0, 7, dt);
    });
    this.world.gasil.mosqueDoorPivot.rotation.y = THREE.MathUtils.damp(
      this.world.gasil.mosqueDoorPivot.rotation.y, this.mosqueDoorOpen ? -Math.PI * 0.52 : 0, 7, dt,
    );
    for (const id of OUTPOST_IDS) {
      const door = this.world.outpostDoors[id];
      door.pivot.rotation.y = THREE.MathUtils.damp(door.pivot.rotation.y, door.open ? -Math.PI * 0.52 : 0, 7, dt);
    }

    // 2. NPC Patrols (zero-GC index loop)
    for (let i = 0; i < this.npcKeys.length; i++) {
      const nid = this.npcKeys[i];
      updateNpcActorPatrol(
        this.world.npcs[nid],
        dt,
        this.playerPos,
        this.activeDialogueNpcId === nid,
        this.elapsedTime,
      );
    }

    // 2b. Close-up Autopsy & Crime Scene Camera Mode
    if (this.activeAutopsyCaseId) {
      _autopsyCamPos.copy(this.autopsyCamPos);
      _autopsyCamPos.x += this.autopsyPanOffset.x;
      _autopsyCamPos.y += this.autopsyPanOffset.y;
      _autopsyLookPos.copy(this.autopsyLookTarget);
      this.camera.position.lerp(_autopsyCamPos, Math.min(1, dt * 8));
      this.camera.lookAt(_autopsyLookPos);
      this.handCandle.root.visible = false;
      this.handCandle.light.intensity = 0;

      const flashLight = this.world.autopsyLights.flashLight;
      if (flashLight.intensity > 0) {
        flashLight.intensity = Math.max(0, flashLight.intensity - dt * 18);
      }
      if (this.cameraFlashAlpha > 0) {
        this.cameraFlashAlpha = Math.max(0, this.cameraFlashAlpha - dt * 2.8);
        this.pushHudState(true, true, false, 0);
      } else if (this.elapsedTime - this.lastHudPush > 0.22) {
        this.pushHudState(false, true, false, 0);
      }

      if (this.captionText && this.elapsedTime > this.captionTimeout) {
        this.captionText = null;
        this.pushHudState(true, true, false, 0);
      }

      this.updateEnvironmentVisuals(dt, true, 0);
      return;
    } else if (this.handCandle) {
      this.handCandle.root.visible = this.candleLit;
      if (!this.candleLit) {
        this.handCandle.light.intensity = 0;
      }
    }

    // 3. Look, Turn & Focus Zoom
    const blocked = this.isOverlayBlockingMove();
    if (!blocked) {
      const turnRate = 1.75 * this.controlSettings.mouseSensitivity * (this.isZooming ? 0.58 : 1.0);
      const ySign = this.controlSettings.invertY ? -1 : 1;
      if (this.keys['ArrowLeft']) this.targetYaw += turnRate * dt;
      if (this.keys['ArrowRight']) this.targetYaw -= turnRate * dt;
      if (this.keys['ArrowUp'])
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + 1.15 * ySign * dt, -1.28, 1.28);
      if (this.keys['ArrowDown'])
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - 1.15 * ySign * dt, -1.28, 1.28);
    }

    // Gentle camera focus toward NPC face while talking
    if (this.activeDialogueNpcId) {
      const actor = this.world.npcs[this.activeDialogueNpcId];
      if (actor) {
        const dx = actor.pos.x - this.playerPos.x;
        const dz = actor.pos.z - this.playerPos.z;
        const desiredYaw = Math.atan2(-dx, -dz);
        let diff = desiredYaw - this.targetYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.targetYaw += diff * Math.min(1, dt * 5);
        const facePitch = Math.atan2(
          actor.pos.y + actor.visual.eyeHeight - this.camera.position.y,
          Math.max(0.3, Math.hypot(dx, dz)),
        );
        this.targetPitch = THREE.MathUtils.damp(this.targetPitch, facePitch, 5, dt);
      }
    }

    if (this.controlSettings.lookSmoothing) {
      this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 30, dt);
      this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 30, dt);
    } else {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
    }

    this.isZooming = !blocked && (this.rightMouseDown || Boolean(this.keys['KeyV']));

    // 4. Inertial Player Movement, Crouch & Stamina
    const holdCrouch =
      Boolean(this.keys['ControlLeft']) || Boolean(this.keys['ControlRight']) ||
      (!this.controlSettings.crouchToggle && Boolean(this.keys['KeyC']));
    // The touch button always toggles. Hold/toggle preference only changes the keyboard binding.
    const crouching = this.crouchToggled || holdCrouch;
    this.isCrouching = crouching;

    let moveZ = 0;
    let moveX = 0;
    if (!blocked) {
      if (this.keys['KeyW']) moveZ += 1;
      if (this.keys['KeyS']) moveZ -= 1;
      if (this.keys['KeyA']) moveX -= 1;
      if (this.keys['KeyD']) moveX += 1;
      moveX = THREE.MathUtils.clamp(moveX + this.virtualMoveX, -1, 1);
      moveZ = THREE.MathUtils.clamp(moveZ + this.virtualMoveY, -1, 1);
    }

    const wantsMove = Math.hypot(moveX, moveZ) > 0.05;
    const dutyBody = this.activeDuty()?.body;
    const carryingBody = this.initialBody === 'carried' || this.bodyTransport === 'carried' || dutyBody === 'carrying' || dutyBody === 'burialCarry';
    const wantsSprint =
      Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint) &&
      wantsMove &&
      !carryingBody &&
      !crouching &&
      !this.isZooming;

    if (wantsSprint && !this.staminaExhausted) {
      this.stamina = Math.max(0, this.stamina - 12 * dt);
      if (this.stamina <= 0.5) {
        this.staminaExhausted = true;
      }
      this.isSprinting = true;
    } else {
      const regenRate = wantsMove ? 14 : 24;
      this.stamina = Math.min(100, this.stamina + regenRate * dt);
      if (this.staminaExhausted && this.stamina >= 25) {
        this.staminaExhausted = false;
      }
      this.isSprinting = false;
    }

    const targetSpeed = carryingBody ? 1.8 : crouching ? 2.2 : this.isSprinting ? 5.2 : 3.7;
    const insideGasil = this.isInsideGasilhane(this.playerPos);
    const insideMosque = this.playerPos.x > -13.9 && this.playerPos.x < -7.1 && this.playerPos.z > -2 && this.playerPos.z < 2.6;
    const insideAbandoned = this.isInsideAbandoned(this.playerPos);
    const insideMuhtar = this.isInsideMuhtar(this.playerPos);
    const insideClinic = this.isInsideClinic(this.playerPos);
    const insideMill = this.isInsideMill(this.playerPos);
    const insideCrypt = this.isInsideCrypt(this.playerPos);
    const onBridge = this.isOnBridge(this.playerPos);
    const outpost = insideOutpost(this.playerPos.x, this.playerPos.z);
    const home = this.world.homes.find(h => insideHome(h, this.playerPos.x, this.playerPos.z));
    const isIndoors =
      !!home || !!outpost || insideMosque ||
      insideGasil ||
      insideAbandoned ||
      insideMuhtar ||
      insideClinic ||
      insideMill ||
      insideCrypt;

    const currentDistrict = this.getCurrentDistrict(this.playerPos);
    if (!this.discoveredDistricts.has(currentDistrict)) {
      this.discoveredDistricts.add(currentDistrict);
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    _vec3.set(0, 0, 0).addScaledVector(_forward, moveZ).addScaledVector(_right, moveX);
    if (_vec3.lengthSq() > 1.0) {
      _vec3.normalize();
    }
    _vec3.multiplyScalar(targetSpeed);

    const accelLambda = wantsMove ? 16 : 14;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vec3.x, accelLambda, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vec3.z, accelLambda, dt);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpeed > 0.04) {
      this.playerPos.x += this.playerVel.x * dt;
      this.playerPos.z += this.playerVel.z * dt;
      this.resolveCollisions(this.playerPos);
      this.headBobPhase += dt * (2.6 + horizSpeed * 1.9);
      if (horizSpeed > 0.85) {
        this.audio.playFootstep(isIndoors, this.elapsedTime);
      }
    }

    const groundY = home
      ? home.ground + 0.08
      : insideMosque ? groundHeightAt(-10.5, 6) + 0.16
      : outpost
      ? OUTPOSTS[outpost].y + 0.09
      : isIndoors
        ? insideGasil
          ? groundHeightAt(-10.5, 6.0) + 0.16
          : insideAbandoned
            ? groundHeightAt(-10.8, -10.5) + 0.16
            : insideMuhtar
              ? groundHeightAt(MUHTAR.x, MUHTAR.z) + 0.16
              : insideClinic
                ? groundHeightAt(CLINIC.x, CLINIC.z) + 0.16
                : insideMill
                  ? groundHeightAt(-36.0, 8.0) + 0.16
                  : groundHeightAt(-34.0, -36.0) + 0.14
        : onBridge
          ? 0.44
          : exteriorFloorAt(this.playerPos.x, this.playerPos.z);

    this.playerPos.y = groundY;
    const bobAmp = THREE.MathUtils.clamp(horizSpeed / 3.5, 0, 1.2) * (crouching ? 0.02 : 0.032);
    const targetEyeY =
      groundY + (crouching ? 1.12 : PLAYER_EYE_HEIGHT) + Math.sin(this.headBobPhase) * bobAmp;
    this.camera.position.x = this.playerPos.x;
    this.camera.position.z = this.playerPos.z;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetEyeY, 14, dt);

    const targetRoll = !blocked ? -moveX * 0.013 : 0;
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 10, dt);
    this.camera.rotation.set(this.pitch, this.yaw, this.cameraRoll, 'YXZ');

    const targetFov = this.isZooming ? 42 : this.isSprinting && horizSpeed > 2.5 ? 68.5 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
      this.camera.updateProjectionMatrix();
    }

    // 5. Doors & Shutters Damping
    this.gasilDoorAngle = THREE.MathUtils.damp(
      this.gasilDoorAngle,
      this.gasilDoorOpen ? -Math.PI * 0.56 : 0,
      7,
      dt,
    );
    this.world.gasil.doorPivot.rotation.y = this.gasilDoorAngle;

    this.abandonedDoorAngle = THREE.MathUtils.damp(
      this.abandonedDoorAngle,
      this.abandonedDoorOpen ? -Math.PI * 0.56 : 0,
      7,
      dt,
    );
    this.world.abandoned.doorPivot.rotation.y = this.abandonedDoorAngle;

    this.muhtarDoorAngle = THREE.MathUtils.damp(
      this.muhtarDoorAngle,
      this.muhtarDoorOpen ? Math.PI * 0.56 : 0,
      7,
      dt,
    );
    this.world.muhtar.doorPivot.rotation.y = this.muhtarDoorAngle;

    this.clinicDoorAngle = THREE.MathUtils.damp(
      this.clinicDoorAngle,
      this.clinicDoorOpen ? Math.PI * 0.56 : 0,
      7,
      dt,
    );
    this.world.clinic.doorPivot.rotation.y = this.clinicDoorAngle;

    this.millDoorAngle = THREE.MathUtils.damp(
      this.millDoorAngle,
      this.millDoorOpen ? -Math.PI * 0.56 : 0,
      7,
      dt,
    );
    this.world.millAndBridge.doorPivot.rotation.y = this.millDoorAngle;

    this.cryptDoorAngle = THREE.MathUtils.damp(
      this.cryptDoorAngle,
      this.cryptDoorOpen ? -Math.PI * 0.58 : 0,
      7,
      dt,
    );
    this.world.cemetery.doorPivot.rotation.y = this.cryptDoorAngle;

    this.shutterAngle = THREE.MathUtils.damp(
      this.shutterAngle,
      this.shutterClosed ? 0 : Math.PI * 0.62,
      9,
      dt,
    );
    this.world.gasil.shutterPivot.rotation.y = this.shutterAngle;

    if (this.washAnim > 0) {
      for (const side of [-1, 1]) {
        const hand = this.washingHand.getObjectByName(side < 0 ? 'Sol el' : 'Sağ el')!;
        hand.position.set(side * 0.24, -0.12, 0);
        hand.rotation.set(0, 0, side * -0.12);
      }
      this.washAnim = Math.max(0, this.washAnim - dt);
      this.washingHand.visible = !this.activeAutopsyCaseId;
      if (this.washAnim === 0) this.updateHeldWashVisual();
      const phase = 1.5 - this.washAnim;
      this.washingHand.position.x = Math.sin(phase * 12) * 0.10;
      this.washingHand.position.y = -0.3 + Math.sin(phase * 6) * 0.05;
      this.washingHand.rotation.z = Math.sin(phase * 8) * 0.12;
      this.washingHand.rotation.x = (this.washTools.bucket.visible || this.washTools.ewer.visible) ? -0.35 * Math.sin(Math.min(1, phase / 1.5) * Math.PI) : 0;
      this.washingHand.traverse(o => { if (o.name === 'parmak') o.rotation.x = 0.15 + Math.sin(phase * 9) * 0.12; });
    } else {
      const currentDuty=this.activeDuty();
      const restrained = this.heldWashTool !== 'empty' || this.initialBody === 'carried' || this.bodyTransport === 'carried' || !!currentDuty&&(currentDuty.held!=='empty'||currentDuty.body==='carrying'||currentDuty.body==='burialCarry');
      const motion = armSwing(this.headBobPhase, blocked ? 0 : horizSpeed, this.isSprinting, restrained);
      this.washingHand.position.set(0, -0.3 + motion.bounce * 0.015, -0.65);
      this.washingHand.rotation.set(0, 0, 0);
      for (const side of [-1, 1]) {
        const hand = this.washingHand.getObjectByName(side < 0 ? 'Sol el' : 'Sağ el')!;
        // Held equipment stays aligned with the shared tool rig; empty arms swing independently.
        const swing = restrained ? 0 : motion.swing * side * (this.candleLit && side === 1 ? 0.25 : 1);
        hand.position.set(side * 0.24, -0.12 + swing * 0.045, swing * 0.075);
        hand.rotation.set(swing * 0.25, 0, side * -0.12 + swing * 0.06);
      }
      this.washingHand.traverse(o => { if (o.name === 'parmak') o.rotation.x = 0.1; });
    }
    // 6. Candle Flicker, Sway & Oil
    if (this.candleLit) {
      this.candleOil = Math.max(0, this.candleOil - dt * 0.1);
      if (this.candleOil === 0) {
        this.candleLit = false;
        this.handCandle.root.visible = false;
        this.showCaption('Mum yağı bitti; karanlıkta kalacaksın.', 4);
        this.pushHudState(true);
      }
      const flicker =
        0.88 + Math.sin(this.elapsedTime * 19) * 0.08 + Math.sin(this.elapsedTime * 31) * 0.06;
      this.handCandle.light.intensity = 4.4 * flicker;
      this.handCandle.flame.scale.set(1, flicker, 1);

    } else {
      this.handCandle.light.intensity = 0;
    }

    // Leaving an unfinished preparation without the vigil disturbs the body.
    const duty=this.activeDuty();
    if(duty && !insideGasil && leaveUnwatched(duty)){this.syncVisualMeshes();this.showCaption('Sabır mumu yanmadan uzaklaştın.',5);this.triggerAutoSave(false);}
    if (!duty && this.act >= 2 && this.act <= 5 && this.stepPrepDone && !this.stepShroudDone && !insideGasil && !this.vigilLit && !this.leftGasilWithoutVigilFlagged) {
      this.leftGasilWithoutVigilFlagged = true;
      this.bodyRisen = true;
      this.unlockGlossaryEntry('anom_vigil');
      this.violateRule('rule_alone', 'Sabır mumu yanmıyor. Gasilhaneden taş üzerinde sürtünme sesi geldi.');
      this.audio.playFloorboardCreak(1);
      this.triggerAutoSave(false);
    }
    const body = this.world.gasil.deceasedGroup;
    body.rotation.z = THREE.MathUtils.damp(body.rotation.z, (duty?duty.risen:this.bodyRisen) ? -Math.PI / 2 : 0, 1.4, dt);
    body.position.y = THREE.MathUtils.damp(body.position.y, (duty?duty.risen:this.bodyRisen) ? 0.95 : 0.862, 1.4, dt);
    // The vigil slowly burns down while away after the wash.
    if ((this.act === 3 || this.act === 4) && this.stepWashDone && !insideGasil) {
      if (this.vigilLit) {
        this.vigilTimer = Math.max(0, this.vigilTimer - dt * 0.55);
        if (this.vigilTimer <= 0) {
          this.vigilLit = false;
          this.bodyRisen = true;
          this.unlockGlossaryEntry('anom_vigil');
          if (!this.leftGasilWithoutVigilFlagged) {
            this.leftGasilWithoutVigilFlagged = true;
            this.violateRule('rule_alone', 'Sabır Mumu söndü! Gasilhaneden taş üzerinde bir sürtünme sesi geldi.');
          } else this.showCaption('Sabır Mumu söndü. Gasilhaneden bir sürtünme sesi geldi.', 5);
          this.syncVisualMeshes();
          this.triggerAutoSave(false);
        }
      }
    }

    // 8. Rule 3: Window Anomaly Stare Check
    if (this.windowAnomalyActive && !this.shutterClosed && insideGasil) {
      this.camera.getWorldDirection(_vec3);
      _vec3b
        .set(-13.8, groundHeightAt(-10.5, 6.0) + 2.1, 6.0)
        .sub(this.camera.position)
        .normalize();
      if (_vec3.dot(_vec3b) > 0.86) {
        this.windowStareTimer += dt;
        this.dreadLevel = Math.min(100, this.dreadLevel + dt * 14);
        if (this.windowStareTimer > 2.2) {
          this.windowAnomalyActive = false;
          this.windowAnomalyResolved = true;
          this.world.gasil.windowShadowFigure.visible = false;
          this.violateRule(
            'rule_window',
            'KURAL İHLALİ: Pencereye tıklayana baktın! Camdaki gölge adını fısıldayıp kayboldu.',
          );
        }
      } else {
        this.windowStareTimer = Math.max(0, this.windowStareTimer - dt * 0.5);
      }
    }

    // 8b. Dynamic Folk Horror Environment Trigger: High Dread near Morgue Window
    let whisperDangerPulse = 0;
    _morgueWindowPos.set(-13.8, groundHeightAt(-10.5, 6.0) + 1.6, 6.0);
    const distToMorgueWindow = this.playerPos.distanceTo(_morgueWindowPos);

    if (
      !blocked &&
      !this.windowAnomalyActive &&
      this.dreadLevel >= 55 &&
      distToMorgueWindow < 4.8 &&
      this.elapsedTime >= this.nextWindowWhisperTime
    ) {
      this.audio.playWhisper();
      if (this.unlockGlossaryEntry('anom_window')) {
        this.pushHudState(true);
      }
      this.nextWindowWhisperTime = this.elapsedTime + 9 + Math.random() * 9;
      this.windowWhisperFxDuration = 1.45 + Math.random() * 0.85;
      this.windowWhisperFxTimer = this.windowWhisperFxDuration;
      this.windowWhisperVariant = Math.floor(Math.random() * 3);

      if (this.elapsedTime >= this.windowWhisperNextCaptionTime && !this.captionText) {
        const whisperLines = [
          'Morg penceresinin ardından boğuk bir fısıltı yükseldi...',
          'Buzlu camın ötesinde soğuk bir nefes kepengi titretti...',
          'Camın arkasından adını fısıldayan kısık bir ses duydun...',
        ];
        this.showCaption(whisperLines[this.windowWhisperVariant % whisperLines.length], 3.8);
        this.windowWhisperNextCaptionTime = this.elapsedTime + 22;
      }
    }

    if (this.windowWhisperFxTimer > 0 && !this.windowAnomalyActive) {
      this.windowWhisperFxTimer = Math.max(0, this.windowWhisperFxTimer - dt);
      const windowGlowMat = this.world.gasil.windowGlowMesh.material as THREE.MeshStandardMaterial;

      if (this.windowWhisperFxTimer > 0) {
        const progress = 1 - this.windowWhisperFxTimer / Math.max(0.1, this.windowWhisperFxDuration);
        const env = Math.sin(progress * Math.PI);
        const flicker = Math.sin(this.elapsedTime * 29) * 0.5 + 0.5;

        windowGlowMat.emissive
          .copy(_whisperBaseEmissive)
          .lerp(_whisperAnomalyEmissive, env * (0.55 + flicker * 0.45));
        windowGlowMat.emissiveIntensity = 0.85 + env * (0.5 + flicker * 0.35);

        this.world.gasil.shutterPivot.rotation.y =
          this.shutterAngle + Math.sin(this.elapsedTime * 42) * 0.036 * env;

        const showFleetingShadow =
          !this.shutterClosed &&
          (this.windowWhisperVariant === 0 || this.windowWhisperVariant === 2) &&
          env > 0.32 &&
          flicker > 0.3;
        this.world.gasil.windowShadowFigure.visible = showFleetingShadow;
        if (showFleetingShadow) {
          this.world.gasil.windowShadowFigure.position.set(
            -4.25,
            1.42 + Math.sin(this.elapsedTime * 6) * 0.04,
            Math.sin(this.elapsedTime * 4.2) * 0.32,
          );
        }
        whisperDangerPulse = 0.24 * env;
      } else {
        windowGlowMat.emissive.copy(_whisperBaseEmissive);
        windowGlowMat.emissiveIntensity = 0.85;
        this.world.gasil.windowShadowFigure.position.set(-4.25, 1.45, 0);
        this.world.gasil.windowShadowFigure.visible = false;
      }
    }

    // 9. Nocturnal Threats (Acts III–VIII): Kara Basma & Sis Gözcüsü
    let dangerProximity = 0;
    const isHiding =
      isIndoors || ((this.isUnderPorchOrAlcove(this.playerPos) || crouching) && !this.candleLit);

    if (this.act >= 3) {
      const exposed = !blocked && !isHiding && this.karaCatchCooldown <= 0;
      const beat = this.act === 8 && this.hasEntry('night_line') ? 5 : this.act;
      const a = this.karaPatrol.tick(
        this.world.karaBasma.root,
        beat,
        dt,
        this.playerPos,
        exposed,
        this.world.colliders,
      );
      const b = this.mistPatrol.tick(
        this.world.sisGozcusu,
        beat,
        dt,
        this.playerPos,
        exposed,
        this.world.colliders,
      );
      this.world.poseWatchers(this.elapsedTime, a, b);
      this.world.keeper.pose(dt, this.elapsedTime, this.playerPos);
      const dKara = this.playerPos.distanceTo(this.world.karaBasma.root.position);
      const dSis = this.playerPos.distanceTo(this.world.sisGozcusu.position);
      if (dKara < 14.0 && this.unlockGlossaryEntry('anom_karabasma')) {
        this.pushHudState(true);
      }
      if (dSis < 15.0 && this.unlockGlossaryEntry('anom_sisgozcusu')) {
        this.pushHudState(true);
      }
      // Surprise appearances use the same figures and do not cause damage.
      if (!blocked && !isIndoors && !this.scareFigure && this.elapsedTime >= this.nextScareTime) {
        this.nextScareTime = this.elapsedTime + 45 + Math.random() * 45;
        const figures = [this.world.karaBasma.root, this.world.sisGozcusu, ...this.horrorFigures];
        this.startCreatureScare(figures[Math.floor(Math.random() * figures.length)]);
      }
      const closestThreat = Math.min(dKara, dSis);
      const catchDistance = Math.min(a ? dKara : Infinity, b ? dSis : Infinity);
      dangerProximity = THREE.MathUtils.clamp(1 - (closestThreat - 2.2) / 14.0, 0, 1);
      this.creatureSoundCooldown = Math.max(0, this.creatureSoundCooldown - dt);
      if (!blocked && dangerProximity > 0.38 && this.creatureSoundCooldown === 0) {
        this.audio.playWhisper(0.5 + dangerProximity * 0.5);
        this.creatureSoundCooldown = 12 + Math.random() * 8;
      }

      if (this.karaCatchCooldown > 0) this.karaCatchCooldown -= dt;

      if (!isIndoors && closestThreat < 12.0 && !blocked) {
        const playerExposed = this.candleLit || !isHiding;
        if (playerExposed && closestThreat < 10.5) {
          if (this.candleLit) {
            this.handCandle.light.intensity *= 0.45 + Math.random() * 0.4;
          }
          if (catchDistance < 1.55 && this.karaCatchCooldown <= 0) {
            this.karaCatchCooldown = 6.5;
            this.caughtCount += 1;
            this.startCreatureScare(a && (!b || dKara <= dSis) ? this.world.karaBasma.root : this.world.sisGozcusu, this.caughtCount >= 3);
            if (this.caughtCount >= 3) {
              return;
            } else {
              this.violateRule(
                'rule_dark',
                'Karanlık gölge üzerine çöktü! Son anda kenara savruldun — eğil [C] ve mumunu söndür [F]!',
              );
              this.candleLit = false;
              this.handCandle.root.visible = false;
              this.triggerAutoSave(false);
            }
          }
        }
      }
    }

    // 9b. Modular Spatial Dread-Level Listener (whispers & floorboard creaks when dread > 70% & stationary)
    this.dreadListener.update(dt, {
      elapsedTime: this.elapsedTime,
      dreadLevel: this.dreadLevel,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerSpeed: horizSpeed,
      isBlocked: blocked,
    });
    this.hallucinationPulse = Math.max(0, this.hallucinationPulse - dt * 0.45);

    this.dangerProximity = Math.max(dangerProximity, whisperDangerPulse, this.hallucinationPulse);

    // 10. Dynamic Dread Level
    const targetFloorDread =
      (this.act - 1) * 9 +
      this.violations * 14 +
      (this.gasilBulbOut && insideGasil && !this.vigilLit ? 15 : 0);

    if (dangerProximity > 0.2) {
      this.dreadLevel = Math.min(100, this.dreadLevel + dangerProximity * 18 * dt);
    } else if (!isIndoors && !this.candleLit && this.act >= 2) {
      this.dreadLevel = Math.min(100, this.dreadLevel + 2.4 * dt);
    } else if (isIndoors && (this.candleLit || this.vigilLit || !this.gasilBulbOut)) {
      this.dreadLevel = THREE.MathUtils.damp(this.dreadLevel, Math.min(90, targetFloorDread), 0.35, dt);
    } else {
      this.dreadLevel = Math.max(targetFloorDread, this.dreadLevel - 1.2 * dt);
    }

    // 11. Environment, Mist, Rain, Thunder & Audio
    this.updateEnvironmentVisuals(dt, isIndoors, this.dangerProximity);

    // 12. Center Reticle Raycasting (throttled ~16Hz with cached mesh array & zero-GC intersection target)
    if (!blocked) {
      this.raycastTimer += dt;
      if (this.raycastTimer >= 0.06) {
        this.raycastTimer = 0;
        _raycaster.setFromCamera(_centerNdc, this.camera);
        _raycaster.layers.set(1);
        _raycaster.far = 4.6;
        this._rayHits.length = 0;
        const hits = _raycaster.intersectObjects(this.world.interactableMeshes, false, this._rayHits);

        let foundId: string | null = null;
        let foundLabel: string | null = null;
        // A collected item or inactive record cannot mask a live target behind it.
        for (const hit of hits) {
          const target = this.world.interactables[hit.object.userData.targetIndex];
          if (!target || hit.distance > target.maxDist) continue;
          const label = target.label();
          if (!label) continue;
          foundId = target.id;
          foundLabel = label;
          break;
        }
        if (foundId !== this.activeInteractId || foundLabel !== this.activeInteractLabel) {
          this.activeInteractId = foundId;
          this.activeInteractLabel = foundLabel;
          this.pushHudState(true);
        }
      }
    }

    if (this.captionText && this.elapsedTime > this.captionTimeout) {
      this.captionText = null;
      this.pushHudState(true);
    }

    if (this.saveNoticeText && this.elapsedTime > this.saveNoticeTimeout) {
      this.saveNoticeText = null;
      this.pushHudState(true);
    }

    if (this.elapsedTime - this.lastHudPush > 0.22) {
      this.pushHudState(false, isIndoors, isHiding, this.dangerProximity);
    }
  }

  private updateEnvironmentVisuals(dt: number, isIndoors: boolean, dangerProximity: number): void {
    const rainLevel = this.act === 1 ? 0 : this.act >= 3 ? 1.0 : 0.45;
    const a = atmosphereTargets(this.survivalSeconds, rainLevel, isIndoors, this.resolvedQualityTier === 'minimum', this.resolvedQualityTier === 'low');
    const blend = 1 - Math.exp(-1.2 * dt);
    this.scene.environmentIntensity = THREE.MathUtils.damp(this.scene.environmentIntensity, 0.05 + a.daylight * 0.11, 1.2, dt);
    const horizonTint = this.world.horizon.material.color;
    horizonTint.setScalar(THREE.MathUtils.damp(horizonTint.r, 0.16 + a.daylight * 0.43 - rainLevel * 0.06, 1.2, dt));
    this.world.moonMesh.visible = a.daylight < 0.45;
    _atmosphereColor.copy(_nightFog).lerp(_duskFog, a.daylight).lerp(_weatherFog, rainLevel * 0.22);
    if (this.scene.background instanceof THREE.Color) this.scene.background.lerp(_atmosphereColor, blend);
    if (this.scene.fog instanceof THREE.FogExp2 && this.scene.background instanceof THREE.Color) {
      this.scene.fog.color.copy(this.scene.background);
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, a.fog, 1.2, dt);
    }
    // Slow sun/moon direction changes use the existing tier-limited shadow map.
    positionSunLight(this.world.sunKeyLight, this.playerPos.x, this.playerPos.z, this.survivalSeconds, a.daylight);
    this.world.sunKeyLight.color.copy(_nightKey).lerp(_dayKey, a.daylight);
    this.world.sunKeyLight.intensity = THREE.MathUtils.damp(this.world.sunKeyLight.intensity, a.key + this.stormFlashIntensity, 3, dt);
    const iblBoost = this.scene.environment === null ? 0.14 : 0;
    this.world.hemiLight.intensity = THREE.MathUtils.damp(this.world.hemiLight.intensity, a.ambient + iblBoost, 1.5, dt);
    const aperture = this.world.apertureLights;
    aperture.window.opacity = THREE.MathUtils.damp(aperture.window.opacity, this.shutterClosed ? 0 : a.aperture, 3, dt);
    aperture.officeDoor.opacity = THREE.MathUtils.damp(aperture.officeDoor.opacity, this.muhtarDoorOpen ? a.aperture : 0, 3, dt);

    const mistSprites = this.world.mistSprites;
    for (let idx = 0; idx < mistSprites.length; idx++) {
      const sp = mistSprites[idx];
      if (!sp.visible) continue;
      const baseX = sp.userData.baseX as number;
      sp.position.x = baseX + Math.sin(this.elapsedTime * 0.25 + idx) * 2.1;
    }

    this.world.rainPoints.visible = rainLevel > 0 && !isIndoors;
    this.world.rainUniforms.uTime.value = this.elapsedTime;
    this.world.rainUniforms.uPlayerPos.value.copy(this.camera.position);
    this.world.rainUniforms.uOpacity.value = rainLevel * 0.58;
    this.world.rainUniforms.uSpeed.value = 11 + rainLevel * 7;

    if (this.act >= 3 && this.elapsedTime > this.nextThunderTime) {
      this.nextThunderTime = this.elapsedTime + 14 + Math.random() * 14;
      this.stormFlashIntensity = 2.8;
      this.audio.playThunder();
    }
    this.stormFlashIntensity = Math.max(0, this.stormFlashIntensity - dt * 6.5);

    // Streetlight & Hazard flicker on virtual light definitions before pool assignment
    const streetLights = this.world.streetLights;
    for (let idx = 0; idx < streetLights.length; idx++) {
      const sl = streetLights[idx];
      const f =
        this.act >= 3 && Math.sin(this.elapsedTime * (8 + idx * 3)) > 0.92
          ? 0.25
          : 0.94 + Math.sin(this.elapsedTime * 5 + idx) * 0.06;
      sl.light.intensity = sl.baseIntensity * f;
    }

    if (this.world.crashSite) {
      const blink = Math.sin(this.elapsedTime * 5.2) > 0.15 ? 3.2 : 0.12;
      this.world.crashSite.hazardLight.intensity = blink;
    }

    this.world.abandoned.emberLight.intensity = 1.9 + Math.sin(this.elapsedTime * 7.5) * 0.35;

    if (this.gasilBulbOut) {
      this.world.gasil.ceilingLight.intensity = 0.0;
      this.world.gasil.ceilingBulbMat.emissiveIntensity = 0.05;
    } else if (this.windowAnomalyActive) {
      const bf = 0.55 + Math.sin(this.elapsedTime * 2.4) * 0.37;
      this.world.gasil.ceilingLight.intensity = 6.2 * bf;
      this.world.gasil.ceilingBulbMat.emissiveIntensity = 1.4 * bf;
    } else if (this.windowWhisperFxTimer > 0 && this.windowWhisperVariant === 2) {
      const dip = 0.78 + Math.sin(this.elapsedTime * 34) * 0.16;
      this.world.gasil.ceilingLight.intensity = 6.2 * dip;
      this.world.gasil.ceilingBulbMat.emissiveIntensity = 1.4 * dip;
    } else {
      this.world.gasil.ceilingLight.intensity = 6.2;
      this.world.gasil.ceilingBulbMat.emissiveIntensity = 1.4;
    }

    this.updateWorldLightPool();

    this.audio.updateAmbience({
      time: this.elapsedTime,
      isIndoors,
      rainIntensity: rainLevel,
      dread: this.dreadLevel / 100,
      danger: dangerProximity,
    });
  }

  private updateWorldLightPool(): void {
    const vLights = this.world.virtualLights;
    const pool = this.world.worldLightPool;
    const limit = Math.min(this.maxPoolLights, pool.length);

    for (let k = 0; k < limit; k++) {
      this._topLights[k] = null;
      this._topDistSq[k] = Infinity;
    }

    for (let i = 0; i < vLights.length; i++) {
      const vl = vLights[i];
      if (vl.light.intensity <= 0.01) continue;
      vl.anchor.getWorldPosition(vl.worldPos);
      const distSq = vl.worldPos.distanceToSquared(this.camera.position);
      if (distSq > this.lightCullDistSq) continue;

      if (distSq < this._topDistSq[limit - 1]) {
        let insertAt = limit - 1;
        while (insertAt > 0 && distSq < this._topDistSq[insertAt - 1]) {
          this._topDistSq[insertAt] = this._topDistSq[insertAt - 1];
          this._topLights[insertAt] = this._topLights[insertAt - 1];
          insertAt--;
        }
        this._topDistSq[insertAt] = distSq;
        this._topLights[insertAt] = vl;
      }
    }

    for (let k = 0; k < pool.length; k++) {
      const pLight = pool[k];
      const src = k < limit ? this._topLights[k] : null;
      if (src) {
        pLight.position.copy(src.worldPos);
        pLight.color.copy(src.light.color);
        pLight.intensity = src.light.intensity;
        pLight.distance = src.light.distance;
        pLight.decay = src.light.decay;
      } else {
        pLight.intensity = 0;
      }
    }
  }

  private getObjectiveText(): { actTitle: string; objective: string; location: string } {
    const insideGasil = this.isInsideGasilhane(this.playerPos);
    const insideAbandoned = this.isInsideAbandoned(this.playerPos);
    const insideMuhtar = this.isInsideMuhtar(this.playerPos);
    const insideClinic = this.isInsideClinic(this.playerPos);
    const insideMill = this.isInsideMill(this.playerPos);
    const insideCrypt = this.isInsideCrypt(this.playerPos);
    const district = this.getCurrentDistrict(this.playerPos);

    const outer = insideOutpost(this.playerPos.x, this.playerPos.z);
    const location = outer
      ? OUTPOSTS[outer].name
      : district === 'school'
        ? 'Mektep Yolu'
        : district === 'station'
          ? 'Doğu Hattı'
          : district === 'exchange'
            ? 'Santral Sırtı'
            : insideGasil
              ? 'Gasilhane (Gusül Odası)'
              : insideAbandoned
                ? 'Eski Köy Evi'
                : insideMuhtar
                  ? 'Muhtarın Odası'
                  : insideClinic
                    ? 'Sağlık Ocağı · Kayıt Odası'
                    : insideMill
                      ? 'Eski Su Değirmeni'
                      : insideCrypt
                        ? 'Mezarlık · Taş Mahzen'
                        : district === 'clinic'
                          ? 'Yukarı Mahalle · Sağlık Ocağı Önü'
                          : district === 'mill'
                            ? 'Dere Köprüsü & Değirmen Kıyısı'
                            : district === 'cemetery'
                              ? 'Mezarlık Tepesi'
                              : district === 'crash_site'
                                ? 'Viraj Kaza Alanı'
                                : 'Kuzdağ Köy Meydanı';

    const duty=this.activeDuty();
    if(duty)return {actTitle:`GASSALLIK · ${duty.night}. VAZİFE`,objective:ritualObjective(duty,isEvening(this.survivalSeconds)),location};
    if (this.finalCall) return { actTitle: 'SON YOL · KAÇIŞ', objective: 'İstasyondaki son perona ulaş ve köyden kaç.', location };
    if (this.act >= 6) {
      const next = this.nextNight() ?? 'night_call';
      const pending = this.isInsideGasilhane(this.playerPos) && (this.extraWashes.mahmut < 4 || (this.hasEntry('night_tag') && this.extraWashes.yolcu < 4));
      const objective = pending ? `Gassallık: sedyelerin baş ucunda Mahmut ve yolcuyu adım adım yıka. Sonra: ${PAGES[next].objective}` : PAGES[next].objective;
      return { actTitle: NIGHT_TITLES[PAGES[next].act], objective, location };
    }
    if (this.act === 1) {
      if(this.initialBody==='bed') return {actTitle:'BÖLÜM I · İLK VAZİFE',objective:'Gasilhane önündeki sedyeden cenazeyi al.',location};
      if(this.initialBody==='carried') return {actTitle:'BÖLÜM I · İLK VAZİFE',objective:'Cenazeyi gasilhaneye taşı ve teneşire yerleştir.',location};
      const collectedCount = ['defter', 'kefen', 'sabun', 'ibrik'].filter(
        (id) => this.inventory.find((i) => i.id === id)?.collected,
      ).length;
      if (!this.autopsyCases.case_arif.completed) {
        return {
          actTitle: 'BÖLÜM I · İLK VAZİFE',
          objective:
            this.world.npcs.bekci.spokenNodes.size === 0 && collectedCount === 0
              ? 'Meydandaki Bekçi Hasan’ı bul ve onunla konuş.'
              : `Gasilhanedeki teslim dosyasını aç. Gusül malzemeleri: ${collectedCount}/4.`,
          location,
        };
      }
      if (collectedCount < 4) {
        return {
          actTitle: 'BÖLÜM I · HAZIRLIK',
          objective: `Köydeki gusül malzemelerini topla (${collectedCount}/4) ve Bekçi Hasan’a rapor ver`,
          location,
        };
      }
      return {
        actTitle: 'BÖLÜM I · İLK VAZİFE',
        objective: 'Gasilhaneye girip gusle başla veya Vaka I kanıtıyla Bekçi Hasan’la konuş',
        location,
      };
    }

    if (this.act === 2) {
      let objective =
        'Bekçi Hasan’dan Sağlık Ocağı Anahtarını al ve Şoför Mahmut’un teslim dosyasını aç';
      if (!this.stepPrepDone) {
        objective = 'Teneşirde setr-i avret örtüsünü ser veya Sağlık Ocağına git';
      } else if (!this.stepWashDone) {
        objective = 'Sabunlu ılık su ile cenazeyi sağdan sola yıka';
      } else if (this.windowAnomalyActive && !this.shutterClosed) {
        objective = 'Pencereye bakma! Sol duvardaki ahşap kepengi kapat';
      } else if (this.dirtyBasinReady && !this.dirtyBasinDrained) {
        objective = 'Kirli su leğenini gasilhane içindeki taş gidere dök';
      } else if (!this.inventory.find((i) => i.id === 'clinic_key')?.collected) {
        objective = 'Sabır Mumunu yak · Dışarıda Bekçi Hasan’la konuşup Sağlık Ocağı Anahtarını al';
      } else {
        objective = 'Doğu yolundaki Sağlık Ocağına gir · Şoför Mahmut’un kayıtlarını karşılaştır';
      }
      return {
        actTitle: 'BÖLÜM II · SAĞLIK OCAĞI & VAKA II',
        objective,
        location,
      };
    }

    if (this.act === 3) {
      const hasMillLedger = this.clues.find((c) => c.id === 'clue_mill_ledger')?.discovered;
      const objective = !hasMillLedger
        ? 'Dere Köprüsünden Eski Su Değirmenine geç · Boğanak otunu ve değirmenin eski defterini bul'
        : 'Viraj Kaza Alanını incele, Eski Evden Gülsuyu al ve Katip Kenan’la yüzleş!';
      return {
        actTitle: 'BÖLÜM III · DEĞİRMEN & VİRAJ',
        objective,
        location,
      };
    }

    if (this.act === 4) {
      const hasCryptKey = this.inventory.find((i) => i.id === 'crypt_key')?.collected;
      const objective = !hasCryptKey
        ? 'Mezarlık Tepesindeki Mezarcı İdris’ten Taş Mahzen Anahtarını al'
        : 'Taş Mahzene gir ve isimsiz yolcunun kaydını tamamla';
      return {
        actTitle: 'BÖLÜM IV · MEZARLIK & TAŞ MAHZEN',
        objective,
        location,
      };
    }

    const hasKafur = this.inventory.find((i) => i.id === 'kafur')?.collected;
    const hasGulsuyu = this.inventory.find((i) => i.id === 'gulsuyu')?.collected;
    return {
      actTitle: 'BÖLÜM V · ÜÇ TESLİM FİŞİ',
      objective: !hasKafur
        ? 'Muhtarlık odasına gir · Belgeleri incele ve Kafur Kavanozunu al'
        : !hasGulsuyu
          ? 'Eski Köy Evinden Gülsuyu & Temiz Havlu al'
          : !this.stepFinalCamphorDone
            ? 'Gasilhaneye dön ve teneşirde kafurlu su ile son durulamayı yap'
            : !this.stepDryDone
              ? 'Temiz havlu ve gülsuyu ile cenazeyi kurula'
              : !this.stepShroudDone ? 'Cenazeyi kefenle' : this.bodyTransport === 'carried' ? 'Cenazeyi gasilhane dışındaki nakil sedyesine taşı' : 'Teneşirdeki cenazeyi kaldır',
      location,
    };
  }

  private pushHudState(
    force: boolean,
    isIndoors = this.isInsideGasilhane(this.playerPos) ||
      this.isInsideAbandoned(this.playerPos) ||
      this.isInsideMuhtar(this.playerPos) ||
      this.isInsideClinic(this.playerPos) ||
      this.isInsideMill(this.playerPos) ||
      this.isInsideCrypt(this.playerPos) ||
      !!insideOutpost(this.playerPos.x, this.playerPos.z),
    isHiding = false,
    dangerProximity = this.dangerProximity,
  ): void {
    if (force || this.elapsedTime - this.lastHudPush > 0.22) {
      this.lastHudPush = this.elapsedTime;
    }

    const meta = this.getObjectiveText();
    const ritualProgress =
      (this.stepPrepDone ? 1 : 0) +
      (this.stepWashDone ? 1 : 0) +
      (this.windowAnomalyResolved || this.shutterClosed ? 1 : 0) +
      (this.dirtyBasinDrained ? 1 : 0) +
      (this.vigilLit ? 1 : 0) +
      (this.stepFinalCamphorDone ? 1 : 0) +
      (this.stepDryDone ? 1 : 0) +
      (this.stepShroudDone ? 1 : 0);

    const cloneCase = (c: AutopsyCaseState): AutopsyCaseState => {
      const clonedAnomalies: AutopsyCaseState['anomalies'] = {};
      Object.entries(c.anomalies || {}).forEach(([aid, a]) => {
        clonedAnomalies[aid] = { ...a };
      });
      return {
        ...c,
        zones: { ...c.zones },
        anomalies: clonedAnomalies,
      };
    };

    const clonedCases: Record<AutopsyCaseId, AutopsyCaseState> = {
      case_arif: cloneCase(this.autopsyCases.case_arif),
      case_mahmut: cloneCase(this.autopsyCases.case_mahmut),
      case_unknown: cloneCase(this.autopsyCases.case_unknown),
    };

    this.onHudUpdate({
      screen: this.screen,
      survivalDay: survivalDay(this.survivalSeconds),
      isEvening: isEvening(this.survivalSeconds),
      survivalHits: this.caughtCount,
      act: this.act,
      actTitle: meta.actTitle,
      objectiveText: meta.objective,
      locationName: meta.location,
      currentDistrict: this.getCurrentDistrict(this.playerPos),
      discoveredDistricts: Array.from(this.discoveredDistricts),
      isIndoors,
      candleLit: this.candleLit,
      candleOil: Math.round(this.candleOil),
      vigilTimer: Math.ceil(this.vigilTimer),
      vigilActive: (this.act === 3 || this.act === 4) && this.stepWashDone,
      dreadLevel: Math.round(this.dreadLevel),
      stamina: Math.round(this.stamina),
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      isZooming: this.isZooming,
      violations: this.violations,
      trustScore: this.trustScore,
      interactPrompt: this.activeInteractLabel,
      captionText: this.captionText,
      isNotebookOpen: this.isNotebookOpen,
      isMuted: this.audio.isMuted(),
      isPointerLocked: this.isPointerLocked,
      hasLooked: this.hasLooked,
      isHiding,
      dangerProximity,
      windowAnomalyActive: this.windowAnomalyActive,
      dirtyBasinReady: this.dirtyBasinReady,
      inventory: this.inventory.map((i) => ({ ...i })),
      rules: this.rules.map((r) => ({ ...r })),
      clues: this.clues.map((c) => ({ ...c })),
      ritualProgress,
      endingReason: this.endingReason,
      controlSettings: { ...this.controlSettings },
      resolvedQualityTier: this.resolvedQualityTier,
      assetLoadPercent: this.assetLoadPercent,
      assetsReady: this.assetsReady,
      hasSavedGame: this.hasSavedGame,
      saveSummary: this.saveSummary,
      saveNoticeText: this.saveNoticeText,
      activeDialogue: this.getActiveDialogueState(),
      registryCaseId: this.registryCaseId,
      nightPage: this.nightPage,
      puzzleSeed: this.puzzleSeed,
      activeAutopsyCaseId: this.activeAutopsyCaseId,
      activeAutopsyTool: this.activeAutopsyTool,
      activeAutopsyCameraAngle: this.activeAutopsyCameraAngle,
      cameraFlashAlpha: this.cameraFlashAlpha,
      autopsyCases: clonedCases,
      playerMapPos: {
        x: this.playerPos.x,
        z: this.playerPos.z,
        yaw: this.yaw,
      },
      glossaryEntries: this.glossaryEntries.map((g) => ({ ...g })),
      playerGlossaryNotes: this.playerGlossaryNotes.map((n) => ({ ...n })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.softwareFence)
      (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.softwareFence);
    this.softwareFence = null;

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGlContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebGlContextRestored);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    this.vertexLight.restore();
    this.envTarget?.dispose();
    this.postProcessing?.dispose();
    const handGeometries = new Set<THREE.BufferGeometry>(), handMaterials = new Set<THREE.Material>();
    this.washingHand.traverse(o => {
      if (o instanceof THREE.Mesh) { handGeometries.add(o.geometry); handMaterials.add(o.material as THREE.Material); }
    });
    handGeometries.forEach(g => g.dispose()); handMaterials.forEach(m => m.dispose());
    if (this.scareFigure) this.camera.remove(this.scareFigure);
    disposeHorrorFigures([...this.horrorFigures, this.scareFace]);
    this.world.dispose();
    this.assets.dispose();
    this.textures.disposeAll();
    this.audio.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

