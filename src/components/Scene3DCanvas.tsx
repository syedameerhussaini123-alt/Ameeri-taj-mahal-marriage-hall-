import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStudioEnvironment, detectWebGLCapabilities } from '../three/webglUtils';

interface Scene3DCanvasProps {
  onReady?: () => void;
}

const _lookVec = new THREE.Vector3();

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function makeRoundedRectPath(w: number, h: number, r: number): THREE.Path {
  const p = new THREE.Path();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  p.moveTo(-hw + rad, -hh);
  p.lineTo(hw - rad, -hh);
  p.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  p.lineTo(hw, hh - rad);
  p.quadraticCurveTo(hw, hh, hw - rad, hh);
  p.lineTo(-hw + rad, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  p.lineTo(-hw, -hh + rad);
  p.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return p;
}

function createConicRingTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createConicGradient(Math.PI * 1.1, size / 2, size / 2);
  grad.addColorStop(0.0, '#ff3d8b');
  grad.addColorStop(0.16, '#ff5a5f');
  grad.addColorStop(0.32, '#ff8a3d');
  grad.addColorStop(0.5, '#ffb347');
  grad.addColorStop(0.68, '#ff8a3d');
  grad.addColorStop(0.84, '#ff5a5f');
  grad.addColorStop(1.0, '#ff3d8b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 20, 20, 0.28)');
  grad.addColorStop(0.55, 'rgba(20, 20, 20, 0.1)');
  grad.addColorStop(1, 'rgba(20, 20, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Scene3DCanvas: React.FC<Scene3DCanvasProps> = ({ onReady }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probe = detectWebGLCapabilities();
    if (!probe.supported) {
      onReadyRef.current?.();
      return;
    }

    const isSoftwareGl = probe.isSoftwareGl;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const scene = new THREE.Scene();
    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);
    camera.position.set(0, 1.1, width <= 900 ? 11.6 * 1.25 : 11.6);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onReadyRef.current?.();
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const envTexture = createStudioEnvironment(renderer);
    scene.environment = envTexture;
    scene.environmentIntensity = 0.9;

    // 3-Point Warm Light Studio Rig
    const hemiLight = new THREE.HemisphereLight('#fff6ee', '#d9d2c8', 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff3e6', 1.7);
    keyLight.position.set(-3, 5, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.radius = 6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#fff0e6', 1.2);
    rimLight.position.set(4, 2, -4);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight('#ff9a6a', 2.2, 6);
    fillLight.position.set(-3.2, 1.2, 0.6);
    scene.add(fillLight);

    // Materials
    const ringTexture = createConicRingTexture(renderer);
    const contactShadowTex = createContactShadowTexture();

    const shellMat = new THREE.MeshPhysicalMaterial({
      color: '#eeebe6',
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
    });
    const shellLightMat = new THREE.MeshPhysicalMaterial({
      color: '#f8f6f2',
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: '#1b1b1f',
      roughness: 0.55,
      metalness: 0.3,
    });
    const deepDarkMat = new THREE.MeshStandardMaterial({
      color: '#0f0f12',
      roughness: 0.6,
      metalness: 0.15,
    });
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#2a2928',
      roughness: 0.9,
      metalness: 0.05,
    });
    const ringMat = new THREE.MeshPhysicalMaterial({
      map: ringTexture,
      emissiveMap: ringTexture,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.22,
      roughness: 0.5,
      metalness: 0.05,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    });

    const ledAmberMat = new THREE.MeshStandardMaterial({
      color: '#ff8a3d',
      emissive: '#ff8a3d',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const ledCoralMat = new THREE.MeshStandardMaterial({
      color: '#ff5a5f',
      emissive: '#ff5a5f',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const ledPinkMat = new THREE.MeshStandardMaterial({
      color: '#ff3d8b',
      emissive: '#ff3d8b',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    // Dynamic 512px Face Canvas
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const faceCtx = faceCanvas.getContext('2d')!;
    const faceTexture = new THREE.CanvasTexture(faceCanvas);
    faceTexture.colorSpace = THREE.SRGBColorSpace;
    faceTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const screenMat = new THREE.MeshPhysicalMaterial({
      color: '#050507',
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: faceTexture,
      emissiveIntensity: 1.6,
    });

    // Build Root & Pedestal
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const pedestal = new THREE.Mesh(
      new RoundedBoxGeometry(1.75, 1.6, 1.75, 3, 0.06),
      pedestalMat
    );
    pedestal.position.set(0, -2.22, 0);
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    rootGroup.add(pedestal);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.8),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, -1.41, 0);
    rootGroup.add(contactShadow);

    // Body Group (rotates with scroll/pointer)
    const bodyGroup = new THREE.Group();
    rootGroup.add(bodyGroup);

    // Legs & Feet sitting cleanly on pedestal top (y = -1.42)
    [-0.3, 0.3].forEach((lx) => {
      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), jointMat);
      hip.position.set(lx, -0.78, 0);
      bodyGroup.add(hip);

      const leg = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.42, 0.36, 3, 0.08), shellMat);
      leg.position.set(lx, -1.04, 0);
      leg.castShadow = true;
      bodyGroup.add(leg);

      const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 14), jointMat);
      ankle.position.set(lx, -1.24, 0.02);
      bodyGroup.add(ankle);

      const foot = new THREE.Mesh(
        new RoundedBoxGeometry(0.36, 0.18, 0.48, 3, 0.07),
        shellLightMat
      );
      foot.position.set(lx, -1.33, 0.06);
      foot.castShadow = true;
      bodyGroup.add(foot);
    });

    // Pelvis
    const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.24, 0.72, 3, 0.08), jointMat);
    pelvis.position.set(0, -0.66, 0);
    bodyGroup.add(pelvis);

    // Torso
    const torso = new THREE.Mesh(new RoundedBoxGeometry(1.22, 1.12, 0.92, 4, 0.24), shellMat);
    torso.position.set(0, 0.02, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const chestSlab = new THREE.Mesh(
      new RoundedBoxGeometry(0.92, 0.5, 0.22, 3, 0.08),
      shellLightMat
    );
    chestSlab.position.set(0, 0.22, 0.41);
    chestSlab.castShadow = true;
    bodyGroup.add(chestSlab);

    // 3 Emissive gradient LEDs on chest
    [
      [-0.18, ledAmberMat],
      [0, ledCoralMat],
      [0.18, ledPinkMat],
    ].forEach(([xPos, mat]) => {
      const led = new THREE.Mesh(
        new RoundedBoxGeometry(0.1, 0.045, 0.04, 2, 0.015),
        mat as THREE.Material
      );
      led.position.set(xPos as number, 0.32, 0.52);
      bodyGroup.add(led);
    });

    // Two dark vertical recessed Mughal arch slots with dark lips
    [-0.18, 0.18].forEach((sx) => {
      const slot = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.34, 0.05, 2, 0.02), deepDarkMat);
      slot.position.set(sx, -0.2, 0.46);
      bodyGroup.add(slot);

      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16, Math.PI), jointMat);
      lip.position.set(sx, -0.03, 0.47);
      bodyGroup.add(lip);
    });

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.3, 20), jointMat);
    neck.position.set(0, 0.66, 0);
    bodyGroup.add(neck);

    // Arms (left & right articulated ceramic arms)
    const armPivots: { shoulder: THREE.Group; forearm: THREE.Group; side: number }[] = [];
    [-1, 1].forEach((side) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.78, 0.36, 0);
      shoulderPivot.rotation.z = side * 0.16;
      bodyGroup.add(shoulderPivot);

      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), jointMat);
      shoulderPivot.add(shoulderBall);

      const upperArm = new THREE.Mesh(
        new RoundedBoxGeometry(0.26, 0.44, 0.26, 3, 0.08),
        shellMat
      );
      upperArm.position.set(0, -0.26, 0);
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.52, 0);
      elbowPivot.rotation.x = -0.35;
      shoulderPivot.add(elbowPivot);

      const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), jointMat);
      elbowPivot.add(elbowBall);

      const handBlock = new THREE.Mesh(
        new RoundedBoxGeometry(0.24, 0.38, 0.24, 3, 0.08),
        shellLightMat
      );
      handBlock.position.set(0, -0.24, 0);
      handBlock.castShadow = true;
      elbowPivot.add(handBlock);

      const thumb = new THREE.Mesh(
        new RoundedBoxGeometry(0.09, 0.14, 0.09, 2, 0.03),
        shellLightMat
      );
      thumb.position.set(-side * 0.12, -0.32, 0.11);
      elbowPivot.add(thumb);

      armPivots.push({ shoulder: shoulderPivot, forearm: elbowPivot, side });
    });

    // Head Pivot Group at y = 0.78
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.78, 0);
    bodyGroup.add(headPivot);

    const headCenter = new THREE.Group();
    headCenter.position.set(0, 0.78, 0);
    headPivot.add(headCenter);

    // Main Ceramic Skull (clean boxy white-ceramic geometry)
    const skull = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.42, 1.3, 5, 0.22), shellMat);
    skull.castShadow = true;
    skull.receiveShadow = true;
    headCenter.add(skull);

    // Dark Back Block + 26 Instanced Circuit Bars
    const backBlock = new THREE.Mesh(
      new RoundedBoxGeometry(1.28, 1.14, 0.9, 3, 0.12),
      deepDarkMat
    );
    backBlock.position.set(0, 0, -0.26);
    headCenter.add(backBlock);

    const circuitGeo = new THREE.BoxGeometry(0.12, 0.04, 0.04);
    const circuitMesh = new THREE.InstancedMesh(circuitGeo, jointMat, 26);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 26; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      if (i < 20) {
        dummy.position.set(-0.4 + col * 0.2, -0.35 + row * 0.22, -0.71);
        dummy.rotation.set(0, 0, (i % 2) * (Math.PI / 2));
      } else {
        dummy.position.set(-0.4 + (i - 20) * 0.16, 0.58, -0.45);
        dummy.rotation.set(Math.PI / 2, 0, 0);
      }
      dummy.updateMatrix();
      circuitMesh.setMatrixAt(i, dummy.matrix);
    }
    circuitMesh.computeBoundingSphere();
    headCenter.add(circuitMesh);

    // Extruded Gradient Face Ring Frame with Remapped UVs
    const outerShape = makeRoundedRectShape(1.5, 1.44, 0.3);
    outerShape.holes.push(makeRoundedRectPath(1.08, 1.02, 0.2));
    const ringGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 20,
    });
    ringGeo.computeBoundingBox();
    const bb = ringGeo.boundingBox!;
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    const spanX = bb.max.x - bb.min.x || 1;
    const spanY = bb.max.y - bb.min.y || 1;
    for (let i = 0; i < posAttr.count; i++) {
      const u = (posAttr.getX(i) - bb.min.x) / spanX;
      const v = (posAttr.getY(i) - bb.min.y) / spanY;
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;

    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(0, 0, 0.6);
    ringMesh.castShadow = true;
    headCenter.add(ringMesh);

    // Inner Shell-Light Bezel
    const bezelShape = makeRoundedRectShape(1.12, 1.06, 0.22);
    bezelShape.holes.push(makeRoundedRectPath(0.92, 0.86, 0.16));
    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
      curveSegments: 16,
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, shellLightMat);
    bezelMesh.position.set(0, 0, 0.62);
    headCenter.add(bezelMesh);

    // Glossy Face Screen Plate
    const screenShape = makeRoundedRectShape(0.9, 0.84, 0.15);
    const screenGeo = new THREE.ShapeGeometry(screenShape, 16);
    screenGeo.computeBoundingBox();
    const sbb = screenGeo.boundingBox!;
    const sPos = screenGeo.attributes.position;
    const sUv = screenGeo.attributes.uv;
    for (let i = 0; i < sPos.count; i++) {
      sUv.setXY(
        i,
        (sPos.getX(i) - sbb.min.x) / (sbb.max.x - sbb.min.x),
        (sPos.getY(i) - sbb.min.y) / (sbb.max.y - sbb.min.y)
      );
    }
    sUv.needsUpdate = true;
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, 0, 0.67);
    headCenter.add(screenMesh);

    // Ear Cylinders + Right Cable Loop
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24), shellLightMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.78, 0, -0.02);
      ear.castShadow = true;
      headCenter.add(ear);

      const earCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 18), jointMat);
      earCap.rotation.z = Math.PI / 2;
      earCap.position.set(side * 0.79, 0, -0.02);
      headCenter.add(earCap);
    });

    const rightCable = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.032, 10, 24, Math.PI),
      jointMat
    );
    rightCable.rotation.z = Math.PI;
    rightCable.rotation.y = Math.PI / 2;
    rightCable.position.set(0.84, -0.24, -0.02);
    headCenter.add(rightCable);

    // Face Animation & Eye Gaze State
    let quoteMode = false;
    let faceAlpha = 1;
    let nextBlinkAt = 2.8;
    let blinkProgress = -1;
    let lastDrawnEyeX = 999;
    let lastDrawnEyeY = 999;
    let lastDrawnBlink = 1;
    let lastDrawnAlpha = 1;
    let lastDrawnQuote = false;

    function drawFace(
      blinkScaleY: number,
      isQuote: boolean,
      alpha: number,
      gazeX: number,
      gazeY: number
    ) {
      faceCtx.fillStyle = '#050507';
      faceCtx.fillRect(0, 0, 512, 512);

      faceCtx.save();
      faceCtx.globalAlpha = alpha;
      faceCtx.fillStyle = '#ffffff';
      faceCtx.shadowColor = 'rgba(255, 255, 255, 0.92)';
      faceCtx.shadowBlur = 18;

      if (isQuote) {
        faceCtx.font = '900 560px "Arial Black", Impact, sans-serif';
        faceCtx.textAlign = 'center';
        faceCtx.textBaseline = 'middle';
        faceCtx.fillText('\u201C', 256, 400);
      } else {
        // Left & Right Glowing Eyes tracking cursor inside the screen
        const shiftX = gazeX * 52;
        const shiftY = -gazeY * 44;
        [
          [194 + shiftX, 256 + shiftY],
          [318 + shiftX, 256 + shiftY],
        ].forEach(([ex, ey]) => {
          faceCtx.beginPath();
          faceCtx.ellipse(ex, ey, 29, Math.max(3, 39 * blinkScaleY), 0, 0, Math.PI * 2);
          faceCtx.fill();
        });
      }
      faceCtx.restore();
      faceTexture.needsUpdate = true;

      lastDrawnEyeX = gazeX;
      lastDrawnEyeY = gazeY;
      lastDrawnBlink = blinkScaleY;
      lastDrawnAlpha = alpha;
      lastDrawnQuote = isQuote;
    }

    drawFace(1, false, 1, 0, 0);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth Motion & True 3D Cursor Tracking State (NDC: -1..+1, +Y is UP)
    let targetNdcX = 0;
    let targetNdcY = 0;
    let smoothNdcX = 0;
    let smoothNdcY = 0;
    let targetPointerEngaged = 0;
    let smoothPointerEngaged = 0;
    let lastTouchAt = 0;
    let smoothScroll01 = 0;
    let smoothScroll12 = 0;

    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    const mouseWorldTarget = new THREE.Vector3();
    const headWorldPos = new THREE.Vector3();
    const headProjectedNdc = new THREE.Vector3();

    const updatePointerFromClient = (clientX: number, clientY: number, isTouch: boolean) => {
      if (reducedMotion) return;
      targetNdcX = (clientX / window.innerWidth) * 2 - 1;
      targetNdcY = -((clientY / window.innerHeight) * 2 - 1);
      targetPointerEngaged = 1;
      if (isTouch) {
        lastTouchAt = performance.now();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY, e.pointerType !== 'mouse');
    };
    const onPointerDown = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY, e.pointerType !== 'mouse');
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointerFromClient(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointerFromClient(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    };
    const onPointerLeave = () => {
      targetPointerEngaged = 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    let frameId = 0;
    let disposed = false;
    let signaledReady = false;
    const clock = new THREE.Clock();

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

      // Quick, section-aware scroll progress:
      // raw01 reaches 1.0 before the user finishes scrolling into the first Marriage Hall exploration picture
      const venueEl = document.getElementById('venue');
      const venueTriggerDist = venueEl
        ? Math.max(260, venueEl.offsetTop * 0.62)
        : Math.max(260, window.innerHeight * 0.58);
      const raw01 = Math.min(1, Math.max(0, window.scrollY / venueTriggerDist));

      const reviewsEl = document.getElementById('reviews');
      let raw12 = 0;
      if (reviewsEl) {
        const rect = reviewsEl.getBoundingClientRect();
        const enterProgress = (window.innerHeight * 0.78 - rect.top) / (window.innerHeight * 0.42);
        raw12 = Math.min(1, Math.max(0, enterProgress));
      }

      // Hold touch finger look for ~2.2s after finger lifts on mobile, then gently settle back
      if (lastTouchAt > 0 && performance.now() - lastTouchAt > 2200) {
        targetPointerEngaged = 0;
        lastTouchAt = 0;
      }

      const scrollRate = 1 - Math.pow(0.82, delta * 60);
      const pointerRate = 1 - Math.pow(0.88, delta * 60);
      smoothScroll01 += (raw01 - smoothScroll01) * scrollRate;
      smoothScroll12 += (raw12 - smoothScroll12) * scrollRate;
      smoothNdcX += (targetNdcX - smoothNdcX) * pointerRate;
      smoothNdcY += (targetNdcY - smoothNdcY) * pointerRate;
      smoothPointerEngaged +=
        (targetPointerEngaged - smoothPointerEngaged) * (1 - Math.pow(0.93, delta * 60));

      // Blend camera & robot lane:
      // Desktop: Hero (centered) -> Scrolled (left lane -0.60 NDC) -> Reviews (close-up)
      // Mobile: Left lane (-0.67 NDC) in front with photos on the right side (32%..97%) from top to bottom
      const t01 = easeInOutCubic(smoothScroll01);
      const t12 = easeInOutCubic(smoothScroll12);
      const isMobile = window.innerWidth <= 900;

      const mobileCamZ = Math.max(
        13.8,
        2.35 / Math.max(0.38, camera.aspect * Math.tan(THREE.MathUtils.degToRad(15)))
      );
      const camZ = isMobile
        ? THREE.MathUtils.lerp(THREE.MathUtils.lerp(mobileCamZ, mobileCamZ * 0.86, t01), mobileCamZ * 0.74, t12)
        : THREE.MathUtils.lerp(THREE.MathUtils.lerp(11.4, 8.5, t01), 7.1, t12);
      const camY = isMobile
        ? THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.65, 1.08, t01), 1.54, t12)
        : THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.05, 1.32, t01), 1.68, t12);
      const lookY = isMobile
        ? THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.25, 0.85, t01), 1.38, t12)
        : THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.55, 1.05, t01), 1.48, t12);

      camera.position.set(
        smoothNdcX * (isMobile ? 0.09 : 0.18) * smoothPointerEngaged,
        camY + smoothNdcY * (isMobile ? 0.05 : 0.08) * smoothPointerEngaged,
        camZ
      );
      _lookVec.set(0, lookY, 0);
      camera.lookAt(_lookVec);
      camera.updateMatrixWorld();

      // Place robot cleanly in the left lane in front of the right-side pictures on both mobile and desktop
      const halfH = camZ * Math.tan(THREE.MathUtils.degToRad(15));
      const halfW = halfH * camera.aspect;
      const targetLaneNdcX = isMobile ? -0.67 : THREE.MathUtils.lerp(0, -0.6, t01);
      rootGroup.position.x = targetLaneNdcX * halfW;
      rootGroup.scale.setScalar(isMobile ? THREE.MathUtils.lerp(0.54, 0.58, t01) : 1);

      // Always keep the robot solid & crisp in front (zero shading/fading over pictures)
      renderer.domElement.style.opacity = '1';
      renderer.domElement.style.visibility = 'visible';

      // Unproject cursor onto a front virtual plane (z = 3.4) so the robot turns directly toward wherever the mouse points
      rayOrigin.set(smoothNdcX, smoothNdcY, 0.5).unproject(camera);
      rayDir.copy(rayOrigin).sub(camera.position).normalize();
      const targetPlaneZ = 3.4;
      const distToPlane = (targetPlaneZ - camera.position.z) / (rayDir.z || -1);
      mouseWorldTarget.copy(camera.position).addScaledVector(rayDir, Math.max(0.6, distToPlane));

      headWorldPos.set(rootGroup.position.x, 1.56, 0);
      const dx = mouseWorldTarget.x - headWorldPos.x;
      const dy = mouseWorldTarget.y - headWorldPos.y;
      const dz = Math.max(1.2, mouseWorldTarget.z - headWorldPos.z);

      const cursorYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.88, 0.88);
      const cursorPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.46, 0.46);

      // Compute head position in screen NDC so eyes & roll react relative to where the cursor is vs. the robot
      headProjectedNdc.copy(headWorldPos).project(camera);
      const relCursorX = smoothNdcX - headProjectedNdc.x;
      const relCursorY = smoothNdcY - headProjectedNdc.y;
      const cursorRoll = THREE.MathUtils.clamp(-relCursorX * 0.11, -0.15, 0.15);

      // Subtle resting stance leans slightly toward the side photos when mouse isn't moving yet
      const restBodyYaw = THREE.MathUtils.lerp(-0.22, 0.24, t01);
      const restHeadYaw = THREE.MathUtils.lerp(-0.28, 0.18, t01);
      const restHeadPitch = THREE.MathUtils.lerp(0.1, 0.03, t01);
      const restHeadRoll = THREE.MathUtils.lerp(0.16, -0.04, t01);

      const idleBodyBob = reducedMotion ? 0 : Math.sin(elapsed * 1.4) * 0.02;
      const idleHeadPitch = reducedMotion ? 0 : Math.sin(elapsed * 0.9) * 0.018;
      const idleHeadRoll = reducedMotion ? 0 : Math.sin(elapsed * 0.7) * 0.018;

      const bodyFollowYaw = cursorYaw * 0.36;
      const headLocalFollowYaw = cursorYaw - bodyFollowYaw;

      bodyGroup.position.y = idleBodyBob;
      bodyGroup.rotation.y = THREE.MathUtils.lerp(restBodyYaw, bodyFollowYaw, smoothPointerEngaged);

      headPivot.rotation.y = THREE.MathUtils.lerp(
        restHeadYaw,
        headLocalFollowYaw,
        smoothPointerEngaged
      );
      headPivot.rotation.x =
        THREE.MathUtils.lerp(restHeadPitch, cursorPitch, smoothPointerEngaged) + idleHeadPitch;
      headPivot.rotation.z =
        THREE.MathUtils.lerp(restHeadRoll, cursorRoll, smoothPointerEngaged) + idleHeadRoll;

      if (!reducedMotion) {
        armPivots.forEach(({ shoulder, forearm, side }) => {
          const cursorGesture =
            (relCursorY * 0.1 + side * relCursorX * 0.07) * smoothPointerEngaged;
          shoulder.rotation.x = Math.sin(elapsed * 1.4 + side) * 0.045 - cursorGesture;
          forearm.rotation.x = -0.35 + Math.sin(elapsed * 1.4 + side) * 0.055 - cursorGesture * 0.6;
        });
      }

      // Switch face screen to quote mark when entering Reviews
      const wantQuote = smoothScroll12 > 0.45;
      if (wantQuote !== quoteMode) {
        quoteMode = wantQuote;
        faceAlpha = 0;
      }

      let blinkScaleY = 1;
      if (!quoteMode && !reducedMotion) {
        if (blinkProgress < 0 && elapsed >= nextBlinkAt) {
          blinkProgress = 0;
        }
        if (blinkProgress >= 0) {
          blinkProgress += delta / 0.18;
          if (blinkProgress >= 1) {
            blinkProgress = -1;
            nextBlinkAt = elapsed + 2.5 + Math.random() * 3.0;
          } else {
            blinkScaleY = 0.1 + 0.9 * Math.abs(blinkProgress * 2 - 1);
          }
        }
      }

      if (faceAlpha < 1) {
        faceAlpha = Math.min(1, faceAlpha + 0.05);
      }

      // Compute relative eye gaze inside the face screen toward the cursor
      const gazeX = THREE.MathUtils.clamp(relCursorX * 0.95 * smoothPointerEngaged, -1, 1);
      const gazeY = THREE.MathUtils.clamp(relCursorY * 1.1 * smoothPointerEngaged, -1, 1);

      const needRedraw =
        quoteMode !== lastDrawnQuote ||
        Math.abs(faceAlpha - lastDrawnAlpha) > 0.005 ||
        Math.abs(blinkScaleY - lastDrawnBlink) > 0.01 ||
        (!quoteMode &&
          (Math.abs(gazeX - lastDrawnEyeX) > 0.012 || Math.abs(gazeY - lastDrawnEyeY) > 0.012));

      if (needRedraw) {
        drawFace(blinkScaleY, quoteMode, faceAlpha, gazeX, gazeY);
      }

      renderer.render(scene, camera);

      if (!signaledReady) {
        signaledReady = true;
        onReadyRef.current?.();
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      ringTexture.dispose();
      contactShadowTex.dispose();
      faceTexture.dispose();
      envTexture.dispose();
      shellMat.dispose();
      shellLightMat.dispose();
      jointMat.dispose();
      deepDarkMat.dispose();
      pedestalMat.dispose();
      ringMat.dispose();
      screenMat.dispose();
      ledAmberMat.dispose();
      ledCoralMat.dispose();
      ledPinkMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none"
    />
  );
};
