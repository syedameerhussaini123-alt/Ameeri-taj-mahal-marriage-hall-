import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface WebGLProbeResult {
  supported: boolean;
  isSoftwareGl: boolean;
}

export function detectWebGLCapabilities(): WebGLProbeResult {
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true };
  }
  const canvas = document.createElement('canvas');
  const gl =
    (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
    (canvas.getContext('webgl') as WebGLRenderingContext | null);

  if (!gl) {
    return { supported: false, isSoftwareGl: true };
  }

  let isSoftwareGl = false;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    isSoftwareGl = false;
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { supported: true, isSoftwareGl };
}

export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  pmremGenerator.dispose();
  return envTex;
}

export function createVeinedMarbleTexture(
  renderer: THREE.WebGLRenderer,
  baseHex = '#F5EFE4',
  veinHex = '#D2C2A8',
  repeat = 4
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft warm mineral clouds
  for (let i = 0; i < 24; i++) {
    const x = (Math.sin(i * 19.3) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 11.7) * 0.5 + 0.5) * size;
    const r = 80 + (i % 5) * 35;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, 'rgba(216, 201, 179, 0.14)');
    grad.addColorStop(1, 'rgba(248, 245, 239, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Delicate organic marble veins
  ctx.strokeStyle = veinHex;
  ctx.lineCap = 'round';
  for (let v = 0; v < 14; v++) {
    ctx.beginPath();
    ctx.globalAlpha = 0.18 + (v % 4) * 0.06;
    ctx.lineWidth = 0.8 + (v % 3) * 0.9;
    let cx = (v * 73) % size;
    let cy = 0;
    ctx.moveTo(cx, cy);
    for (let step = 1; step <= 16; step++) {
      cy = (step / 16) * size;
      cx += Math.sin(step * 0.9 + v * 2.1) * 18 + Math.cos(step * 0.4 + v) * 8;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

export function createFloorInlayTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F2EAE0';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile joints & royal gold geometric border inlay
  ctx.strokeStyle = 'rgba(197, 161, 90, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  ctx.strokeStyle = 'rgba(166, 134, 74, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, size - 56, size - 56);

  // Corner diamond medallions
  const corners = [
    [14, 14],
    [size - 14, 14],
    [14, size - 14],
    [size - 14, size - 14],
  ];
  ctx.fillStyle = 'rgba(197, 161, 90, 0.35)';
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx + 10, cy);
    ctx.lineTo(cx, cy + 10);
    ctx.lineTo(cx - 10, cy);
    ctx.closePath();
    ctx.fill();
  });

  // Subtle stone veins
  ctx.strokeStyle = 'rgba(198, 182, 158, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 64 + 20);
    ctx.bezierCurveTo(170, i * 64 - 10, 340, i * 64 + 45, size, i * 64 + 12);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 12);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

export function createJaaliLatticeTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E8D9C1';
  ctx.fillRect(0, 0, size, size);

  // Draw glowing recessed Mughal 8-point star geometric cells
  const cells = 4;
  const step = size / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const cx = (gx + 0.5) * step;
      const cy = (gy + 0.5) * step;
      const rOuter = step * 0.36;
      const rInner = step * 0.17;

      ctx.fillStyle = '#F7C97E';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8;
        const r = i % 2 === 0 ? rOuter : rInner;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#C5A15A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

export interface VenueMaterialLibrary {
  marbleIvory: THREE.MeshPhysicalMaterial;
  marbleCream: THREE.MeshStandardMaterial;
  marbleFloor: THREE.MeshPhysicalMaterial;
  goldBrushed: THREE.MeshPhysicalMaterial;
  emeraldVelvet: THREE.MeshPhysicalMaterial;
  champagneFabric: THREE.MeshStandardMaterial;
  crystalGlass: THREE.MeshPhysicalMaterial;
  candleEmissive: THREE.MeshStandardMaterial;
  jaaliBacklit: THREE.MeshStandardMaterial;
  waterReflective: THREE.MeshPhysicalMaterial;
  cypressFoliage: THREE.MeshStandardMaterial;
  floralWhite: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): VenueMaterialLibrary {
  const ivoryTex = createVeinedMarbleTexture(renderer, '#F8F4EC', '#D6C7B0', 3);
  const creamTex = createVeinedMarbleTexture(renderer, '#EDE4D5', '#C7B497', 4);
  const floorTex = createFloorInlayTexture(renderer);
  const jaaliTex = createJaaliLatticeTexture(renderer);

  const marbleIvory = new THREE.MeshPhysicalMaterial({
    map: ivoryTex,
    color: new THREE.Color('#FAF7F0'),
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });

  const marbleCream = new THREE.MeshStandardMaterial({
    map: creamTex,
    color: new THREE.Color('#EFE6D8'),
    roughness: 0.45,
    metalness: 0.03,
  });

  const marbleFloor = new THREE.MeshPhysicalMaterial({
    map: floorTex,
    color: new THREE.Color('#F5EFE6'),
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.15,
  });

  const goldBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C5A15A'),
    roughness: 0.22,
    metalness: 0.92,
    anisotropy: 0.8,
    clearcoat: 0.25,
    envMapIntensity: 1.35,
  });

  const emeraldVelvet = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#173C32'),
    roughness: 0.85,
    metalness: 0.02,
    sheen: 0.8,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#2E6A58'),
  });

  const champagneFabric = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E8D7B5'),
    roughness: 0.78,
    metalness: 0.02,
  });

  const crystalGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFF7E8'),
    roughness: 0.06,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.96,
    ior: 1.65,
    thickness: 0.8,
    clearcoat: 1.0,
    emissive: new THREE.Color('#FFE0A6'),
    emissiveIntensity: 0.35,
  });

  const candleEmissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFF6DF'),
    emissive: new THREE.Color('#FFD27D'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.0,
  });

  const jaaliBacklit = new THREE.MeshStandardMaterial({
    map: jaaliTex,
    emissiveMap: jaaliTex,
    emissive: new THREE.Color('#F0BC68'),
    emissiveIntensity: 0.75,
    roughness: 0.42,
    metalness: 0.1,
  });

  const waterReflective = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#183634'),
    roughness: 0.05,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });

  const cypressFoliage = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1A4336'),
    roughness: 0.88,
    metalness: 0.0,
  });

  const floralWhite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FAF5EC'),
    roughness: 0.72,
    metalness: 0.0,
  });

  return {
    marbleIvory,
    marbleCream,
    marbleFloor,
    goldBrushed,
    emeraldVelvet,
    champagneFabric,
    crystalGlass,
    candleEmissive,
    jaaliBacklit,
    waterReflective,
    cypressFoliage,
    floralWhite,
    dispose: () => {
      ivoryTex.dispose();
      creamTex.dispose();
      floorTex.dispose();
      jaaliTex.dispose();
      marbleIvory.dispose();
      marbleCream.dispose();
      marbleFloor.dispose();
      goldBrushed.dispose();
      emeraldVelvet.dispose();
      champagneFabric.dispose();
      crystalGlass.dispose();
      candleEmissive.dispose();
      jaaliBacklit.dispose();
      waterReflective.dispose();
      cypressFoliage.dispose();
      floralWhite.dispose();
    },
  };
}
