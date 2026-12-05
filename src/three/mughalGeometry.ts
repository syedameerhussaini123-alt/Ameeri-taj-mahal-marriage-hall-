import * as THREE from 'three';
import type { VenueMaterialLibrary } from './webglUtils';

/**
 * Builds a multi-part scalloped Mughal archway spandrel panel using ExtrudeGeometry
 * with bevels, framed by gold trim bands and an upper cornice.
 */
export function createScallopedArchFrame(
  width: number,
  height: number,
  depth: number,
  archWidth: number,
  archHeight: number,
  mats: VenueMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();

  const hw = width / 2;
  const ahw = archWidth / 2;
  const springY = archHeight * 0.56;

  // Outer spandrel rectangle
  const outerShape = new THREE.Shape();
  outerShape.moveTo(-hw, 0);
  outerShape.lineTo(-ahw, 0);
  outerShape.lineTo(-ahw, springY);

  // Cusped multifoil Mughal arch curve from left springer to apex to right springer
  const scallops = 7;
  const archSpan = archWidth;
  const peakY = archHeight;

  for (let i = 0; i < scallops; i++) {
    const t0 = i / scallops;
    const t1 = (i + 1) / scallops;
    const tm = (t0 + t1) / 2;

    const x0 = -ahw + t0 * archSpan;
    const x1 = -ahw + t1 * archSpan;
    const xm = -ahw + tm * archSpan;

    // Pointed ogee envelope
    const env = (t: number) => {
      const dist = Math.abs(t - 0.5) * 2; // 0 at apex, 1 at springer
      return springY + (peakY - springY) * Math.pow(1 - dist * dist, 0.78);
    };

    const y1 = env(t1);
    const ym = env(tm) + 0.22; // outward cusp bulge
    outerShape.quadraticCurveTo(xm, ym, x1, y1);
    if (i === scallops - 1) {
      outerShape.lineTo(ahw, springY);
    }
  }

  outerShape.lineTo(ahw, 0);
  outerShape.lineTo(hw, 0);
  outerShape.lineTo(hw, height);
  outerShape.lineTo(-hw, height);
  outerShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  archGeo.translate(0, 0, -depth / 2);

  const spandrel = new THREE.Mesh(archGeo, mats.marbleIvory);
  spandrel.castShadow = true;
  spandrel.receiveShadow = true;
  group.add(spandrel);

  // Decorative recessed golden framing border above the arch
  const trimThickness = 0.08;
  const trimTop = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, trimThickness, depth + 0.12),
    mats.goldBrushed
  );
  trimTop.position.set(0, height - 0.18, 0);
  group.add(trimTop);

  // Crown parapet cornice
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.34, 0.22, depth + 0.26),
    mats.marbleCream
  );
  cornice.position.set(0, height + 0.11, 0);
  cornice.castShadow = true;
  cornice.receiveShadow = true;
  group.add(cornice);

  // Left and right gold reveal strips framing the inner jambs
  const jambLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, springY, depth + 0.06),
    mats.goldBrushed
  );
  jambLeft.position.set(-ahw - 0.04, springY / 2, 0);
  group.add(jambLeft);

  const jambRight = jambLeft.clone();
  jambRight.position.x = ahw + 0.04;
  group.add(jambRight);

  return group;
}

/**
 * Composite fluted marble column using LatheGeometry + octagonal plinth + gold rings + lotus capital.
 * Grounded at Y = 0.
 */
export function createFlutedMarbleColumn(
  height: number,
  radius: number,
  mats: VenueMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();

  // 1. Stepped octagonal plinth base
  const plinthH = Math.min(0.42, height * 0.1);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.45, radius * 1.62, plinthH, 8),
    mats.marbleCream
  );
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Lathe shaft with gentle Mughal entasis & lotus capital
  const shaftH = height - plinthH;
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(radius * 1.25, 0),
    new THREE.Vector2(radius * 1.05, shaftH * 0.06),
    new THREE.Vector2(radius * 0.96, shaftH * 0.12),
    new THREE.Vector2(radius * 0.9, shaftH * 0.55),
    new THREE.Vector2(radius * 0.85, shaftH * 0.82),
    new THREE.Vector2(radius * 1.18, shaftH * 0.91),
    new THREE.Vector2(radius * 1.38, shaftH * 0.97),
    new THREE.Vector2(radius * 1.42, shaftH),
  ];
  const shaftGeo = new THREE.LatheGeometry(profile, 20);
  const shaft = new THREE.Mesh(shaftGeo, mats.marbleIvory);
  shaft.position.y = plinthH;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // 3. Brushed gold collar bands
  const ringLower = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.04, radius * 0.09, 8, 24),
    mats.goldBrushed
  );
  ringLower.rotation.x = Math.PI / 2;
  ringLower.position.y = plinthH + shaftH * 0.08;
  group.add(ringLower);

  const ringUpper = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.92, radius * 0.085, 8, 24),
    mats.goldBrushed
  );
  ringUpper.rotation.x = Math.PI / 2;
  ringUpper.position.y = plinthH + shaftH * 0.84;
  group.add(ringUpper);

  // 4. Square abacus cap
  const capH = 0.16;
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 3.1, capH, radius * 3.1),
    mats.marbleCream
  );
  cap.position.y = height + capH / 2;
  cap.castShadow = true;
  group.add(cap);

  return group;
}

/**
 * Traditional bulbous Mughal onion dome with lotus drum & golden kalash finial.
 */
export function createOnionDomeWithFinial(
  radius: number,
  mats: VenueMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();

  // Drum base
  const drumH = radius * 0.45;
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.96, drumH, 28),
    mats.marbleCream
  );
  drum.position.y = drumH / 2;
  drum.castShadow = true;
  group.add(drum);

  // Golden waist molding
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.94, radius * 0.045, 8, 32),
    mats.goldBrushed
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = drumH;
  group.add(band);

  // Onion dome curve via LatheGeometry
  const domePts: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * radius * 1.48;
    // Slight inward pinch at bottom, swell to 1.04*radius, taper to ogee tip
    const r =
      radius *
      (0.88 * Math.sin(t * Math.PI * 0.82 + 0.25) + 0.16 * Math.sin(t * Math.PI)) *
      (1 - Math.pow(t, 4.2));
    domePts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  domePts.push(new THREE.Vector2(0, radius * 1.52));

  const domeMesh = new THREE.Mesh(new THREE.LatheGeometry(domePts, 32), mats.marbleIvory);
  domeMesh.position.y = drumH;
  domeMesh.castShadow = true;
  group.add(domeMesh);

  // Golden Kalash spire finial
  const finialPts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.14, 0),
    new THREE.Vector2(radius * 0.08, radius * 0.12),
    new THREE.Vector2(radius * 0.11, radius * 0.24),
    new THREE.Vector2(radius * 0.04, radius * 0.36),
    new THREE.Vector2(radius * 0.015, radius * 0.62),
    new THREE.Vector2(0, radius * 0.66),
  ];
  const finial = new THREE.Mesh(new THREE.LatheGeometry(finialPts, 16), mats.goldBrushed);
  finial.position.y = drumH + radius * 1.46;
  group.add(finial);

  return group;
}

/**
 * 4-column Mughal chhatri rooftop pavilion.
 */
export function createChhatriPavilion(
  scale: number,
  mats: VenueMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.2 * scale, 0.22 * scale, 2.2 * scale),
    mats.marbleCream
  );
  base.position.y = 0.11 * scale;
  group.add(base);

  const offsets = [
    [-0.78 * scale, -0.78 * scale],
    [0.78 * scale, -0.78 * scale],
    [-0.78 * scale, 0.78 * scale],
    [0.78 * scale, 0.78 * scale],
  ];
  offsets.forEach(([x, z]) => {
    const col = createFlutedMarbleColumn(1.7 * scale, 0.11 * scale, mats);
    col.position.set(x, 0.22 * scale, z);
    group.add(col);
  });

  const eave = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45 * scale, 1.72 * scale, 0.2 * scale, 4),
    mats.marbleCream
  );
  eave.rotation.y = Math.PI / 4;
  eave.position.y = 2.08 * scale;
  group.add(eave);

  const dome = createOnionDomeWithFinial(0.88 * scale, mats);
  dome.position.y = 2.16 * scale;
  group.add(dome);

  return group;
}

/**
 * Multi-tiered crystal chandelier with brushed gold frame, crystal prisms, and warm candle lights.
 */
export function createCrystalChandelier(
  scale: number,
  mats: VenueMaterialLibrary,
  withPointLight = true
): THREE.Group {
  const group = new THREE.Group();

  // Suspension rod
  const rodH = 1.6 * scale;
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035 * scale, 0.035 * scale, rodH, 8),
    mats.goldBrushed
  );
  rod.position.y = -rodH / 2;
  group.add(rod);

  // Ceiling rose
  const rose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.18 * scale, 0.14 * scale, 16),
    mats.goldBrushed
  );
  rose.position.y = -0.07 * scale;
  group.add(rose);

  // Three concentric brass rings descending with crystal drops
  const tiers = [
    { y: -rodH - 0.15 * scale, r: 1.05 * scale, count: 14 },
    { y: -rodH - 0.65 * scale, r: 0.72 * scale, count: 10 },
    { y: -rodH - 1.12 * scale, r: 0.38 * scale, count: 6 },
  ];

  const dropGeo = new THREE.OctahedronGeometry(0.08 * scale, 0);
  const candleGeo = new THREE.CylinderGeometry(0.03 * scale, 0.035 * scale, 0.18 * scale, 8);

  tiers.forEach((tier, tIdx) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(tier.r, 0.038 * scale, 8, 28),
      mats.goldBrushed
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = tier.y;
    group.add(ring);

    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2;
      const px = Math.cos(a) * tier.r;
      const pz = Math.sin(a) * tier.r;

      const crystal = new THREE.Mesh(dropGeo, mats.crystalGlass);
      crystal.scale.set(0.85, 1.9, 0.85);
      crystal.position.set(px, tier.y - 0.2 * scale, pz);
      group.add(crystal);

      if (tIdx < 2 && i % 2 === 0) {
        const bulb = new THREE.Mesh(candleGeo, mats.candleEmissive);
        bulb.position.set(px * 0.94, tier.y + 0.12 * scale, pz * 0.94);
        group.add(bulb);
      }
    }
  });

  // Final central crystal finial at bottom
  const finialDrop = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18 * scale, 0),
    mats.crystalGlass
  );
  finialDrop.scale.set(1, 2.2, 1);
  finialDrop.position.y = -rodH - 1.5 * scale;
  group.add(finialDrop);

  if (withPointLight) {
    const light = new THREE.PointLight('#FFCF86', 4.5 * scale, 18 * scale, 1.5);
    light.position.set(0, -rodH - 0.6 * scale, 0);
    group.add(light);
  }

  return group;
}

/**
 * Tiered octagonal marble courtyard fountain.
 */
export function createMarbleFountain(mats: VenueMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  const basinOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.2, 0.32, 8),
    mats.marbleIvory
  );
  basinOuter.position.y = 0.16;
  basinOuter.castShadow = true;
  basinOuter.receiveShadow = true;
  group.add(basinOuter);

  const rimGold = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.035, 8, 8),
    mats.goldBrushed
  );
  rimGold.rotation.x = Math.PI / 2;
  rimGold.rotation.z = Math.PI / 8;
  rimGold.position.y = 0.32;
  group.add(rimGold);

  const pedestalPts: THREE.Vector2[] = [
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.18, 0.25),
    new THREE.Vector2(0.14, 0.55),
    new THREE.Vector2(0.55, 0.68),
    new THREE.Vector2(0.58, 0.78),
    new THREE.Vector2(0.12, 0.8),
    new THREE.Vector2(0.08, 1.15),
    new THREE.Vector2(0.0, 1.24),
  ];
  const spire = new THREE.Mesh(new THREE.LatheGeometry(pedestalPts, 16), mats.marbleCream);
  spire.position.y = 0.2;
  spire.castShadow = true;
  group.add(spire);

  return group;
}

/**
 * Decorative marble & brass floral urn. Grounded at Y = 0.
 */
export function createFloralUrn(mats: VenueMaterialLibrary, scale = 1): THREE.Group {
  const group = new THREE.Group();

  const urnPts: THREE.Vector2[] = [
    new THREE.Vector2(0.32 * scale, 0),
    new THREE.Vector2(0.32 * scale, 0.12 * scale),
    new THREE.Vector2(0.16 * scale, 0.24 * scale),
    new THREE.Vector2(0.38 * scale, 0.58 * scale),
    new THREE.Vector2(0.42 * scale, 0.78 * scale),
    new THREE.Vector2(0.3 * scale, 0.92 * scale),
    new THREE.Vector2(0.36 * scale, 1.0 * scale),
  ];
  const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 16), mats.goldBrushed);
  urn.castShadow = true;
  group.add(urn);

  // Cluster of sculpted white blossoms + emerald leaves
  const blossomGeo = new THREE.IcosahedronGeometry(0.16 * scale, 1);
  const offsets: [number, number, number][] = [
    [0, 1.14, 0],
    [0.18, 1.04, 0.12],
    [-0.18, 1.04, 0.12],
    [0.15, 1.05, -0.15],
    [-0.15, 1.05, -0.15],
    [0, 1.02, 0.22],
    [0, 1.02, -0.22],
  ];
  offsets.forEach(([x, y, z], idx) => {
    const petal = new THREE.Mesh(blossomGeo, idx % 3 === 0 ? mats.champagneFabric : mats.floralWhite);
    petal.position.set(x * scale, y * scale, z * scale);
    group.add(petal);
  });

  const foliage = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28 * scale, 0),
    mats.cypressFoliage
  );
  foliage.scale.set(1.25, 0.55, 1.25);
  foliage.position.y = 0.98 * scale;
  group.add(foliage);

  return group;
}

/**
 * Grounded Mughal courtyard cypress tree inside a carved marble planter.
 */
export function createCypressTree(height: number, mats: VenueMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  const planter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.36, 0.45, 8),
    mats.marbleCream
  );
  planter.position.y = 0.225;
  planter.castShadow = true;
  group.add(planter);

  // Stacked tapered foliage tiers for organic silhouette
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const tierH = (height - 0.45) * 0.45;
    const r = 0.42 * (1 - t * 0.55);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, tierH, 10),
      mats.cypressFoliage
    );
    cone.position.y = 0.45 + t * (height - 0.9) + tierH / 2;
    cone.rotation.y = i * 0.4;
    cone.castShadow = true;
    group.add(cone);
  }

  return group;
}

/**
 * Draped luxury banquet table with brass floral centerpiece & 6 cushioned chairs.
 * Grounded at Y = 0.
 */
export function createBanquetTableSet(mats: VenueMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Tablecloth draped LatheGeometry
  const clothPts: THREE.Vector2[] = [
    new THREE.Vector2(0.95, 0),
    new THREE.Vector2(0.98, 0.28),
    new THREE.Vector2(0.96, 0.72),
    new THREE.Vector2(0.95, 0.76),
    new THREE.Vector2(0, 0.76),
  ];
  const table = new THREE.Mesh(new THREE.LatheGeometry(clothPts, 24), mats.champagneFabric);
  table.castShadow = true;
  table.receiveShadow = true;
  group.add(table);

  // Golden centerpiece vessel + floral crown
  const centerpiece = createFloralUrn(mats, 0.36);
  centerpiece.position.y = 0.76;
  group.add(centerpiece);

  // 6 surrounding banquet chairs
  const chairCount = 6;
  for (let i = 0; i < chairCount; i++) {
    const a = (i / chairCount) * Math.PI * 2;
    const dist = 1.28;
    const chair = new THREE.Group();

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), mats.champagneFabric);
    seat.position.y = 0.46;
    chair.add(seat);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.04), mats.goldBrushed);
    frame.position.set(0, 0.68, 0.19);
    chair.add(frame);

    const backPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16),
      mats.marbleIvory
    );
    backPad.rotation.x = Math.PI / 2;
    backPad.position.set(0, 0.78, 0.18);
    chair.add(backPad);

    const legGeo = new THREE.CylinderGeometry(0.02, 0.016, 0.44, 6);
    [
      [-0.17, 0.22, -0.17],
      [0.17, 0.22, -0.17],
      [-0.17, 0.22, 0.17],
      [0.17, 0.22, 0.17],
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.goldBrushed);
      leg.position.set(lx, ly, lz);
      chair.add(leg);
    });

    chair.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    chair.lookAt(0, 0, 0);
    chair.rotation.y += Math.PI;
    group.add(chair);
  }

  return group;
}
