import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { VENUE_CONFIG, type VenueHotspotConfig } from '../config/venueConfig';
import {
  createMaterialLibrary,
  createStudioEnvironment,
  detectWebGLCapabilities,
} from '../three/webglUtils';
import {
  createBanquetTableSet,
  createCrystalChandelier,
  createFloralUrn,
  createFlutedMarbleColumn,
  createScallopedArchFrame,
} from '../three/mughalGeometry';

interface VenueExperience3DProps {
  onBookClick: () => void;
}

interface ProjectedPin {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

interface PhotoSceneHotspot {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  xPct: number;
  yPct: number;
  zoom: number;
  panX: number;
  panY: number;
}

interface RealHallStageView {
  id: 'marriage' | 'khinah' | 'private-party' | 'twin-arch';
  label: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
  hotspots: PhotoSceneHotspot[];
}

const REAL_HALL_VIEWS: RealHallStageView[] = [
  {
    id: 'marriage',
    label: 'Marriage Hall',
    title: 'Peach Floral Triple-Arch Marriage Stage',
    subtitle: 'Main Celebration Hall · Chandelier & Chaise Sofa',
    imageUrl: '/assets/aistudio/485112630_1046575730823891_5916890113094128626_n_7c2a4698.jpg',
    imageAlt: 'Ameer Taj Mahal Peach Floral Triple-Arch Marriage Hall Stage with crystal chandelier and chaise sofa',
    hotspots: [
      {
        id: 'm-stage',
        title: 'Peach Floral Archway',
        subtitle: 'Triple-Arch Rose Canopy',
        description:
          'Lush peach and ivory floral arches framing the ceremonial dais with cascading blossom pillars.',
        xPct: 45,
        yPct: 48,
        zoom: 1.55,
        panX: 2,
        panY: -4,
      },
      {
        id: 'm-chandelier',
        title: 'Crystal Chandeliers',
        subtitle: 'Central Tiered Illumination',
        description:
          'Crystal drop chandelier flanked by wrought-iron candelabras suspended inside the floral arches.',
        xPct: 49,
        yPct: 24,
        zoom: 1.8,
        panX: 0,
        panY: 18,
      },
      {
        id: 'm-sofa',
        title: 'Tufted Chaise Sofa',
        subtitle: 'Ceremonial Stage Seating',
        description:
          'Cream tufted chaise lounge framed by fresh floral arrangements and floating glass candle cylinders.',
        xPct: 44,
        yPct: 54,
        zoom: 1.75,
        panX: 4,
        panY: -6,
      },
      {
        id: 'm-lanterns',
        title: 'Standing Lanterns',
        subtitle: 'Symmetrical Warm Accent Lighting',
        description:
          'Tall black iron lantern stands and foreground floral pedestals completing the stage framing.',
        xPct: 19,
        yPct: 42,
        zoom: 1.75,
        panX: 24,
        panY: 4,
      },
    ],
  },
  {
    id: 'khinah',
    label: 'Khinah / Mehndi',
    title: 'Traditional Khinah & Mehndi Stage',
    subtitle: 'Festive Decor · Umbrella Canopy & Mandala Floor',
    imageUrl: '/assets/aistudio/ameeri_7_2042a0b5.jpg',
    imageAlt: 'Ameer Taj Mahal Traditional Khinah and Mehndi Stage with colorful umbrellas and mandala floor',
    hotspots: [
      {
        id: 'k-umbrellas',
        title: 'Traditional Umbrella Canopy',
        subtitle: 'Embroidered Mehndi Overhead Decor',
        description:
          'Colorful embroidered parasols suspended beneath carved Mughal arches for classic Khinah celebrations.',
        xPct: 48,
        yPct: 32,
        zoom: 1.7,
        panX: 2,
        panY: 14,
      },
      {
        id: 'k-backdrop',
        title: 'Warm Fairy-Light Curtain',
        subtitle: 'Glowing Stage Backdrop',
        description:
          'Cascading golden fairy lights behind the ceremonial sofa creating a rich evening glow.',
        xPct: 45,
        yPct: 52,
        zoom: 1.65,
        panX: 4,
        panY: -2,
      },
      {
        id: 'k-pillars',
        title: 'Vibrant Floral Pillars',
        subtitle: 'Rose & Marigold Garlands',
        description:
          'Layered red, yellow, pink, and white floral columns framing both sides of the Khinah stage.',
        xPct: 66,
        yPct: 49,
        zoom: 1.75,
        panX: -16,
        panY: 0,
      },
      {
        id: 'k-floor',
        title: 'Mandala Dance Floor',
        subtitle: 'Custom Centerpiece Walkway',
        description:
          'Illuminated mandala floor centerpiece leading directly up to the ceremonial dais.',
        xPct: 50,
        yPct: 80,
        zoom: 1.6,
        panX: 0,
        panY: -22,
      },
    ],
  },
  {
    id: 'private-party',
    label: 'Private Parties',
    title: 'Private Parties & Event Stage',
    subtitle: 'Magenta Drapery · Marigold Canopy & Lanterns',
    imageUrl: '/assets/aistudio/484017598_1042342147913916_1925252329471619842_n_3ee3c09a.jpg',
    imageAlt: 'Ameer Taj Mahal Private Party Stage with magenta drapery, marigold garlands, and illuminated lanterns',
    hotspots: [
      {
        id: 'p-canopy',
        title: 'Marigold & Rose Canopy',
        subtitle: 'Central Floral Crown',
        description:
          'Cascading marigold garlands and overhead floral crown anchoring the ceremonial seating.',
        xPct: 48,
        yPct: 26,
        zoom: 1.7,
        panX: 0,
        panY: 16,
      },
      {
        id: 'p-lanterns',
        title: 'Glowing Lantern Stands',
        subtitle: 'Symmetrical Warm Illumination',
        description:
          'Twin multi-tier standing lanterns and sculpted white floral pedestals framing the magenta backdrop.',
        xPct: 80,
        yPct: 50,
        zoom: 1.7,
        panX: -22,
        panY: 0,
      },
    ],
  },
  {
    id: 'twin-arch',
    label: 'Twin-Arch Hall',
    title: 'Twin-Arch Floral Stage & Lattice Pillars',
    subtitle: 'Engagement & Reception Stage Setup',
    imageUrl: '/assets/aistudio/ameeri_5_0fb040d4.jpg',
    imageAlt: 'Ameer Taj Mahal Twin-Arch White Floral Stage with backlit golden jaali pillars',
    hotspots: [
      {
        id: 't-arches',
        title: 'Twin Floral Archways',
        subtitle: 'Sculpted White Rose Backdrop',
        description:
          'Symmetrical dual floral arches with warm hanging lanterns and soft ivory drapery.',
        xPct: 48,
        yPct: 38,
        zoom: 1.6,
        panX: 0,
        panY: 8,
      },
      {
        id: 't-jaali',
        title: 'Backlit Lattice Pillars',
        subtitle: 'Carved Golden Jaali Columns',
        description:
          'Illuminated geometric lattice columns flanking the stage on polished marble.',
        xPct: 84,
        yPct: 52,
        zoom: 1.7,
        panX: -24,
        panY: 0,
      },
    ],
  },
];

const DEFAULT_CAMERA_POS: [number, number, number] = [0, 5.2, 15.8];
const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 2.8, -4.5];

const _projVec = new THREE.Vector3();
const _desiredPos = new THREE.Vector3(...DEFAULT_CAMERA_POS);
const _desiredTarget = new THREE.Vector3(...DEFAULT_CAMERA_TARGET);

export const VenueExperience3D: React.FC<VenueExperience3DProps> = ({
  onBookClick,
}) => {
  const [explorerMode, setExplorerMode] = useState<'photo' | '3d'>('photo');
  const [selectedStageId, setSelectedStageId] = useState<RealHallStageView['id']>('marriage');
  const [activePhotoHotspot, setActivePhotoHotspot] = useState<PhotoSceneHotspot | null>(
    REAL_HALL_VIEWS[0].hotspots[0]
  );
  const [photoTransform, setPhotoTransform] = useState({ zoom: 1, x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<VenueHotspotConfig | null>(
    VENUE_CONFIG.venueHotspots[0]
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [pins, setPins] = useState<ProjectedPin[]>([]);

  const cameraTweenRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...DEFAULT_CAMERA_POS),
    target: new THREE.Vector3(...DEFAULT_CAMERA_TARGET),
  });
  const requestRenderRef = useRef<() => void>(() => {});

  const currentStage =
    REAL_HALL_VIEWS.find((v) => v.id === selectedStageId) ?? REAL_HALL_VIEWS[0];

  const selectRealStage = (stageId: RealHallStageView['id']) => {
    setExplorerMode('photo');
    setSelectedStageId(stageId);
    const stage = REAL_HALL_VIEWS.find((v) => v.id === stageId) ?? REAL_HALL_VIEWS[0];
    setActivePhotoHotspot(stage.hotspots[0] ?? null);
    setPhotoTransform({ zoom: 1, x: 0, y: 0 });
  };

  const focusPhotoHotspot = (hs: PhotoSceneHotspot) => {
    setActivePhotoHotspot(hs);
    setDockCollapsed(false);
    setPhotoTransform({ zoom: hs.zoom, x: hs.panX, y: hs.panY });
  };

  const resetPhotoView = () => {
    setActivePhotoHotspot(null);
    setPhotoTransform({ zoom: 1, x: 0, y: 0 });
  };

  const focusHotspot = (hotspot: VenueHotspotConfig) => {
    setActiveHotspot(hotspot);
    setDockCollapsed(false);
    cameraTweenRef.current.pos.set(...hotspot.cameraPosition);
    cameraTweenRef.current.target.set(...hotspot.cameraTarget);
    cameraTweenRef.current.active = true;
    requestRenderRef.current();
  };

  const resetCamera = () => {
    setActiveHotspot(null);
    cameraTweenRef.current.pos.set(...DEFAULT_CAMERA_POS);
    cameraTweenRef.current.target.set(...DEFAULT_CAMERA_TARGET);
    cameraTweenRef.current.active = true;
    requestRenderRef.current();
  };

  useEffect(() => {
    if (explorerMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    const probe = detectWebGLCapabilities();
    if (!probe.supported) {
      setWebglFailed(true);
      return;
    }

    const isSoftwareGl = probe.isSoftwareGl;
    const isMobile = window.innerWidth < 768;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#231C18');
    scene.fog = new THREE.FogExp2('#231C18', 0.016);

    const w = container.clientWidth || 1000;
    const h = container.clientHeight || 620;
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 90);
    camera.position.set(...DEFAULT_CAMERA_POS);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const handleContextRestored = () => setWebglFailed(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const envTexture = createStudioEnvironment(renderer);
    scene.environment = envTexture;
    const mats = createMaterialLibrary(renderer, isSoftwareGl);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...DEFAULT_CAMERA_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minAzimuthAngle = -Math.PI * 0.45;
    controls.maxAzimuthAngle = Math.PI * 0.45;
    controls.minDistance = 4;
    controls.maxDistance = 24;
    controls.enablePan = false;
    controls.update();

    controls.addEventListener('start', () => {
      cameraTweenRef.current.active = false;
    });

    const hemi = new THREE.HemisphereLight('#FFF5E2', '#44352B', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFE5BC', 1.4);
    keyLight.position.set(6, 14, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = isMobile ? 512 : 1024;
    keyLight.shadow.mapSize.height = isMobile ? 512 : 1024;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const stageSpot = new THREE.SpotLight('#FFD699', 5.5, 28, Math.PI / 5, 0.5, 1.4);
    stageSpot.position.set(0, 10.5, -4);
    stageSpot.target.position.set(0, 2, -12);
    scene.add(stageSpot);
    scene.add(stageSpot.target);

    const hallGroup = new THREE.Group();
    scene.add(hallGroup);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 38), mats.marbleFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    hallGroup.add(floor);

    const runner = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 26), mats.emeraldVelvet);
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.02, 2.5);
    runner.receiveShadow = true;
    hallGroup.add(runner);

    const ceiling = new THREE.Mesh(
      new THREE.CylinderGeometry(12.2, 12.2, 36, 20, 1, true, 0, Math.PI),
      mats.marbleCream
    );
    ceiling.rotation.z = Math.PI / 2;
    ceiling.rotation.y = Math.PI / 2;
    ceiling.position.set(0, 9.2, 0);
    ceiling.material = mats.marbleCream.clone();
    ceiling.material.side = THREE.BackSide;
    hallGroup.add(ceiling);

    [-12, -6, 0, 6, 12].forEach((rz) => {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(11.6, 0.14, 8, 28, Math.PI),
        mats.goldBrushed
      );
      rib.position.set(0, 9.2, rz);
      hallGroup.add(rib);
    });

    [-7.5, -1.5, 5.0].forEach((cz, idx) => {
      const chand = createCrystalChandelier(idx === 1 ? 1.05 : 0.85, mats, idx === 1);
      chand.position.set(0, 10.6, cz);
      hallGroup.add(chand);
    });

    [-9, -3, 3, 9].forEach((bz) => {
      [-9.2, 9.2].forEach((sideX) => {
        const arch = createScallopedArchFrame(5.8, 8.6, 0.5, 3.6, 6.8, mats);
        arch.rotation.y = sideX < 0 ? Math.PI / 2 : -Math.PI / 2;
        arch.position.set(sideX, 0, bz);
        hallGroup.add(arch);

        const jaali = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6.4), mats.jaaliBacklit);
        jaali.rotation.y = sideX < 0 ? Math.PI / 2 : -Math.PI / 2;
        jaali.position.set(sideX + (sideX < 0 ? -0.45 : 0.45), 3.4, bz);
        hallGroup.add(jaali);

        const pillar = createFlutedMarbleColumn(7.6, 0.28, mats);
        pillar.position.set(sideX + (sideX < 0 ? 0.55 : -0.55), 0, bz - 2.9);
        hallGroup.add(pillar);
      });
    });

    const stageGroup = new THREE.Group();
    stageGroup.position.set(0, 0, -12.4);
    hallGroup.add(stageGroup);

    const stageDeck = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.68, 4.8),
      mats.marbleIvory
    );
    stageDeck.position.y = 0.34;
    stageDeck.receiveShadow = true;
    stageGroup.add(stageDeck);

    const stageStep = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.34, 0.9),
      mats.marbleCream
    );
    stageStep.position.set(0, 0.17, 2.8);
    stageGroup.add(stageStep);

    const backdrop = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 6.4, 0.3),
      mats.emeraldVelvet
    );
    backdrop.position.set(0, 3.88, -1.9);
    stageGroup.add(backdrop);

    const stageArch = createScallopedArchFrame(8.8, 6.4, 0.45, 5.2, 5.0, mats);
    stageArch.position.set(0, 0.68, -0.8);
    stageGroup.add(stageArch);

    const sofaBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.48, 0.95),
      mats.champagneFabric
    );
    sofaBase.position.set(0, 0.92, 0.2);
    stageGroup.add(sofaBase);

    const sofaBack = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.85, 0.22),
      mats.goldBrushed
    );
    sofaBack.position.set(0, 1.38, -0.2);
    stageGroup.add(sofaBack);

    [-3.6, -2.4, 2.4, 3.6].forEach((fx) => {
      const urn = createFloralUrn(mats, 0.95);
      urn.position.set(fx, 0.68, 0.7);
      stageGroup.add(urn);
    });

    const tableCoords: [number, number][] = [
      [-5.3, -4.8],
      [-5.3, 0.2],
      [-5.3, 5.2],
      [-5.3, 10.2],
      [5.3, -4.8],
      [5.3, 0.2],
      [5.3, 5.2],
      [5.3, 10.2],
    ];
    tableCoords.forEach(([tx, tz]) => {
      const tableSet = createBanquetTableSet(mats);
      tableSet.position.set(tx, 0, tz);
      hallGroup.add(tableSet);
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    function projectHotspots() {
      const cw = container?.clientWidth || 1000;
      const ch = container?.clientHeight || 620;
      const nextPins: ProjectedPin[] = VENUE_CONFIG.venueHotspots.map((hs) => {
        _projVec.set(hs.position[0], hs.position[1], hs.position[2]);
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        return {
          id: hs.id,
          x: ((_projVec.x + 1) / 2) * cw,
          y: ((-_projVec.y + 1) / 2) * ch,
          visible,
        };
      });
      setPins(nextPins);
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const delta = Math.min(clock.getDelta(), 0.1);
        const tween = cameraTweenRef.current;
        let stillAnimating = false;

        if (tween.active) {
          _desiredPos.copy(tween.pos);
          _desiredTarget.copy(tween.target);

          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, 4.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, 4.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, 4.5, delta);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 4.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 4.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 4.5, delta);

          if (
            camera.position.distanceTo(_desiredPos) < 0.05 &&
            controls.target.distanceTo(_desiredTarget) < 0.05
          ) {
            camera.position.copy(_desiredPos);
            controls.target.copy(_desiredTarget);
            tween.active = false;
          } else {
            stillAnimating = true;
          }
        }

        const dampingChanged = controls.update();
        if (dampingChanged && !isSoftwareGl) {
          stillAnimating = true;
        }

        renderer.render(scene, camera);
        projectHotspots();

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillAnimating) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const handleResize = () => {
      if (!container) return;
      const rw = container.clientWidth || 1000;
      const rh = container.clientHeight || 620;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      ceiling.material.dispose();
      envTexture.dispose();
      mats.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [explorerMode]);

  return (
    <section
      id="venue"
      className="relative py-20 md:py-28 bg-[#EDE4D5]/55 border-t border-[#D8C9B3]/70"
    >
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 mb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-2">
              Inside Ameer Taj Mahal
            </p>
            <h2 className="font-display text-3xl md:text-5xl font-medium text-[#30251F] text-balance">
              Explore Our Grand Hall
            </h2>
          </div>
          <p className="text-sm md:text-base text-[#5B4B42] max-w-md leading-relaxed">
            Switch between our Marriage Hall and Khinah / Mehndi stage views, click landmarks to
            zoom into details, or explore the interactive 3D model.
          </p>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 md:px-10">
        <div className="relative w-full h-[540px] md:h-[660px] rounded-sm overflow-hidden border border-[#D8C9B3] bg-[#231C18]">
          {explorerMode === 'photo' ? (
            <>
              {/* Interactive Pan & Zoom Real Hall Photo Viewport */}
              <div
                onPointerDown={(e) => {
                  isDraggingRef.current = true;
                  dragStartRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    panX: photoTransform.x,
                    panY: photoTransform.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!isDraggingRef.current) return;
                  const dx = ((e.clientX - dragStartRef.current.x) / 600) * 35;
                  const dy = ((e.clientY - dragStartRef.current.y) / 400) * 35;
                  const maxPan = (photoTransform.zoom - 1) * 32;
                  setPhotoTransform((prev) => ({
                    ...prev,
                    x: Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panX + dx)),
                    y: Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panY + dy)),
                  }));
                }}
                onPointerUp={() => {
                  isDraggingRef.current = false;
                }}
                onPointerLeave={() => {
                  isDraggingRef.current = false;
                }}
                className="relative w-full h-full overflow-hidden cursor-grab active:cursor-grabbing select-none"
              >
                <div
                  className="w-full h-full transition-transform duration-500 ease-out will-change-transform"
                  style={{
                    transform: `scale(${photoTransform.zoom}) translate3d(${photoTransform.x}%, ${photoTransform.y}%, 0)`,
                  }}
                >
                  <img
                    src={currentStage.imageUrl}
                    alt={currentStage.imageAlt}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-full h-full object-cover"
                  />
                  {/* Hotspot Pins on the Real Stage Photo */}
                  {currentStage.hotspots.map((hs, idx) => {
                    const isSelected = activePhotoHotspot?.id === hs.id;
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          focusPhotoHotspot(hs);
                        }}
                        aria-label={`Inspect ${hs.title}`}
                        style={{
                          left: `${hs.xPct}%`,
                          top: `${hs.yPct}%`,
                          transform: `translate(-50%, -50%) scale(${1 / photoTransform.zoom})`,
                        }}
                        className={`absolute flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium tracking-wider transition-colors duration-150 cursor-pointer border ${
                          isSelected
                            ? 'bg-[#C5A15A] text-[#1B1613] border-[#F8F5EF]'
                            : 'bg-[#1B1613]/85 text-[#F8F5EF] border-[#C5A15A]/75 hover:bg-[#C5A15A] hover:text-[#1B1613]'
                        }`}
                      >
                        <span className="tabular-nums font-semibold">0{idx + 1}</span>
                        <span className="hidden sm:inline whitespace-nowrap">{hs.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Top-Left Stage Label */}
              <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-[#1B1613]/82 border border-[#C5A15A]/45 rounded-sm text-[11px] tracking-widest uppercase text-[#E8D7B5]">
                <Camera className="w-3.5 h-3.5 text-[#C5A15A]" aria-hidden="true" />
                <span>{currentStage.label}</span>
              </div>

              {/* Top-Right Zoom Controls */}
              <div className="absolute top-4 right-4 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPhotoTransform((prev) => ({
                      ...prev,
                      zoom: Math.min(2.2, Number((prev.zoom + 0.25).toFixed(2))),
                    }))
                  }
                  aria-label="Zoom in"
                  className="p-2 bg-[#1B1613]/85 text-[#F8F5EF] border border-[#C5A15A]/45 rounded-sm hover:border-[#C5A15A] cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPhotoTransform((prev) => {
                      const nextZoom = Math.max(1, Number((prev.zoom - 0.25).toFixed(2)));
                      return nextZoom === 1 ? { zoom: 1, x: 0, y: 0 } : { ...prev, zoom: nextZoom };
                    })
                  }
                  aria-label="Zoom out"
                  className="p-2 bg-[#1B1613]/85 text-[#F8F5EF] border border-[#C5A15A]/45 rounded-sm hover:border-[#C5A15A] cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Dedicated WebGL Mount */}
              <div
                ref={mountRef}
                className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
              />

              {webglFailed && (
                <img
                  src={VENUE_CONFIG.venueVisualFallback}
                  alt="Ameer Taj Mahal Grand Hall"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}

              {!webglFailed && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {pins.map((pin, idx) => {
                    if (!pin.visible) return null;
                    const hs = VENUE_CONFIG.venueHotspots[idx];
                    const isSelected = activeHotspot?.id === hs.id;
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => focusHotspot(hs)}
                        aria-label={`Inspect ${hs.title}`}
                        style={{
                          transform: `translate(${pin.x}px, ${pin.y}px) translate(-50%, -50%)`,
                        }}
                        className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium tracking-wider transition-colors duration-150 cursor-pointer border ${
                          isSelected
                            ? 'bg-[#C5A15A] text-[#1B1613] border-[#F8F5EF]'
                            : 'bg-[#1B1613]/82 text-[#F8F5EF] border-[#C5A15A]/70 hover:bg-[#C5A15A] hover:text-[#1B1613]'
                        }`}
                      >
                        <span className="tabular-nums font-semibold">0{idx + 1}</span>
                        <span className="hidden sm:inline whitespace-nowrap">{hs.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-[#1B1613]/78 border border-[#C5A15A]/40 rounded-sm text-[11px] tracking-widest uppercase text-[#E8D7B5]">
                <Compass className="w-3.5 h-3.5 text-[#C5A15A]" aria-hidden="true" />
                <span>Interactive 3D Hall</span>
              </div>
            </>
          )}

          {/* Unified Collapsible Bottom Dock */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(960px,94%)] z-20 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="mb-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1B1613]/90 text-[#E8D7B5] border border-[#C5A15A]/50 rounded-sm text-[11px] tracking-widest uppercase hover:text-[#F8F5EF] transition-colors cursor-pointer whitespace-nowrap"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Show Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="w-full bg-[#1B1613]/92 border border-[#C5A15A]/45 rounded-sm p-4 text-[#F8F5EF]">
                {/* Top Row: Hall Stage Switcher + 3D Model Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#C5A15A]/25">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {REAL_HALL_VIEWS.map((stage) => {
                      const active = explorerMode === 'photo' && selectedStageId === stage.id;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => selectRealStage(stage.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#C5A15A] text-[#1B1613]'
                              : 'bg-[#2C231E] text-[#E8D7B5] hover:bg-[#3A2E27]'
                          }`}
                        >
                          <Camera className="w-3 h-3" aria-hidden="true" />
                          <span>{stage.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setExplorerMode('3d')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                        explorerMode === '3d'
                          ? 'bg-[#C5A15A] text-[#1B1613]'
                          : 'bg-[#2C231E] text-[#E8D7B5] hover:bg-[#3A2E27]'
                      }`}
                    >
                      <Box className="w-3 h-3" aria-hidden="true" />
                      <span>3D Model</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onBookClick}
                    className="px-3.5 py-1.5 text-[11px] font-semibold tracking-wider uppercase rounded-sm bg-[#F8F5EF] text-[#30251F] hover:bg-[#E8D7B5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Book Hall
                  </button>
                </div>

                {explorerMode === 'photo' ? (
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      {activePhotoHotspot ? (
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#C5A15A] tracking-widest uppercase">
                            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{activePhotoHotspot.subtitle}</span>
                          </div>
                          <h3 className="font-display text-xl md:text-2xl text-[#F8F5EF] mt-0.5">
                            {activePhotoHotspot.title}
                          </h3>
                          <p className="text-xs md:text-sm text-[#D8C9B3] mt-1 leading-relaxed line-clamp-2">
                            {activePhotoHotspot.description}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs text-[#C5A15A] tracking-widest uppercase">
                            {currentStage.subtitle}
                          </p>
                          <h3 className="font-display text-xl text-[#F8F5EF] mt-0.5">
                            {currentStage.title}
                          </h3>
                          <p className="text-xs text-[#D8C9B3] mt-1">
                            Select any landmark or use the zoom controls to inspect the stage setup.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {currentStage.hotspots.map((hs, idx) => {
                        const active = activePhotoHotspot?.id === hs.id;
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            onClick={() => focusPhotoHotspot(hs)}
                            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#C5A15A] text-[#1B1613]'
                                : 'bg-[#2C231E] text-[#E8D7B5] hover:bg-[#3A2E27]'
                            }`}
                          >
                            0{idx + 1}. {hs.title.split(' ')[0]}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={resetPhotoView}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-sm bg-[#173C32] text-[#F8F5EF] hover:bg-[#1F5043] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      {activeHotspot ? (
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#C5A15A] tracking-widest uppercase">
                            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{activeHotspot.subtitle}</span>
                          </div>
                          <h3 className="font-display text-xl md:text-2xl text-[#F8F5EF] mt-0.5">
                            {activeHotspot.title}
                          </h3>
                          <p className="text-xs md:text-sm text-[#D8C9B3] mt-1 leading-relaxed line-clamp-2">
                            {activeHotspot.description}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs text-[#C5A15A] tracking-widest uppercase">
                            Full Hall Perspective
                          </p>
                          <h3 className="font-display text-xl text-[#F8F5EF] mt-0.5">
                            Grand Interior Overview
                          </h3>
                          <p className="text-xs text-[#D8C9B3] mt-1">
                            Select any viewpoint below to inspect the architecture, lighting, stage, or guest seating.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {VENUE_CONFIG.venueHotspots.map((hs, idx) => {
                        const active = activeHotspot?.id === hs.id;
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            onClick={() => focusHotspot(hs)}
                            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#C5A15A] text-[#1B1613]'
                                : 'bg-[#2C231E] text-[#E8D7B5] hover:bg-[#3A2E27]'
                            }`}
                          >
                            0{idx + 1}. {hs.title.split(' ')[0]}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={resetCamera}
                        title="Reset View"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-sm bg-[#173C32] text-[#F8F5EF] hover:bg-[#1F5043] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
