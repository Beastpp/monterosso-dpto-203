// ============================================================================
// AR FURNITURE PRO + PROCEDURAL PBR TEXTURES — DECAL PROYECTO MIAMI
// Geometría orgánica confortable y texturas fotorrealistas compatibles con
// optimizeARModel (batching por material, < 85 draw calls en móvil).
// ============================================================================

let _sharedTex = null;

function makeSeededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) / 4294967296);
  };
}

function getSharedPBRTextures(THREE) {
  if (_sharedTex) return _sharedTex;
  if (typeof document === 'undefined') return null;

  const mkTex = (size, repeatX, repeatY, srgb, drawFn) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  // 1) Tejido Bouclé / Lino Fotorrealista (Color neutro multiplicativo + Bump)
  const fabricMap = mkTex(256, 3, 3, true, (ctx, N) => {
    const rand = makeSeededRand(1041);
    ctx.fillStyle = '#f2efe9';
    ctx.fillRect(0, 0, N, N);
    // Trama horizontal y vertical entrelazada
    for (let y = 0; y < N; y += 3) {
      const a = 0.04 + rand() * 0.06;
      ctx.fillStyle = `rgba(120,108,94,${a.toFixed(3)})`;
      ctx.fillRect(0, y, N, 1);
      ctx.fillStyle = `rgba(255,255,255,${(a * 0.9).toFixed(3)})`;
      ctx.fillRect(0, y + 1, N, 1);
    }
    for (let x = 0; x < N; x += 3) {
      const a = 0.04 + rand() * 0.06;
      ctx.fillStyle = `rgba(115,103,90,${a.toFixed(3)})`;
      ctx.fillRect(x, 0, 1, N);
    }
    // Micro-fibras naturales
    for (let i = 0; i < 1600; i++) {
      const x = rand() * N;
      const y = rand() * N;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(90,80,70,0.09)';
      ctx.fillRect(x, y, 2, 1.5);
    }
  });

  const fabricBump = mkTex(256, 4, 4, false, (ctx, N) => {
    const rand = makeSeededRand(2042);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y += 4) {
      for (let x = 0; x < N; x += 4) {
        const checker = ((x + y) / 4) % 2 === 0;
        const v = checker ? Math.floor(148 + rand() * 48) : Math.floor(72 + rand() * 44);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 3, 3);
      }
    }
  });

  // 2) Veta de Madera Natural Nogal/Roble (Color neutro multiplicativo + Bump)
  const woodMap = mkTex(256, 2, 2, true, (ctx, N) => {
    const rand = makeSeededRand(3073);
    ctx.fillStyle = '#ebe4da';
    ctx.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y++) {
      const wave = Math.sin(y * 0.14) * 8 + Math.sin(y * 0.43) * 3;
      const shade = 224 + Math.sin((y + wave) * 0.35) * 18 + (rand() - 0.5) * 10;
      const r = Math.min(255, Math.max(150, shade));
      const g = Math.min(250, Math.max(140, shade - 7));
      const b = Math.min(242, Math.max(128, shade - 16));
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(0, y, N, 1);
    }
    // Poros sutiles de madera
    for (let i = 0; i < 420; i++) {
      const x = rand() * N;
      const y = rand() * N;
      const w = 10 + rand() * 34;
      ctx.fillStyle = 'rgba(70,48,30,0.11)';
      ctx.fillRect(x, y, w, 1);
    }
  });

  const woodBump = mkTex(256, 2, 2, false, (ctx, N) => {
    const rand = makeSeededRand(4084);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y += 2) {
      const v = 128 + Math.sin(y * 0.55) * 24 + (rand() - 0.5) * 16;
      const c = Math.max(50, Math.min(210, v | 0));
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(0, y, N, 2);
    }
  });

  // 3) Estuco / Pintura Arquitectónica Mate (solo bump fino)
  const plasterBump = mkTex(256, 6, 6, false, (ctx, N) => {
    const rand = makeSeededRand(5095);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, N, N);
    for (let i = 0; i < 4200; i++) {
      const x = rand() * N;
      const y = rand() * N;
      const v = (110 + rand() * 36) | 0;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  });

  _sharedTex = { fabricMap, fabricBump, woodMap, woodBump, plasterBump };
  return _sharedTex;
}

/**
 * Mejora materiales compartidos existentes con micro-texturas PBR y rugosidad
 * realista sin alterar tintes ni romper materiales que ya tienen textura CAD.
 */
export function enhanceProMaterials(THREE, mats) {
  if (!mats || mats.__proEnhanced) return;
  mats.__proEnhanced = true;
  const tex = getSharedPBRTextures(THREE);
  if (!tex) return;

  const fabricKeys = [
    'fabricLight', 'fabricCream', 'fabricWarm', 'fabricCharcoal',
    'bedSheet', 'duvetGrey',
  ];
  for (const k of fabricKeys) {
    const m = mats[k];
    if (!m) continue;
    if (!m.map) m.map = tex.fabricMap;
    if (!m.bumpMap) { m.bumpMap = tex.fabricBump; m.bumpScale = 0.009; }
    m.roughness = Math.max(0.84, m.roughness ?? 0.90);
    m.metalness = 0.0;
    m.needsUpdate = true;
  }

  for (const k of ['walnutWood', 'oakWood', 'darkWood']) {
    const m = mats[k];
    if (!m) continue;
    if (!m.map) m.map = tex.woodMap;
    if (!m.bumpMap) { m.bumpMap = tex.woodBump; m.bumpScale = 0.007; }
    m.roughness = Math.min(0.56, Math.max(0.40, m.roughness ?? 0.48));
    m.metalness = 0.04;
    m.needsUpdate = true;
  }

  if (mats.rug && !mats.rug.bumpMap) {
    mats.rug.bumpMap = tex.fabricBump;
    mats.rug.bumpScale = 0.014;
    mats.rug.roughness = 0.96;
    mats.rug.needsUpdate = true;
  }

  if (mats.wallBody && !mats.wallBody.bumpMap) {
    mats.wallBody.bumpMap = tex.plasterBump;
    mats.wallBody.bumpScale = 0.0028;
    mats.wallBody.roughness = 0.92;
    mats.wallBody.needsUpdate = true;
  }

  if (mats.porcelain) {
    mats.porcelain.roughness = 0.14;
    mats.porcelain.metalness = 0.04;
    mats.porcelain.needsUpdate = true;
  }
  if (mats.quartz) {
    mats.quartz.roughness = 0.22;
    mats.quartz.metalness = 0.02;
    mats.quartz.needsUpdate = true;
  }
}

/**
 * Crea un bloque suave redondeado extruido centrado en (0, 0, 0).
 */
function makeRoundedBoxGeo(THREE, w, h, d, radius = 0.04, bevel = 0.015, curveSegs = 6) {
  const r = Math.min(radius, w * 0.42, d * 0.42);
  const hw = w * 0.5 - bevel;
  const hd = d * 0.5 - bevel;
  const rr = Math.max(0.004, r - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rr, -hd);
  shape.lineTo(hw - rr, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + rr);
  shape.lineTo(hw, hd - rr);
  shape.quadraticCurveTo(hw, hd, hw - rr, hd);
  shape.lineTo(-hw + rr, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - rr);
  shape.lineTo(-hw, -hd + rr);
  shape.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);

  const depth = Math.max(0.01, h - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: curveSegs,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Cojín / almohada orgánica suavemente abombada sin esquinas rígidas.
 */
function makeSoftCushionGeo(THREE, w, h, d, radius = 0.055) {
  const geo = makeRoundedBoxGeo(THREE, w, h, d, Math.min(radius, w * 0.35, d * 0.35), Math.min(0.022, h * 0.32), 6);
  const pos = geo.attributes && geo.attributes.position;
  if (pos && typeof pos.getX === 'function') {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const nx = x / (w * 0.5 || 1);
      const nz = z / (d * 0.5 || 1);
      const dome = Math.max(0, 1 - (nx * nx * 0.65 + nz * nz * 0.65));
      if (y > 0) {
        pos.setY(i, y + dome * h * 0.16);
      }
    }
    if (typeof geo.computeVertexNormals === 'function') geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Perfil extruido frontal con parte superior redondeada (cabecera vertical, respaldo curvo).
 */
function makeArchPanelGeo(THREE, w, h, depth, topRadius = 0.08, bevel = 0.018) {
  const r = Math.min(topRadius, w * 0.45, h * 0.45);
  const hw = w * 0.5 - bevel;
  const hh = h * 0.5 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return geo;
}

export function createProFurniture(THREE, mats, px, pz) {
  enhanceProMaterials(THREE, mats);

  const placeGroup = (parent, cx, yBase, cz, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(px(cx), yBase, pz(cz));
    g.rotation.y = rotY;
    parent.add(g);
    return g;
  };

  const addPart = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  };

  const matLampShade = mats.bedSheet || mats.fabricCream || mats.closetWhite;
  const matTerracotta = mats.terracotta || mats.ceramic || mats.oakWood;
  const matAccentDark = mats.darkWood || mats.walnutWood || mats.darkFrame;
  const matWarmMetal = mats.steel || mats.chrome || mats.darkFrame;

  // =========================================================================
  // 1. SOFÁ CONFORTABLE DE LÍNEAS SUAVES (Brazos curvados, asientos acolchados,
  //    respaldo mullido ligeramente reclinado, cojines inclinados y patas cónicas)
  //    Orientación local: mira hacia -Z (respaldo en +Z)
  // =========================================================================
  function addDetailedSofa(parent, cx, cz, width, depth, rotY, seatMat = mats.fabricLight, accentMat = mats.fabricWarm) {
    const g = placeGroup(parent, cx, 0.024, cz, rotY);
    const isWoodFrame = (seatMat === mats.oakWood || seatMat === mats.walnutWood);
    const bodyFabMat = isWoodFrame ? (mats.fabricCream || mats.fabricLight) : seatMat;
    const frameMat = isWoodFrame ? seatMat : matAccentDark;

    const legH = 0.12;
    const armW = Math.min(0.15, width * 0.10);
    const innerW = Math.max(0.45, width - armW * 2);

    // 4 patas cónicas de madera torneada + patas centrales si es ancho
    const legGeo = new THREE.CylinderGeometry(0.021, 0.013, legH, 10);
    const xs = width > 1.7 ? [-width * 0.45, 0, width * 0.45] : [-width * 0.43, width * 0.43];
    for (const lx of xs) {
      for (const lz of [-depth * 0.38, depth * 0.38]) {
        const lean = lx === 0 ? 0 : Math.sign(lx) * 0.08;
        addPart(g, legGeo, frameMat, lx, legH * 0.5, lz, Math.sign(lz) * 0.06, 0, -lean);
      }
    }

    // Zócalo inferior en madera visto + plataforma tapizada redondeada
    addPart(g, makeRoundedBoxGeo(THREE, width - 0.03, 0.045, depth - 0.03, 0.04, 0.008), frameMat, 0, legH + 0.022, 0);
    addPart(g, makeRoundedBoxGeo(THREE, width, 0.11, depth, 0.055, 0.015), bodyFabMat, 0, legH + 0.095, 0);

    // Brazos laterales redondeados suaves (perfil curvo hacia arriba y atrás)
    const armGeo = makeArchPanelGeo(THREE, armW, 0.42, depth - 0.02, armW * 0.48, 0.025);
    for (const side of [-1, 1]) {
      const ax = side * (width * 0.5 - armW * 0.5);
      addPart(g, armGeo, bodyFabMat, ax, legH + 0.30, 0);
    }

    // Respaldo estructural redondeado
    addPart(
      g,
      makeArchPanelGeo(THREE, innerW + armW * 0.6, 0.52, 0.15, 0.07, 0.022),
      bodyFabMat,
      0,
      legH + 0.39,
      depth * 0.5 - 0.085
    );

    // Cojines de asiento (2 o 3 módulos ergonómicos) + cojines de respaldo reclinados
    const nSeats = width >= 1.95 ? 3 : (width >= 1.35 ? 2 : 1);
    const sw = (innerW - 0.02) / nSeats;
    const seatDepth = depth - 0.18;
    const seatGeo = makeSoftCushionGeo(THREE, sw - 0.015, 0.15, seatDepth, 0.055);
    const backCushGeo = makeSoftCushionGeo(THREE, sw - 0.03, 0.38, 0.16, 0.065);

    for (let i = 0; i < nSeats; i++) {
      const sx = -innerW * 0.5 + (innerW / nSeats) * (i + 0.5);
      addPart(g, seatGeo, mats.fabricCream || bodyFabMat, sx, legH + 0.21, -0.055);
      addPart(g, backCushGeo, bodyFabMat, sx, legH + 0.45, depth * 0.5 - 0.22, -0.17, 0, 0);
    }

    // Cojines decorativos orgánicos apoyados en los brazos
    if (width >= 1.40) {
      const throwGeo = makeSoftCushionGeo(THREE, 0.34, 0.32, 0.12, 0.07);
      addPart(g, throwGeo, accentMat, -innerW * 0.38, legH + 0.41, depth * 0.5 - 0.33, -0.22, 0.42, 0.10);
      addPart(g, throwGeo, accentMat,  innerW * 0.38, legH + 0.41, depth * 0.5 - 0.33, -0.22, -0.42, -0.10);
    }
    return g;
  }

  // =========================================================================
  // 2. POLTRONA CURVA LOUNGE (Envolvente ergonómica + base giratoria/madera)
  // =========================================================================
  function addDetailedArmchair(parent, cx, cz, rotY, fabricMat = mats.fabricCream) {
    const g = placeGroup(parent, cx, 0.024, cz, rotY);
    // Base madera torneada tipo pedestal o 4 patas elegantes
    addPart(g, new THREE.CylinderGeometry(0.24, 0.27, 0.035, 20), matAccentDark, 0, 0.018, 0);
    addPart(g, new THREE.CylinderGeometry(0.045, 0.06, 0.15, 14), matAccentDark, 0, 0.10, 0);

    // Casco envolvente redondeado (asiento + brazos curvados + respaldo curvo)
    const seatBase = makeSoftCushionGeo(THREE, 0.66, 0.15, 0.62, 0.14);
    addPart(g, seatBase, fabricMat, 0, 0.22, -0.01);

    const cushionTop = makeSoftCushionGeo(THREE, 0.54, 0.11, 0.52, 0.12);
    addPart(g, cushionTop, mats.fabricLight || fabricMat, 0, 0.31, -0.03);

    // Respaldo curvo en herradura (Lathe parcial o arco suave)
    const backArc = new THREE.CylinderGeometry(0.32, 0.30, 0.36, 18, 1, false, -Math.PI * 0.58, Math.PI * 1.16);
    addPart(g, backArc, fabricMat, 0, 0.46, 0.02);
    const backPillow = makeSoftCushionGeo(THREE, 0.44, 0.28, 0.12, 0.07);
    addPart(g, backPillow, mats.fabricWarm || fabricMat, 0, 0.48, 0.18, -0.20, 0, 0);
    return g;
  }

  // =========================================================================
  // 3. SILLA DE COMEDOR ERGONÓMICA (Asiento redondeado + respaldo curvo envolvente)
  // =========================================================================
  function addDetailedDiningChair(parent, cx, cz, rotY) {
    const g = placeGroup(parent, cx, 0.015, cz, rotY);
    const wood = mats.oakWood || mats.walnutWood;
    const legGeo = new THREE.CylinderGeometry(0.017, 0.011, 0.44, 10);
    addPart(g, legGeo, wood, -0.17, 0.22, -0.16,  0.08, 0,  0.07);
    addPart(g, legGeo, wood,  0.17, 0.22, -0.16,  0.08, 0, -0.07);
    addPart(g, legGeo, wood, -0.17, 0.22,  0.16, -0.08, 0,  0.07);
    addPart(g, legGeo, wood,  0.17, 0.22,  0.16, -0.08, 0, -0.07);

    // Cruz estructural bajo asiento + bastidor trasero hasta los parantes
    addPart(g, makeRoundedBoxGeo(THREE, 0.36, 0.026, 0.37, 0.04, 0.005), wood, 0, 0.41, 0.02);
    // Asiento acolchado suavemente contorneado
    addPart(g, makeSoftCushionGeo(THREE, 0.43, 0.065, 0.42, 0.10), mats.fabricLight || mats.fabricCream, 0, 0.455, -0.01);

    // Respaldo tapizado AL FRENTE (hacia el usuario) con leve inclinación ergonómica hacia atrás
    const backGeo = makeSoftCushionGeo(THREE, 0.44, 0.22, 0.065, 0.06);
    addPart(g, backGeo, mats.fabricWarm || mats.fabricLight, 0, 0.73, 0.172, 0.12, 0, 0);

    // Soportes de madera DETRÁS del cojín de respaldo (nacen del bastidor trasero)
    const postGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.36, 10);
    addPart(g, postGeo, wood, -0.155, 0.60, 0.214, 0.12, 0, 0);
    addPart(g, postGeo, wood,  0.155, 0.60, 0.214, 0.12, 0, 0);
    return g;
  }

  // =========================================================================
  // 4. BANQUETA DE BARRA MODERNA (Asiento curvo + respaldo envolvente + reposapiés)
  // =========================================================================
  function addDetailedBarstool(parent, cx, cz, rotY) {
    const g = placeGroup(parent, cx, 0.015, cz, rotY);
    const frame = mats.darkFrame || matAccentDark;
    // 4 patas delgadas metálicas estilizadas + aro reposapiés
    const legGeo = new THREE.CylinderGeometry(0.013, 0.010, 0.65, 8);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addPart(g, legGeo, frame, sx * 0.15, 0.325, sz * 0.15, sz * 0.07, 0, -sx * 0.07);
      }
    }
    addPart(g, new THREE.CylinderGeometry(0.16, 0.16, 0.016, 16), mats.chrome || frame, 0, 0.25, 0);
    addPart(g, makeSoftCushionGeo(THREE, 0.39, 0.075, 0.38, 0.11), mats.fabricCream || mats.fabricLight, 0, 0.66, -0.01);
    addPart(g, makeSoftCushionGeo(THREE, 0.38, 0.16, 0.065, 0.06), mats.fabricWarm || mats.fabricLight, 0, 0.76, 0.17, 0.10, 0, 0);
    return g;
  }

  // =========================================================================
  // 4B. MESA DE COMEDOR REDONDA ESCULTÓRICA (Cubierta biselada + pedestal estriado)
  // =========================================================================
  function addDetailedDiningTable(parent, cx, cz, radius = 0.52, hasCenterpiece = false) {
    const g = placeGroup(parent, cx, 0.015, cz, 0);
    const oak = mats.oakWood || mats.walnutWood;
    const wal = mats.walnutWood || matAccentDark;

    // Cubierta con perfil biselado suave (Lathe)
    const topPts = [
      new THREE.Vector2(0.00, 0.72),
      new THREE.Vector2(radius - 0.025, 0.72),
      new THREE.Vector2(radius, 0.735),
      new THREE.Vector2(radius, 0.755),
      new THREE.Vector2(radius - 0.015, 0.768),
      new THREE.Vector2(0.00, 0.768),
    ];
    addPart(g, new THREE.LatheGeometry(topPts, 32), oak, 0, 0, 0);

    // Base pedestal torneada moderna (cono acanalado / curvado elegante)
    const pedPts = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(radius * 0.44, 0.00),
      new THREE.Vector2(radius * 0.40, 0.03),
      new THREE.Vector2(radius * 0.17, 0.14),
      new THREE.Vector2(radius * 0.14, 0.42),
      new THREE.Vector2(radius * 0.19, 0.66),
      new THREE.Vector2(radius * 0.30, 0.72),
    ];
    addPart(g, new THREE.LatheGeometry(pedPts, 24), wal, 0, 0, 0);

    if (hasCenterpiece) {
      const bowlPts = [
        new THREE.Vector2(0.00, 0.00),
        new THREE.Vector2(0.07, 0.00),
        new THREE.Vector2(0.145, 0.045),
        new THREE.Vector2(0.135, 0.06),
        new THREE.Vector2(0.00, 0.035),
      ];
      addPart(g, new THREE.LatheGeometry(bowlPts, 18), matTerracotta, 0, 0.768, 0);
    }
    return g;
  }

  // =========================================================================
  // 5. MESA DE CENTRO OVALADA MODERNA (Borde biselado + patas cónicas + decoración)
  // =========================================================================
  function addDetailedCoffeeTable(parent, cx, cz, rx = 0.42, rz = 0.26, h = 0.36) {
    const g = placeGroup(parent, cx, 0.025, cz, 0);
    const wood = mats.walnutWood || mats.oakWood;
    const topGeo = makeRoundedBoxGeo(THREE, rx * 2, 0.038, rz * 2, Math.min(rx, rz) * 0.85, 0.010, 8);
    addPart(g, topGeo, wood, 0, h, 0);
    // Patas oblicuas elegantes
    const legGeo = new THREE.CylinderGeometry(0.020, 0.013, h - 0.01, 10);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addPart(g, legGeo, matAccentDark, sx * rx * 0.52, (h - 0.01) * 0.5, sz * rz * 0.50, sz * 0.08, 0, -sx * 0.08);
      }
    }
    // Libros apilados + florero cerámico minimalista
    addPart(g, makeRoundedBoxGeo(THREE, 0.20, 0.026, 0.15, 0.01, 0.004), mats.closetWhite || mats.porcelain, -rx * 0.18, h + 0.032, rz * 0.12, 0, 0.24, 0);
    addPart(g, makeRoundedBoxGeo(THREE, 0.17, 0.022, 0.13, 0.01, 0.004), mats.fabricWarm || mats.oakWood, -rx * 0.18, h + 0.056, rz * 0.12, 0, 0.08, 0);
    const vasePts = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(0.045, 0.00),
      new THREE.Vector2(0.058, 0.045),
      new THREE.Vector2(0.032, 0.095),
      new THREE.Vector2(0.038, 0.115),
    ];
    addPart(g, new THREE.LatheGeometry(vasePts, 16), matTerracotta, rx * 0.22, h + 0.019, -rz * 0.14);
    return g;
  }

  // =========================================================================
  // 6. CONSOLA TV ARQUITECTÓNICA FLOTANTE / CON LISTONES + SOUND BAR + SMART TV
  //    Orientación local: respaldo al muro -Z, pantalla mirando hacia +Z
  // =========================================================================
  function addDetailedTVConsole(parent, cx, cz, width, rotY = 0) {
    const g = placeGroup(parent, cx, 0.022, cz, rotY);
    const depth = 0.36;
    const legs = mats.darkFrame || matAccentDark;
    const warmWood = mats.walnutWood || mats.oakWood;
    const topStone = mats.quartz || mats.closetWhite || mats.oakWood;

    // 4 patas estilizadas de acero negro
    const legGeo = new THREE.CylinderGeometry(0.014, 0.010, 0.12, 8);
    for (const sx of [-width * 0.44, width * 0.44]) {
      for (const sz of [-depth * 0.34, depth * 0.34]) {
        addPart(g, legGeo, legs, sx, 0.06, sz);
      }
    }

    // Cuerpo consola principal + tapa superior en cuarzo/roble claro con borde suave
    addPart(g, makeRoundedBoxGeo(THREE, width, 0.28, depth, 0.025, 0.008), warmWood, 0, 0.26, 0);
    addPart(g, makeRoundedBoxGeo(THREE, width + 0.02, 0.028, depth + 0.02, 0.025, 0.006), topStone, 0, 0.414, 0);

    // Listones verticales acanalados (fluted wood frente cajones) + tiradores sutiles
    const nSlats = Math.max(8, Math.floor(width * 11));
    const slatW = (width - 0.08) / nSlats;
    const slatGeo = new THREE.BoxGeometry(slatW * 0.56, 0.24, 0.018);
    for (let i = 0; i < nSlats; i++) {
      const sx = -(width - 0.08) * 0.5 + slatW * (i + 0.5);
      addPart(g, slatGeo, matAccentDark, sx, 0.26, depth * 0.5 + 0.006);
    }

    // Nichos centrales para equipos / barra de sonido + tira LED cálida inferior
    addPart(g, new THREE.BoxGeometry(Math.min(0.76, width * 0.52), 0.055, 0.075), legs, 0, 0.455, 0.05);
    addPart(g, new THREE.BoxGeometry(width * 0.90, 0.014, 0.03), mats.warmLed, 0, 0.115, depth * 0.32);

    // Florero decorativo lateral
    const decorPts = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(0.04, 0.00),
      new THREE.Vector2(0.055, 0.07),
      new THREE.Vector2(0.028, 0.14),
    ];
    addPart(g, new THREE.LatheGeometry(decorPts, 14), matTerracotta, width * 0.36, 0.428, 0.04);

    // Smart TV bisel ultradelgado montado con soporte al muro (-Z)
    const tvW = Math.min(1.26, Math.max(0.95, width * 0.80));
    const tvH = tvW * 0.56;
    const tvY = 0.56 + tvH * 0.5;
    addPart(g, new THREE.BoxGeometry(0.18, 0.16, 0.05), legs, 0, tvY, -depth * 0.5 + 0.03);
    addPart(g, makeRoundedBoxGeo(THREE, tvW + 0.025, tvH + 0.025, 0.024, 0.01, 0.004), legs, 0, tvY, -depth * 0.5 + 0.068);
    addPart(g, new THREE.BoxGeometry(tvW, tvH, 0.012), mats.blackGlass, 0, tvY, -depth * 0.5 + 0.080);
    return g;
  }

  // =========================================================================
  // 7. CAMA CONFORTABLE REALISTA (Cero conos/tubos apilados ni bloques rígidos)
  //    Cabecera acolchada curva en paneles suaves + edredón con pliegue +
  //    almohadas orgánicas abombadas + veladores minimalistas con lámpara.
  // =========================================================================
  function addDetailedBed(parent, cx, cz, width = 1.62, length = 2.00, rotY = 0, nightstands = 'both') {
    const g = placeGroup(parent, cx, 0.024, cz, rotY);
    const frameFab = mats.fabricCharcoal || mats.fabricWarm;
    const headFab = mats.fabricWarm || mats.fabricLight;
    const sheetMat = mats.bedSheet || mats.fabricCream;
    const duvetMat = mats.duvetGrey || mats.fabricLight;
    const runnerMat = mats.fabricCharcoal || mats.fabricWarm;

    // 4 patas cónicas madera oscura (separa la base del piso -> da aire real)
    const legGeo = new THREE.CylinderGeometry(0.024, 0.015, 0.09, 10);
    for (const sx of [-width * 0.44, width * 0.44]) {
      for (const sz of [-length * 0.44, length * 0.44]) {
        addPart(g, legGeo, matAccentDark, sx, 0.045, sz);
      }
    }

    // Tarima/Base tapizada con esquinas suavemente redondeadas
    addPart(g, makeRoundedBoxGeo(THREE, width + 0.08, 0.18, length + 0.06, 0.055, 0.015), frameFab, 0, 0.17, 0);

    // Cabecera elegante acolchada orgánica (respaldo marco + cojines verticales planos suaves con borde redondeado, CERO conos)
    const headZ = length * 0.5 + 0.04;
    addPart(g, makeArchPanelGeo(THREE, width + 0.16, 1.06, 0.075, 0.09, 0.018), frameFab, 0, 0.56, headZ);

    const nCush = width >= 1.40 ? 2 : 1;
    const hcW = (width + 0.02) / nCush;
    const headCushGeo = makeSoftCushionGeo(THREE, hcW - 0.02, 0.62, 0.095, 0.075);
    for (let i = 0; i < nCush; i++) {
      const hx = -(width + 0.02) * 0.5 + hcW * (i + 0.5);
      addPart(g, headCushGeo, headFab, hx, 0.72, headZ - 0.055, 0.05, 0, 0);
    }

    // Colchón viscoelástico suave + sábana bajera blanca con esquinas curvas
    addPart(g, makeRoundedBoxGeo(THREE, width, 0.21, length - 0.04, 0.06, 0.02), sheetMat, 0, 0.355, -0.02);

    // Edredón mullido cubriendo 74% inferior + dobles de sábana en parte superior
    addPart(g, makeSoftCushionGeo(THREE, width + 0.05, 0.11, length * 0.72, 0.065), duvetMat, 0, 0.455, -length * 0.145);
    // Caída suave del edredón por costados laterales y piecera
    const sideDrapeGeo = makeRoundedBoxGeo(THREE, 0.045, 0.17, length * 0.68, 0.022, 0.008);
    addPart(g, sideDrapeGeo, duvetMat, -(width * 0.5 + 0.018), 0.375, -length * 0.145);
    addPart(g, sideDrapeGeo, duvetMat,  (width * 0.5 + 0.018), 0.375, -length * 0.145);
    addPart(g, makeRoundedBoxGeo(THREE, width + 0.04, 0.17, 0.045, 0.022, 0.008), duvetMat, 0, 0.375, -length * 0.50);

    // Doblez superior mullido de sábana blanca + pie de cama textil drapeado
    addPart(g, makeSoftCushionGeo(THREE, width + 0.04, 0.065, 0.18, 0.035), sheetMat, 0, 0.485, length * 0.19);
    addPart(g, makeSoftCushionGeo(THREE, width + 0.08, 0.055, length * 0.24, 0.04), runnerMat, 0, 0.515, -length * 0.34);

    // Almohadas orgánicas abombadas (naturalmente apoyadas en ángulo contra cabecera)
    const isSingle = width < 1.35;
    const pW = isSingle ? Math.min(0.62, width * 0.66) : 0.64;
    const bigPillowGeo = makeSoftCushionGeo(THREE, pW, 0.14, 0.38, 0.09);
    const frontPillowGeo = makeSoftCushionGeo(THREE, pW * 0.76, 0.12, 0.28, 0.075);

    if (isSingle) {
      addPart(g, bigPillowGeo, sheetMat, 0, 0.54, length * 0.34, 0.28, 0, 0);
      addPart(g, frontPillowGeo, headFab, 0, 0.52, length * 0.21, 0.38, 0.05, 0);
    } else {
      const pOff = width * 0.23;
      addPart(g, bigPillowGeo, sheetMat, -pOff, 0.54, length * 0.34, 0.28,  0.04, 0);
      addPart(g, bigPillowGeo, sheetMat,  pOff, 0.54, length * 0.34, 0.28, -0.04, 0);
      addPart(g, frontPillowGeo, headFab, -pOff * 0.92, 0.52, length * 0.20, 0.38,  0.09, 0);
      addPart(g, frontPillowGeo, headFab,  pOff * 0.92, 0.52, length * 0.20, 0.38, -0.09, 0);
    }

    // Veladores modernos (cuerpo redondeado, cajón nogal con tirador metálico, lámpara cerámica + pantalla lino)
    const sides = nightstands === 'both' ? [-1, 1] : nightstands === 'left' ? [-1] : nightstands === 'right' ? [1] : [];
    for (const side of sides) {
      const nx = side * (width * 0.5 + 0.27);
      const nz = length * 0.5 - 0.20;
      addPart(g, makeRoundedBoxGeo(THREE, 0.40, 0.36, 0.35, 0.025, 0.008), matAccentDark, nx, 0.24, nz);
      for (const sx of [-0.14, 0.14]) {
        for (const sz of [-0.12, 0.12]) {
          addPart(g, new THREE.CylinderGeometry(0.014, 0.010, 0.06, 8), matAccentDark, nx + sx, 0.03, nz + sz);
        }
      }
      addPart(g, makeRoundedBoxGeo(THREE, 0.34, 0.14, 0.022, 0.008, 0.004), mats.walnutWood || mats.oakWood, nx, 0.31, nz - 0.175);
      addPart(g, new THREE.BoxGeometry(0.09, 0.014, 0.022), matWarmMetal, nx, 0.31, nz - 0.188);
      // Lámpara orgánica en cerámica + pantalla cónica de lino
      const lampPts = [
        new THREE.Vector2(0.00, 0.00),
        new THREE.Vector2(0.048, 0.00),
        new THREE.Vector2(0.062, 0.06),
        new THREE.Vector2(0.032, 0.14),
        new THREE.Vector2(0.016, 0.16),
      ];
      addPart(g, new THREE.LatheGeometry(lampPts, 16), mats.porcelain || mats.darkFrame, nx, 0.42, nz);
      addPart(g, new THREE.CylinderGeometry(0.075, 0.12, 0.14, 18), matLampShade, nx, 0.63, nz);
    }
    return g;
  }

  // =========================================================================
  // 8. INODORO ONE-PIECE ARQUITECTÓNICO REALISTA
  //    Pedestal faldón curvo + taza ovalada suavemente perfilada + tapa ergonómica +
  //    cisterna cerámica redondeada pegada a pared (-Z) + botón dual cromado.
  // =========================================================================
  function addDetailedToilet(parent, cx, cz, rotY = 0) {
    const g = placeGroup(parent, cx, 0.016, cz, rotY);
    const porc = mats.porcelain;

    // 1) Faldón / pedestal one-piece torneado suave (se estrecha abajo y abre arriba)
    const skirtPts = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(0.135, 0.00),
      new THREE.Vector2(0.140, 0.08),
      new THREE.Vector2(0.132, 0.22),
      new THREE.Vector2(0.175, 0.35),
      new THREE.Vector2(0.188, 0.395),
      new THREE.Vector2(0.00, 0.395),
    ];
    const bowlBody = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 24), porc);
    bowlBody.scale.set(0.92, 1.0, 1.32); // Óvalo anatómico realista (~35 cm × 49 cm)
    bowlBody.position.set(0, 0, 0.03);
    g.add(bowlBody);

    // 2) Puente trasero cerámico que une pedestal con cisterna (perfil one-piece continuo)
    addPart(g, makeRoundedBoxGeo(THREE, 0.28, 0.39, 0.22, 0.06, 0.015), porc, 0, 0.195, -0.15);

    // 3) Cisterna redondeada pegada a pared en -Z + tapa de cisterna + botón dual flush cromado
    addPart(g, makeRoundedBoxGeo(THREE, 0.37, 0.38, 0.17, 0.055, 0.016), porc, 0, 0.56, -0.215);
    addPart(g, makeRoundedBoxGeo(THREE, 0.39, 0.035, 0.185, 0.06, 0.012), porc, 0, 0.76, -0.215);
    addPart(g, new THREE.CylinderGeometry(0.024, 0.024, 0.012, 16), mats.chrome || matWarmMetal, 0, 0.782, -0.215);

    // 4) Aro de asiento delgado y tapa cerrada ergonómica suavemente abombada (0 donas flotantes!)
    const seatBase = makeRoundedBoxGeo(THREE, 0.34, 0.022, 0.43, 0.155, 0.009, 10);
    addPart(g, seatBase, porc, 0, 0.405, 0.055);
    const lidGeo = makeSoftCushionGeo(THREE, 0.33, 0.026, 0.42, 0.15);
    addPart(g, lidGeo, porc, 0, 0.425, 0.055);
    return g;
  }

  // =========================================================================
  // 9. PLANTA ORNAMENTAL COMPACTA EN MACETA CERÁMICA ESTRIADA (Cero solapes)
  // =========================================================================
  function addDetailedPlant(parent, cx, cz, scale = 0.85, yBase = 0.02) {
    const g = placeGroup(parent, cx, yBase, cz, 0);
    g.scale.setScalar(scale);

    // Maceta cerámica torneada perfil elegante
    const potPts = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(0.11, 0.00),
      new THREE.Vector2(0.155, 0.22),
      new THREE.Vector2(0.165, 0.30),
      new THREE.Vector2(0.145, 0.30),
    ];
    addPart(g, new THREE.LatheGeometry(potPts, 18), matTerracotta, 0, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.142, 0.135, 0.03, 14), mats.soil, 0, 0.275, 0);

    // Tallos elegantes
    const stems = [
      { ang: 0.2, tilt: 0.16, h: 0.26 },
      { ang: 2.3, tilt: 0.22, h: 0.23 },
      { ang: 4.2, tilt: 0.18, h: 0.25 },
    ];
    const leafGeo = new THREE.SphereGeometry(0.095, 10, 8);
    leafGeo.scale(0.65, 0.24, 1.35);

    addPart(g, new THREE.CylinderGeometry(0.012, 0.016, 0.22, 6), matAccentDark, 0, 0.38, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI * 2) / 9 + (i % 2) * 0.15;
      const tier = i % 3;
      const r = 0.09 + tier * 0.032; // compact radius <= ~0.24m to avoid touching furniture
      const ly = 0.38 + tier * 0.095;
      const matL = i % 2 === 0 ? mats.plantLeaf : (mats.plantLeafLight || mats.plantLeaf);
      const leaf = new THREE.Mesh(leafGeo, matL);
      leaf.position.set(Math.cos(a) * r, ly, Math.sin(a) * r);
      leaf.rotation.set(-0.35 - tier * 0.08, -a + Math.PI * 0.5, 0);
      g.add(leaf);
    }
    for (const s of stems) {
      addPart(g, new THREE.CylinderGeometry(0.007, 0.01, s.h, 6), mats.plantLeaf, Math.cos(s.ang) * 0.04, 0.36, Math.sin(s.ang) * 0.04, 0, -s.ang, s.tilt);
    }
    return g;
  }

  return {
    addDetailedSofa,
    addDetailedArmchair,
    addDetailedDiningChair,
    addDetailedBarstool,
    addDetailedDiningTable,
    addDetailedCoffeeTable,
    addDetailedTVConsole,
    addDetailedBed,
    addDetailedToilet,
    addDetailedPlant,
  };
}
