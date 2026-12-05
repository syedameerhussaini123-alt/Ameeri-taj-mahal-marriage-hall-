import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Box, Camera } from 'lucide-react';
import { VENUE_CONFIG } from '../config/venueConfig';
import {
  createMaterialLibrary,
  createStudioEnvironment,
  detectWebGLCapabilities,
} from '../three/webglUtils';
import {
  createChhatriPavilion,
  createCrystalChandelier,
  createCypressTree,
  createFloralUrn,
  createFlutedMarbleColumn,
  createMarbleFountain,
  createOnionDomeWithFinial,
  createScallopedArchFrame,
} from '../three/mughalGeometry';

gsap.registerPlugin(ScrollTrigger);

interface Hero3DProps {
  exploreTriggerCount: number;
  onExploreArrive: () => void;
  onBookClick: () => void;
  onSceneReady: () => void;
}

const _camTarget = new THREE.Vector3(0, 3.8, -6);

export const Hero3D: React.FC<Hero3DProps> = ({
  exploreTriggerCount,
  onExploreArrive,
  onBookClick,
  onSceneReady,
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const photoLayerRef = useRef<HTMLImageElement>(null);
  const [heroMode, setHeroMode] = useState<'photo' | '3d'>('photo');
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const camStateRef = useRef({
    baseZ: 24,
    baseY: 4.1,
    lookY: 3.8,
    mouseX: 0,
    mouseY: 0,
    scrollProgress: 0,
    isExploring: false,
  });
  const onExploreArriveRef = useRef(onExploreArrive);
  onExploreArriveRef.current = onExploreArrive;
  const onSceneReadyRef = useRef(onSceneReady);
  onSceneReadyRef.current = onSceneReady;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Signal ready immediately in photo mode so the opening curtain reveals the main hall photo promptly
  useEffect(() => {
    if (heroMode === 'photo') {
      const t = window.setTimeout(() => onSceneReadyRef.current(), 250);
      return () => window.clearTimeout(t);
    }
  }, [heroMode]);

  // Mouse parallax + scroll zoom for the front Marriage Hall Photo
  useEffect(() => {
    if (heroMode !== 'photo') return;
    const section = sectionRef.current;
    const img = photoLayerRef.current;
    if (!section || !img) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let scrollZoom = 0;

    const scrollCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          scrollZoom = self.progress * 0.08;
        },
      });
    }, section);

    const onMouseMove = (e: MouseEvent) => {
      if (reducedMotion) return;
      targetX = (e.clientX / window.innerWidth - 0.5) * -18;
      targetY = (e.clientY / window.innerHeight - 0.5) * -12;
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const loop = () => {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      const scale = reducedMotion ? 1 : 1.05 + scrollZoom;
      img.style.transform = `translate3d(${curX}px, ${curY}px, 0) scale(${scale})`;
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      scrollCtx.revert();
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [heroMode, reducedMotion]);

  // Explore button transition
  useEffect(() => {
    if (exploreTriggerCount === 0) return;

    if (heroMode === 'photo') {
      const img = photoLayerRef.current;
      if (img && !reducedMotion) {
        gsap.to(img, {
          scale: 1.14,
          duration: 0.65,
          ease: 'power2.inOut',
          onComplete: () => {
            onExploreArriveRef.current();
          },
        });
      } else {
        onExploreArriveRef.current();
      }
      return;
    }

    const state = camStateRef.current;
    state.isExploring = true;
    gsap.to(state, {
      baseZ: 5.5,
      baseY: 3.1,
      lookY: 3.2,
      duration: 1.25,
      ease: 'power3.inOut',
      onComplete: () => {
        onExploreArriveRef.current();
        window.setTimeout(() => {
          state.isExploring = false;
          gsap.to(state, {
            baseZ: 19.5,
            baseY: 3.8,
            lookY: 3.8,
            duration: 0.8,
            ease: 'power2.out',
          });
        }, 450);
      },
    });
  }, [exploreTriggerCount, heroMode, reducedMotion]);

  // Three.js 3D Palace Scene (active when heroMode === '3d')
  useEffect(() => {
    if (heroMode !== '3d') return;
    const container = mountRef.current;
    const section = sectionRef.current;
    if (!container || !section) return;

    const probe = detectWebGLCapabilities();
    if (!probe.supported) {
      setWebglFailed(true);
      onSceneReadyRef.current();
      return;
    }

    const isSoftwareGl = probe.isSoftwareGl;
    const isMobile = window.innerWidth < 768;

    const scene = new THREE.Scene();
    const horizonColor = new THREE.Color('#1B1613');
    scene.background = horizonColor;
    scene.fog = new THREE.FogExp2('#1B1613', 0.0175);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 160);
    camera.position.set(0, 4.1, 24);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      onSceneReadyRef.current();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.25;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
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
    const handleContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const envTexture = createStudioEnvironment(renderer);
    scene.environment = envTexture;

    const mats = createMaterialLibrary(renderer, isSoftwareGl);

    const hemiLight = new THREE.HemisphereLight('#7889A4', '#3A2C22', 0.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFE2B3', 1.9);
    keyLight.position.set(16, 22, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = isMobile ? 1024 : 2048;
    keyLight.shadow.mapSize.height = isMobile ? 1024 : 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    const d = 24;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#C8D9EC', 0.55);
    rimLight.position.set(-14, 14, -22);
    scene.add(rimLight);

    const portalGlow = new THREE.PointLight('#FFBF69', 9.0, 26, 1.4);
    portalGlow.position.set(0, 4.6, -2.5);
    scene.add(portalGlow);

    const palaceGroup = new THREE.Group();
    scene.add(palaceGroup);

    const courtyardFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      mats.marbleFloor
    );
    courtyardFloor.rotation.x = -Math.PI / 2;
    courtyardFloor.receiveShadow = true;
    palaceGroup.add(courtyardFloor);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.9, 14),
      mats.marbleCream
    );
    plinth.position.set(0, 0.45, -10.5);
    plinth.receiveShadow = true;
    palaceGroup.add(plinth);

    for (let s = 0; s < 3; s++) {
      const stepW = 11.5 + (2 - s) * 0.7;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(stepW, 0.3, 0.75),
        mats.marbleIvory
      );
      step.position.set(0, 0.15 + s * 0.3, -2.4 - s * 0.65);
      step.receiveShadow = true;
      palaceGroup.add(step);
    }

    const facadeY = 0.9;
    const centralPishtaq = createScallopedArchFrame(10.8, 10.6, 1.2, 6.2, 8.2, mats);
    centralPishtaq.position.set(0, facadeY, -5.2);
    palaceGroup.add(centralPishtaq);

    const vestibuleBack = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 9.2),
      mats.jaaliBacklit
    );
    vestibuleBack.position.set(0, facadeY + 4.6, -9.8);
    palaceGroup.add(vestibuleBack);

    const vestibuleFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 5.4),
      mats.marbleFloor
    );
    vestibuleFloor.rotation.x = -Math.PI / 2;
    vestibuleFloor.position.set(0, facadeY + 0.02, -7.2);
    palaceGroup.add(vestibuleFloor);

    [-3.85, 3.85].forEach((xPos) => {
      const col = createFlutedMarbleColumn(8.4, 0.36, mats);
      col.position.set(xPos, facadeY, -4.45);
      palaceGroup.add(col);
    });

    const heroChandelier = createCrystalChandelier(1.15, mats, true);
    heroChandelier.position.set(0, facadeY + 8.6, -6.2);
    palaceGroup.add(heroChandelier);

    [-8.6, 8.6].forEach((bx) => {
      const wingArch = createScallopedArchFrame(6.2, 8.2, 0.9, 3.6, 6.0, mats);
      wingArch.position.set(bx, facadeY, -5.6);
      palaceGroup.add(wingArch);

      const wingBack = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 7.2),
        mats.jaaliBacklit
      );
      wingBack.position.set(bx, facadeY + 3.6, -6.25);
      palaceGroup.add(wingBack);

      const wingCol = createFlutedMarbleColumn(7.4, 0.28, mats);
      wingCol.position.set(bx + (bx < 0 ? -2.9 : 2.9), facadeY, -5.0);
      palaceGroup.add(wingCol);
    });

    const mainDome = createOnionDomeWithFinial(3.35, mats);
    mainDome.position.set(0, facadeY + 10.7, -8.2);
    palaceGroup.add(mainDome);

    [-6.6, 6.6].forEach((cx) => {
      const chhatri = createChhatriPavilion(0.92, mats);
      chhatri.position.set(cx, facadeY + 8.3, -6.8);
      palaceGroup.add(chhatri);
    });

    [-13.4, 13.4].forEach((mx) => {
      const tower = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.32, 1.4, 8),
        mats.marbleCream
      );
      base.position.y = 0.7;
      tower.add(base);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 1.08, 11.4, 8),
        mats.marbleIvory
      );
      shaft.position.y = 7.1;
      shaft.castShadow = true;
      tower.add(shaft);

      [4.8, 8.8, 12.6].forEach((ry) => {
        const balcony = new THREE.Mesh(
          new THREE.CylinderGeometry(1.18, 1.0, 0.3, 8),
          mats.goldBrushed
        );
        balcony.position.y = ry;
        tower.add(balcony);
      });

      const minaretCap = createChhatriPavilion(0.68, mats);
      minaretCap.position.y = 12.75;
      tower.add(minaretCap);

      tower.position.set(mx, 0, -5.4);
      palaceGroup.add(tower);
    });

    const poolRim = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.24, 24.5),
      mats.marbleCream
    );
    poolRim.position.set(0, 0.12, 10.8);
    poolRim.receiveShadow = true;
    palaceGroup.add(poolRim);

    const poolWater = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 23.8),
      mats.waterReflective
    );
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(0, 0.26, 10.8);
    palaceGroup.add(poolWater);

    [4.0, 10.8, 17.6].forEach((fz) => {
      const fountain = createMarbleFountain(mats);
      fountain.position.set(0, 0.2, fz);
      palaceGroup.add(fountain);
    });

    [1.5, 6.2, 11.0, 15.8].forEach((gz, idx) => {
      [-3.4, 3.4].forEach((gx) => {
        const urn = createFloralUrn(mats, 0.9);
        urn.position.set(gx, 0, gz);
        palaceGroup.add(urn);
      });
      if (idx < 3) {
        [-6.6, 6.6].forEach((tx) => {
          const cypress = createCypressTree(4.2 + (idx % 2) * 0.5, mats);
          cypress.position.set(tx, 0, gz + 1.2);
          palaceGroup.add(cypress);
        });
      }
    });

    const particleCount = isMobile || isSoftwareGl ? 70 : 180;
    const particlePos = new Float32Array(particleCount * 3);
    const particlePhase = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 28;
      particlePos[i * 3 + 1] = 0.6 + Math.random() * 11;
      particlePos[i * 3 + 2] = -6 + Math.random() * 26;
      particlePhase[i] = Math.random() * Math.PI * 2;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({
      color: '#E8C67A',
      size: 0.09,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const goldenMotes = new THREE.Points(particleGeo, particleMat);
    scene.add(goldenMotes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const state = camStateRef.current;
    gsap.to(renderer, {
      toneMappingExposure: 1.12,
      duration: 1.6,
      ease: 'power2.out',
      onComplete: () => {
        onSceneReadyRef.current();
      },
    });
    gsap.fromTo(
      state,
      { baseZ: 25.5, baseY: 4.9 },
      { baseZ: 19.5, baseY: 3.8, duration: 2.0, ease: 'power3.out' }
    );

    const scrollCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          state.scrollProgress = self.progress;
        },
      });
    }, section);

    const handleMouseMove = (e: MouseEvent) => {
      if (reducedMotion) return;
      state.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      state.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let smoothMouseX = 0;
    let smoothMouseY = 0;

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

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      smoothMouseX = THREE.MathUtils.damp(smoothMouseX, state.mouseX, 3.5, delta);
      smoothMouseY = THREE.MathUtils.damp(smoothMouseY, state.mouseY, 3.5, delta);

      const scrollOffset = state.isExploring ? 0 : state.scrollProgress * 7.5;
      camera.position.x = smoothMouseX * 1.15;
      camera.position.y = state.baseY - smoothMouseY * 0.45 - state.scrollProgress * 0.5;
      camera.position.z = state.baseZ - scrollOffset;

      _camTarget.set(smoothMouseX * 0.35, state.lookY, -6);
      camera.lookAt(_camTarget);

      heroChandelier.rotation.y = elapsed * 0.14;
      portalGlow.intensity = 9.0 + Math.sin(elapsed * 1.6) * 0.65;

      if (!reducedMotion) {
        const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < particleCount; i++) {
          let py = posAttr.getY(i) + delta * 0.24;
          if (py > 12) py = 0.6;
          posAttr.setY(i, py);
          posAttr.setX(i, posAttr.getX(i) + Math.sin(elapsed * 0.6 + particlePhase[i]) * 0.0025);
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      scrollCtx.revert();
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      particleGeo.dispose();
      particleMat.dispose();
      envTexture.dispose();
      mats.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [heroMode, reducedMotion]);

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative w-full h-screen min-h-[680px] overflow-hidden bg-[#1B1613] text-[#F8F5EF]"
    >
      {/* Front Main Visual: Venue Building Photo by default, or Interactive 3D Palace */}
      {heroMode === 'photo' || webglFailed ? (
        <div className="absolute inset-0 w-full h-full overflow-hidden">
          <img
            ref={photoLayerRef}
            src={VENUE_CONFIG.heroVisualFallback}
            alt="Ameer Taj Mahal exterior architectural view with mountain backdrop"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover will-change-transform"
          />
        </div>
      ) : (
        <div ref={mountRef} className="absolute inset-0 w-full h-full" aria-hidden="true" />
      )}

      {/* Measured contrast scrim ensuring 4.5:1 legibility */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#16110E]/92 via-[#16110E]/42 to-[#16110E]/55"
        aria-hidden="true"
      />

      {/* Semantic Editorial Hero Overlay */}
      <div className="relative z-10 h-full max-w-[1200px] mx-auto px-6 md:px-10 flex flex-col justify-end pb-12 md:pb-16">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs md:text-sm tracking-[0.28em] uppercase text-[#E8D7B5] mb-3">
              {VENUE_CONFIG.business.subtitle}
            </p>
            <h1
              className="font-display font-medium tracking-[0.06em] text-[#F8F5EF] leading-[1.04] text-balance"
              style={{ fontSize: 'clamp(2.5rem, 5.2vw, 4.5rem)' }}
            >
              {VENUE_CONFIG.business.name}
            </h1>
            <p className="mt-4 text-base md:text-xl font-display italic text-[#E8D7B5] tracking-wide max-w-xl">
              &ldquo;{VENUE_CONFIG.business.heroQuote}&rdquo;
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  const event = new CustomEvent('atm:explore-venue');
                  window.dispatchEvent(event);
                }}
                className="px-7 py-3.5 bg-[#C5A15A] text-[#1B1613] text-xs font-semibold tracking-[0.18em] uppercase rounded-sm hover:bg-[#D4B474] transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8D7B5]"
              >
                EXPLORE OUR VENUE
              </button>
              <button
                type="button"
                onClick={onBookClick}
                className="px-7 py-3.5 bg-[#1B1613]/80 text-[#F8F5EF] border border-[#C5A15A]/70 text-xs font-semibold tracking-[0.18em] uppercase rounded-sm hover:bg-[#C5A15A]/20 transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8D7B5]"
              >
                BOOK YOUR EVENT
              </button>
            </div>
          </div>

          {/* Toggle between Real Venue Photo & 3D Palace Entrance */}
          <div className="flex items-center gap-2 shrink-0 self-start lg:self-end">
            <button
              type="button"
              onClick={() => setHeroMode('photo')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold tracking-wider uppercase rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                heroMode === 'photo'
                  ? 'bg-[#C5A15A] text-[#1B1613] border-[#C5A15A]'
                  : 'bg-[#1B1613]/80 text-[#E8D7B5] border-[#C5A15A]/45 hover:border-[#C5A15A]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Venue Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setHeroMode('3d')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold tracking-wider uppercase rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                heroMode === '3d'
                  ? 'bg-[#C5A15A] text-[#1B1613] border-[#C5A15A]'
                  : 'bg-[#1B1613]/80 text-[#E8D7B5] border-[#C5A15A]/45 hover:border-[#C5A15A]'
              }`}
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              <span>3D Palace</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
