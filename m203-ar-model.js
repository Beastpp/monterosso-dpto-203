import { createProFurniture } from './ar-furniture-pro.js?v=1';

/**
 * Proyecto MONTEROSSO (Jr. Pedro Ruiz Gallo 280, Breña) — Dpto. 203 (Tipología 203 / 403)
 * Flat 76 m² · 3 Dormitorios · 2 Baños Completos · Entrega Inmediata
 * Modelo 3D Arquitectónico 1:1 basado en Plano Comercial Dpto. 203, Acotado 304/404 (espejo)
 * y Memoria Oficial de Acabados Proyecto Monterosso.
 * Escala: 1 unidad Three.js = 1 metro real.
 * Ejes locales antes de centrar:
 *   X: Oeste (0.00, Dorm 2 & Dorm 3) -> Este (13.72, Dorm Principal + Clóset NE / Sala)
 *   Z: Norte (0.00, B-2 + B-P + Dorm 2 + Dorm Principal) -> Sur (6.02, Ingreso + Cocina + Sala)
 *   Y: Altura (0.00 piso acabado; 2.48 altura corte muros)
 */

const CX = 6.86;   // Centro X (0.00..13.72)
const CZ = 3.01;   // Centro Z (0.00..6.02)
const WALL_H = 2.48;

function makeCanvasTex(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  drawFn(ctx, width, height);
  return { canvas: c, repeatX, repeatY };
}

function buildTextures(THREE) {
  const toTex = (spec, srgb = true) => {
    const tex = new THREE.CanvasTexture(spec.canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(spec.repeatX, spec.repeatY);
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const rugSpec = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#cbc7c0";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = (y % 6 === 0) ? "rgba(92,86,80,0.12)" : "rgba(255,254,250,0.12)";
      ctx.fillRect(0, y, w, 1.5);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = (x % 8 === 0) ? "rgba(84,78,72,0.09)" : "rgba(255,254,250,0.09)";
      ctx.fillRect(x, 0, 1.5, h);
    }
  }, 2, 2);

  // Enchape cerámico blanco brillante 30x60 cm (Cocina-Lavandería y Baños — Memoria Oficial Monterosso)
  const ceramic30x60Spec = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#f2f1ed";
    ctx.fillRect(0, 0, w, h);
    const rows = 4, rh = h / rows, cols = 2, cw = w / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = 242 + ((r + c) % 2) * 4;
        ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    ctx.strokeStyle = "#8a94a0";
    ctx.lineWidth = 3.5;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(w, r * rh); ctx.stroke();
    }
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, h); ctx.stroke();
    }
  }, 1, 1);

  // Tablero Granito Blanco Serena (Cocina Monterosso — moteado mineral fino claro)
  const granitoSerenaSpec = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#e4e3df";
    ctx.fillRect(0, 0, w, h);
    let s = 4219;
    const rnd = () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; };
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 0.8 + rnd() * 2.1;
      const roll = rnd();
      ctx.fillStyle = roll < 0.36 ? "rgba(75,78,84,0.34)"
                    : roll < 0.72 ? "rgba(145,148,154,0.32)"
                    : "rgba(255,255,255,0.45)";
      ctx.fillRect(x, y, r, r);
    }
  }, 2, 1);

  // Tablero Mármol Carrara (Baño Principal Monterosso — blanco con vetas grises suaves)
  const carraraSpec = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f2f1ee";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(130,136,144,0.28)";
    ctx.lineWidth = 2.2;
    for (let v = 0; v < 7; v++) {
      const y0 = (v / 7) * h;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(w * 0.35, y0 + 22, w * 0.65, y0 - 18, w, y0 + 12);
      ctx.stroke();
    }
  }, 1, 1);

  function loadPhotoTex(url) {
    const tex = new THREE.TextureLoader().load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  return {
    woodTileMap: loadPhotoTex('./tex-ceramico-madera.jpg?v=1'),
    greyTileMap: loadPhotoTex('./tex-ceramico-gris-60x60.jpg?v=1'),
    rugMap: toTex(rugSpec),
    wallTileMap: toTex(ceramic30x60Spec),
    graniteMap: toTex(granitoSerenaSpec),
    carraraMap: toTex(carraraSpec),
  };
}

function makeMaterials(THREE, texs) {
  return {
    wallBody: new THREE.MeshStandardMaterial({ color: 0xefede8, roughness: 0.88, metalness: 0.01 }),
    wallCap: new THREE.MeshStandardMaterial({ color: 0x45494e, roughness: 0.78, metalness: 0.04 }),
    slabEdge: new THREE.MeshStandardMaterial({ color: 0xd0ccc4, roughness: 0.90, metalness: 0.02 }),
    woodFloor: new THREE.MeshStandardMaterial({ map: texs.woodTileMap, bumpMap: texs.woodTileMap, bumpScale: 0.010, roughness: 0.56, metalness: 0.03 }),
    greyTile: new THREE.MeshStandardMaterial({ color: 0xc8ced6, map: texs.greyTileMap, roughness: 0.50, metalness: 0.04 }),
    oakWood: new THREE.MeshStandardMaterial({ color: 0xb78452, roughness: 0.54, metalness: 0.04 }),
    walnutWood: new THREE.MeshStandardMaterial({ color: 0x6b4c33, roughness: 0.50, metalness: 0.05 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.58, metalness: 0.05 }),
    closetWhite: new THREE.MeshStandardMaterial({ color: 0xefede8, roughness: 0.44, metalness: 0.02 }),
    cabinetWhiteDoor: new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.34, metalness: 0.03 }),
    cabinetGap: new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.74, metalness: 0.10 }),
    bathWallTile: new THREE.MeshStandardMaterial({ map: texs.wallTileMap, roughness: 0.22, metalness: 0.05 }),
    granitoSerena: new THREE.MeshStandardMaterial({ map: texs.graniteMap, roughness: 0.26, metalness: 0.06 }),
    carraraMarble: new THREE.MeshStandardMaterial({ map: texs.carraraMap, roughness: 0.20, metalness: 0.05 }),
    cedarWood: new THREE.MeshStandardMaterial({ color: 0x7b4226, roughness: 0.46, metalness: 0.05 }),
    glossWhiteDoor: new THREE.MeshStandardMaterial({ color: 0xf6f5f1, roughness: 0.18, metalness: 0.06 }),
    zocaloWood: new THREE.MeshStandardMaterial({ color: 0xa67648, roughness: 0.50, metalness: 0.04 }),
    zocaloGris: new THREE.MeshStandardMaterial({ color: 0x8e969e, roughness: 0.46, metalness: 0.06 }),
    castIron: new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.78, metalness: 0.35 }),
    burnerAlum: new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.34, metalness: 0.62 }),
    porcelain: new THREE.MeshStandardMaterial({ color: 0xf6f5f1, roughness: 0.20, metalness: 0.04 }),
    porcelainInner: new THREE.MeshStandardMaterial({ color: 0xdde2e7, roughness: 0.24, metalness: 0.05 }),
    darkFrame: new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.38, metalness: 0.55 }),
    blackFridge: new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.28, metalness: 0.36 }),
    blackFridgeHandle: new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.22, metalness: 0.44 }),
    blackGlass: new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.12, metalness: 0.35 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.28, metalness: 0.38 }),
    inoxSatin: new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.28, metalness: 0.35 }),
    inoxSinkInner: new THREE.MeshStandardMaterial({ color: 0xb2bbc4, roughness: 0.32, metalness: 0.36 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.15, metalness: 0.34 }),
    aluminumHandle: new THREE.MeshStandardMaterial({ color: 0x8f9aa6, roughness: 0.28, metalness: 0.62 }),
    aluminumPost: new THREE.MeshStandardMaterial({ color: 0x6c7682, roughness: 0.34, metalness: 0.58 }),
    warmLed: new THREE.MeshBasicMaterial({ color: 0xffd78a }),
    mirrorGlass: new THREE.MeshStandardMaterial({ color: 0xcfe0ef, roughness: 0.12, metalness: 0.35 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xc2e0f0,
      transparent: true,
      opacity: 0.26,
      roughness: 0.05,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
    novaSeam: new THREE.MeshStandardMaterial({
      color: 0xf0f6fa,
      transparent: true,
      opacity: 0.52,
      roughness: 0.1,
      metalness: 0.22,
    }),
    novaRail: new THREE.MeshStandardMaterial({ color: 0x2f2722, roughness: 0.34, metalness: 0.56 }),
    fabricLight: new THREE.MeshStandardMaterial({ color: 0xdcd7cf, roughness: 0.88, metalness: 0.0 }),
    fabricCream: new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.86, metalness: 0.0 }),
    fabricWarm: new THREE.MeshStandardMaterial({ color: 0x9b8e7e, roughness: 0.86, metalness: 0.0 }),
    fabricCharcoal: new THREE.MeshStandardMaterial({ color: 0x56524d, roughness: 0.88, metalness: 0.0 }),
    bedSheet: new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.82, metalness: 0.0 }),
    duvetGrey: new THREE.MeshStandardMaterial({ color: 0xb9b4ac, roughness: 0.86, metalness: 0.0 }),
    rug: new THREE.MeshStandardMaterial({ map: texs.rugMap, roughness: 0.95, metalness: 0.0 }),
    plantLeaf: new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.72, metalness: 0.0, side: THREE.DoubleSide }),
    plantLeafLight: new THREE.MeshStandardMaterial({ color: 0x52883f, roughness: 0.70, metalness: 0.0, side: THREE.DoubleSide }),
    soil: new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.96, metalness: 0.0 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xc2b8ac, roughness: 0.65, metalness: 0.02 }),
    roofGlass: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.38,
      roughness: 0.5,
      metalness: 0.05,
    }),
  };
}

function makeRoomLabelSprite(THREE, title, dim) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "rgba(30, 42, 54, 0.90)";
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 120, 26);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#94a3b8";
  ctx.stroke();

  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 38px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 256, 56);

  if (dim) {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 30px system-ui, -apple-system, sans-serif";
    ctx.fillText(dim, 256, 102);
  }

  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.45, 0.42, 1);
  sp.renderOrder = 20;
  return sp;
}

export function createM203Model(THREE) {
  const texs = buildTextures(THREE);
  const mats = makeMaterials(THREE, texs);

  const root = new THREE.Group();
  root.name = "M203_Flat_Root";

  const level1Group = new THREE.Group();
  level1Group.name = "Planta_M203";

  const wallsGroup = new THREE.Group();
  wallsGroup.name = "Muros_M203";
  level1Group.add(wallsGroup);

  const furnitureGroup = new THREE.Group();
  furnitureGroup.name = "Mobiliario_M203";
  level1Group.add(furnitureGroup);

  const roofGroup = new THREE.Group();
  roofGroup.name = "Techo_M203";
  roofGroup.visible = false;
  level1Group.add(roofGroup);

  const labelsGroup = new THREE.Group();
  labelsGroup.name = "Cotas_M203";
  level1Group.add(labelsGroup);

  const px = (x) => x - CX;
  const pz = (z) => z - CZ;

  const {
    addDetailedSofa,
    addDetailedArmchair,
    addDetailedDiningChair,
    addDetailedDiningTable,
    addDetailedCoffeeTable,
    addDetailedTVConsole,
    addDetailedBed,
    addDetailedToilet,
    addDetailedPlant,
  } = createProFurniture(THREE, mats, px, pz);

  function addBox(parent, x0, x1, y0, y1, z0, z1, mat) {
    const w = Math.max(0.005, x1 - x0);
    const h = Math.max(0.005, y1 - y0);
    const d = Math.max(0.005, z1 - z0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(px((x0 + x1) * 0.5), (y0 + y1) * 0.5, pz((z0 + z1) * 0.5));
    parent.add(mesh);
    return mesh;
  }

  function addFloorBox(parent, x0, x1, y0, y1, z0, z1, mat, tileW = 2.40, tileD = 2.40) {
    const w = Math.max(0.005, x1 - x0);
    const h = Math.max(0.005, y1 - y0);
    const d = Math.max(0.005, z1 - z0);
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    uv.setXY(8,  x0 / tileW, z0 / tileD);
    uv.setXY(9,  x1 / tileW, z0 / tileD);
    uv.setXY(10, x0 / tileW, z1 / tileD);
    uv.setXY(11, x1 / tileW, z1 / tileD);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px((x0 + x1) * 0.5), (y0 + y1) * 0.5, pz((z0 + z1) * 0.5));
    parent.add(mesh);
    return mesh;
  }

  // Zócalos oficiales Memoria MONTEROSSO: h = 0.10 m en todas las áreas (1 mm fuera del muro, cero z-fighting)
  function addZocalo(parent, x0, x1, z0, z1, h = 0.10, mat = mats.zocaloWood) {
    addBox(parent, x0, x1, 0.014, 0.014 + h, z0, z1, mat);
    addBox(parent, x0, x1, 0.014 + h, 0.014 + h + 0.007, z0, z1, mat === mats.zocaloWood ? mats.darkWood : mats.cabinetGap);
  }

  function addWall(parent, x0, x1, z0, z1, height = WALL_H, yBase = 0) {
    const capH = 0.035;
    if (height > capH) {
      addBox(parent, x0, x1, yBase, yBase + height - capH, z0, z1, mats.wallBody);
      addBox(parent, x0, x1, yBase + height - capH, yBase + height, z0, z1, mats.wallCap);
    } else {
      addBox(parent, x0, x1, yBase, yBase + height, z0, z1, mats.wallCap);
    }
  }

  function addWindowSegment(parent, x0, x1, z0, z1, sillH, topH = WALL_H, panes = 2) {
    if (sillH > 0.02) {
      addWall(parent, x0, x1, z0, z1, sillH, 0);
    }
    if (topH - sillH <= 0.05) return;
    const isNS = (x1 - x0) < (z1 - z0);
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const isFullHeight = sillH <= 0.15 && (topH - sillH) > 1.80;
    const railY0 = 0.93, railY1 = 1.02;

    if (isNS) {
      addBox(parent, cx - 0.026, cx + 0.026, sillH, sillH + 0.032, z0, z1, mats.novaRail);
      addBox(parent, cx - 0.026, cx + 0.026, topH - 0.04, topH, z0, z1, mats.novaRail);
      addBox(parent, cx - 0.026, cx + 0.026, sillH, topH, z0, z0 + 0.022, mats.novaRail);
      addBox(parent, cx - 0.026, cx + 0.026, sillH, topH, z1 - 0.022, z1, mats.novaRail);
      if (isFullHeight) {
        addBox(parent, cx - 0.038, cx + 0.038, railY0, railY1, z0, z1, mats.novaRail);
        addBox(parent, cx - 0.008, cx + 0.008, sillH + 0.032, railY0, z0 + 0.022, z1 - 0.022, mats.glass);
        for (let i = 0; i < panes; i++) {
          const za = z0 + 0.022 + ((z1 - z0 - 0.044) * i) / panes;
          const zb = z0 + 0.022 + ((z1 - z0 - 0.044) * (i + 1)) / panes;
          const off = (i % 2 === 0) ? -0.009 : 0.009;
          addBox(parent, cx + off - 0.005, cx + off + 0.005, railY1, topH - 0.04, za, zb, mats.glass);
        }
        for (let i = 1; i < panes; i++) {
          const mz = z0 + ((z1 - z0) * i) / panes;
          addBox(parent, cx - 0.012, cx + 0.012, sillH + 0.032, railY0, mz - 0.004, mz + 0.004, mats.novaSeam);
          addBox(parent, cx - 0.015, cx + 0.015, railY1, topH - 0.04, mz - 0.004, mz + 0.004, mats.novaSeam);
        }
      } else {
        for (let i = 0; i < panes; i++) {
          const za = z0 + 0.022 + ((z1 - z0 - 0.044) * i) / panes;
          const zb = z0 + 0.022 + ((z1 - z0 - 0.044) * (i + 1)) / panes;
          const off = (i % 2 === 0) ? -0.008 : 0.008;
          addBox(parent, cx + off - 0.005, cx + off + 0.005, sillH + 0.032, topH - 0.04, za, zb, mats.glass);
        }
        for (let i = 1; i < panes; i++) {
          const mz = z0 + ((z1 - z0) * i) / panes;
          addBox(parent, cx - 0.014, cx + 0.014, sillH + 0.032, topH - 0.04, mz - 0.004, mz + 0.004, mats.novaSeam);
        }
      }
    } else {
      addBox(parent, x0, x1, sillH, sillH + 0.032, cz - 0.026, cz + 0.026, mats.novaRail);
      addBox(parent, x0, x1, topH - 0.04, topH, cz - 0.026, cz + 0.026, mats.novaRail);
      addBox(parent, x0, x0 + 0.022, sillH, topH, cz - 0.026, cz + 0.026, mats.novaRail);
      addBox(parent, x1 - 0.022, x1, sillH, topH, cz - 0.026, cz + 0.026, mats.novaRail);
      for (let i = 0; i < panes; i++) {
        const xa = x0 + 0.022 + ((x1 - x0 - 0.044) * i) / panes;
        const xb = x0 + 0.022 + ((x1 - x0 - 0.044) * (i + 1)) / panes;
        const off = (i % 2 === 0) ? -0.008 : 0.008;
        addBox(parent, xa, xb, sillH + 0.032, topH - 0.04, cz + off - 0.005, cz + off + 0.005, mats.glass);
      }
      for (let i = 1; i < panes; i++) {
        const mx = x0 + ((x1 - x0) * i) / panes;
        addBox(parent, mx - 0.004, mx + 0.004, sillH + 0.032, topH - 0.04, cz - 0.014, cz + 0.014, mats.novaSeam);
      }
    }
  }

  function addWallTilePanel(parent, x0, x1, y0, y1, z0, z1, mat, tileW = 1.20, tileH = 1.20) {
    const w = Math.max(0.005, x1 - x0);
    const h = Math.max(0.005, y1 - y0);
    const d = Math.max(0.005, z1 - z0);
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const uZ = d / tileW, vY = h / tileH;
    for (const base of [0, 4]) {
      uv.setXY(base + 0, 0, vY); uv.setXY(base + 1, uZ, vY);
      uv.setXY(base + 2, 0, 0);  uv.setXY(base + 3, uZ, 0);
    }
    const uX = w / tileW;
    for (const base of [16, 20]) {
      uv.setXY(base + 0, 0, vY); uv.setXY(base + 1, uX, vY);
      uv.setXY(base + 2, 0, 0);  uv.setXY(base + 3, uX, 0);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px((x0 + x1) * 0.5), (y0 + y1) * 0.5, pz((z0 + z1) * 0.5));
    parent.add(mesh);
    return mesh;
  }

  function addDoor(parent, hx, hz, width, angleRad, height = 2.08, isMain = false) {
    const pivot = new THREE.Group();
    pivot.position.set(px(hx), 0, pz(hz));
    pivot.rotation.y = angleRad;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.042), isMain ? mats.cedarWood : mats.glossWhiteDoor);
    leaf.position.set(width * 0.5, height * 0.5, 0);
    pivot.add(leaf);
    if (isMain) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.026, 0.085), mats.chrome);
      handle.position.set(width - 0.09, 0.98, 0);
      pivot.add(handle);
    } else {
      for (const sz of [-0.042, 0.042]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), mats.chrome);
        knob.position.set(width - 0.09, 0.96, sz);
        pivot.add(knob);
      }
    }
    parent.add(pivot);
  }

  function placeGroup(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(px(x), y, pz(z));
    g.rotation.y = rotY;
    parent.add(g);
    return g;
  }

  function addPart(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  // Baño Principal (B-P): Tablero Mármol Carrara + Ovalín Mimbel + grifería mezcladora cromada + Espejo
  function addCarraraVanity(parent, cx, cz, width, rotY = 0) {
    const g = placeGroup(parent, cx, 0.018, cz, rotY);
    addPart(g, new THREE.BoxGeometry(width, 0.54, 0.42), mats.closetWhite, 0, 0.47, 0);
    addPart(g, new THREE.BoxGeometry(width + 0.02, 0.04, 0.44), mats.carraraMarble, 0, 0.76, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.015, 10, 24), mats.porcelain);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.18, 0.86, 1);
    rim.position.set(0, 0.786, 0.025);
    g.add(rim);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.115, 0.022, 22), mats.porcelainInner);
    inner.scale.set(1.16, 1, 0.84);
    inner.position.set(0, 0.775, 0.025);
    g.add(inner);
    addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.008, 14), mats.chrome, 0, 0.787, 0.025);
    addPart(g, new THREE.CylinderGeometry(0.020, 0.022, 0.01, 14), mats.chrome, 0, 0.785, -0.145);
    addPart(g, new THREE.CylinderGeometry(0.014, 0.016, 0.125, 14), mats.chrome, 0, 0.85, -0.145);
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.895, -0.145),
      new THREE.Vector3(0, 0.925, -0.10),
      new THREE.Vector3(0, 0.90, -0.045),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 14, 0.009, 10, false), mats.chrome));
    addPart(g, new THREE.BoxGeometry(width * 0.84, 0.74, 0.018), mats.mirrorGlass, 0, 1.48, -0.195);
    return g;
  }

  // Baño Secundario (B-2): Lavamanos de Pedestal Universal Trébol (Memoria Oficial Monterosso) + Espejo
  function addPedestalSink(parent, cx, cz, rotY = 0) {
    const g = placeGroup(parent, cx, 0.018, cz, rotY);
    // Base y columna de pedestal cerámico
    addPart(g, new THREE.BoxGeometry(0.24, 0.04, 0.22), mats.porcelain, 0, 0.02, 0.01);
    addPart(g, new THREE.CylinderGeometry(0.085, 0.105, 0.66, 16), mats.porcelain, 0, 0.37, 0.01);
    // Fuente lavamanos Universal Trébol
    addPart(g, new THREE.BoxGeometry(0.50, 0.13, 0.41), mats.porcelain, 0, 0.76, 0.02);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.14, 0.03, 20), mats.porcelainInner);
    basin.scale.set(1.18, 1, 0.82);
    basin.position.set(0, 0.815, 0.04);
    g.add(basin);
    addPart(g, new THREE.CylinderGeometry(0.020, 0.020, 0.008, 12), mats.chrome, 0, 0.831, 0.04);
    // Mezcladora cromada
    addPart(g, new THREE.CylinderGeometry(0.018, 0.020, 0.11, 12), mats.chrome, 0, 0.88, -0.12);
    const spout = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.92, -0.12),
      new THREE.Vector3(0, 0.945, -0.075),
      new THREE.Vector3(0, 0.915, -0.035),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(spout, 12, 0.0085, 8, false), mats.chrome));
    // Espejo sobre muro
    addPart(g, new THREE.BoxGeometry(0.50, 0.72, 0.018), mats.mirrorGlass, 0, 1.48, -0.17);
    return g;
  }

  function addLavaderoInox3D(parent, cx, cz, yTop, rotY = 0, wL = 0.48, wD = 0.40, depth = 0.17) {
    const g = placeGroup(parent, cx, yTop, cz, rotY);
    const rimW = 0.022, inW = wL - rimW * 2, inD = wD - rimW * 2, t = 0.008;
    addPart(g, new THREE.BoxGeometry(wL, 0.008, rimW), mats.inoxSatin, 0, 0.004, -(inD + rimW) * 0.5);
    addPart(g, new THREE.BoxGeometry(wL, 0.008, rimW), mats.inoxSatin, 0, 0.004,  (inD + rimW) * 0.5);
    addPart(g, new THREE.BoxGeometry(rimW, 0.008, inD), mats.inoxSatin, -(inW + rimW) * 0.5, 0.004, 0);
    addPart(g, new THREE.BoxGeometry(rimW, 0.008, inD), mats.inoxSatin,  (inW + rimW) * 0.5, 0.004, 0);
    addPart(g, new THREE.BoxGeometry(inW + t * 2, depth, t), mats.inoxSinkInner, 0, -depth * 0.5 + 0.002, -inD * 0.5);
    addPart(g, new THREE.BoxGeometry(inW + t * 2, depth, t), mats.inoxSinkInner, 0, -depth * 0.5 + 0.002,  inD * 0.5);
    addPart(g, new THREE.BoxGeometry(t, depth, inD), mats.inoxSinkInner, -inW * 0.5, -depth * 0.5 + 0.002, 0);
    addPart(g, new THREE.BoxGeometry(t, depth, inD), mats.inoxSinkInner,  inW * 0.5, -depth * 0.5 + 0.002, 0);
    addPart(g, new THREE.BoxGeometry(inW, 0.008, inD), mats.inoxSinkInner, 0, -depth + 0.004, 0);
    addPart(g, new THREE.CylinderGeometry(0.028, 0.028, 0.007, 14), mats.darkFrame, 0, -depth + 0.011, -0.02);
    const fz = -(wD * 0.5 + 0.042);
    addPart(g, new THREE.CylinderGeometry(0.024, 0.026, 0.010, 14), mats.chrome, 0, 0.005, fz);
    addPart(g, new THREE.CylinderGeometry(0.018, 0.020, 0.105, 14), mats.chrome, 0, 0.058, fz);
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.100, fz),
      new THREE.Vector3(0, 0.265, fz),
      new THREE.Vector3(0, 0.340, fz + 0.07),
      new THREE.Vector3(0, 0.330, fz + 0.155),
      new THREE.Vector3(0, 0.245, fz + 0.195),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 20, 0.010, 10, false), mats.chrome));
    return g;
  }

  function addLavarropaAmazonas3D(parent, cx, cz, rotY = 0) {
    const g = placeGroup(parent, cx, 0.015, cz, rotY);
    const W = 0.54, D = 0.52, yBase = 0.56, yRim = 0.85, wallT = 0.042;
    addPart(g, new THREE.BoxGeometry(0.24, 0.03, 0.22), mats.porcelain, 0, 0.015, -0.03);
    addPart(g, new THREE.CylinderGeometry(0.095, 0.115, 0.55, 16), mats.porcelain, 0, 0.295, -0.03);
    addPart(g, new THREE.BoxGeometry(W, 0.065, D), mats.porcelain, 0, yBase + 0.032, 0);
    addPart(g, new THREE.BoxGeometry(wallT, yRim - yBase, D), mats.porcelain, -W * 0.5 + wallT * 0.5, (yBase + yRim) * 0.5, 0);
    addPart(g, new THREE.BoxGeometry(wallT, yRim - yBase, D), mats.porcelain,  W * 0.5 - wallT * 0.5, (yBase + yRim) * 0.5, 0);
    addPart(g, new THREE.BoxGeometry(W - wallT * 2, yRim - yBase, wallT), mats.porcelain, 0, (yBase + yRim) * 0.5,  D * 0.5 - wallT * 0.5);
    addPart(g, new THREE.BoxGeometry(W - wallT * 2, yRim - yBase, 0.095), mats.porcelain, 0, (yBase + yRim) * 0.5, -D * 0.5 + 0.0475);
    addPart(g, new THREE.BoxGeometry(W, 0.075, 0.036), mats.porcelain, 0, yRim + 0.0375, -D * 0.5 + 0.018);
    const inW = W - wallT * 2;
    addPart(g, new THREE.BoxGeometry(inW, 0.012, 0.22), mats.porcelainInner, 0, yBase + 0.068, -0.05);
    addPart(g, new THREE.CylinderGeometry(0.030, 0.030, 0.008, 14), mats.chrome, 0, yBase + 0.075, -0.06);
    const slope = new THREE.Mesh(new THREE.BoxGeometry(inW - 0.004, 0.022, 0.24), mats.porcelainInner);
    slope.position.set(0, 0.725, 0.115);
    slope.rotation.x = -0.68;
    g.add(slope);
    const fz = -D * 0.5 + 0.065;
    addPart(g, new THREE.CylinderGeometry(0.016, 0.018, 0.085, 12), mats.chrome, 0, yRim + 0.048, fz);
    const lCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, yRim + 0.080, fz),
      new THREE.Vector3(0, yRim + 0.195, fz),
      new THREE.Vector3(0, yRim + 0.240, fz + 0.06),
      new THREE.Vector3(0, yRim + 0.185, fz + 0.145),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(lCurve, 16, 0.009, 10, false), mats.chrome));
    return g;
  }

  function addEncimeraGas60(parent, cx, cz, yTop, rotY = 0) {
    const g = placeGroup(parent, cx, yTop, cz, rotY);
    addPart(g, new THREE.BoxGeometry(0.60, 0.018, 0.51), mats.blackGlass, 0, 0.009, 0);
    const burners = [
      [-0.145,  0.065, 0.060, true],
      [-0.145, -0.125, 0.042, false],
      [ 0.145, -0.125, 0.042, false],
      [ 0.145,  0.065, 0.030, false],
    ];
    for (const [bx, bz, r, isTriple] of burners) {
      addPart(g, new THREE.CylinderGeometry(r * 0.92, r, 0.016, 16), mats.burnerAlum, bx, 0.024, bz);
      addPart(g, new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.008, 16), mats.castIron, bx, 0.034, bz);
      if (isTriple) addPart(g, new THREE.CylinderGeometry(r * 0.42, r * 0.46, 0.014, 12), mats.burnerAlum, bx, 0.036, bz);
      const gw = 0.22, gd = 0.19, gh = 0.042;
      addPart(g, new THREE.BoxGeometry(gw, 0.012, 0.014), mats.castIron, bx, gh, bz - gd * 0.5);
      addPart(g, new THREE.BoxGeometry(gw, 0.012, 0.014), mats.castIron, bx, gh, bz + gd * 0.5);
      addPart(g, new THREE.BoxGeometry(0.014, 0.012, gd), mats.castIron, bx - gw * 0.5, gh, bz);
      addPart(g, new THREE.BoxGeometry(0.014, 0.012, gd), mats.castIron, bx + gw * 0.5, gh, bz);
    }
    for (let k = 0; k < 4; k++) {
      addPart(g, new THREE.CylinderGeometry(0.018, 0.020, 0.024, 12), mats.castIron, 0.02 + k * 0.072, 0.028, 0.215);
    }
    return g;
  }

  function addCampanaInox60(parent, wallX, wallZ, yBottom, rotY = 0) {
    const g = placeGroup(parent, wallX, yBottom, wallZ, rotY);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(0.49, 0); shape.lineTo(0.49, 0.04); shape.lineTo(0.34, 0.14); shape.lineTo(0, 0.14); shape.closePath();
    const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.60, bevelEnabled: false });
    extrudeGeo.rotateY(-Math.PI / 2);
    extrudeGeo.translate(0.30, 0, 0);
    g.add(new THREE.Mesh(extrudeGeo, mats.inoxSatin));
    addPart(g, new THREE.BoxGeometry(0.52, 0.006, 0.32), mats.darkFrame, 0, -0.002, 0.27);
    addPart(g, new THREE.CylinderGeometry(0.020, 0.020, 0.006, 10), mats.warmLed, -0.16, -0.002, 0.08);
    addPart(g, new THREE.CylinderGeometry(0.020, 0.020, 0.006, 10), mats.warmLed,  0.16, -0.002, 0.08);
    return g;
  }

  // Ducha recta con doble mampara cristal templado + regadera montada en muro sólido
  function addDetailedShowerX(parent, xGlass, z0, z1, showerWallX, showerWallZ, wallSide = "W") {
    const midZ = (z0 + z1) * 0.5;
    addBox(parent, xGlass - 0.012, xGlass + 0.012, 0.02, 2.02, z0 + 0.01, midZ - 0.01, mats.glass);
    addBox(parent, xGlass - 0.012, xGlass + 0.012, 0.02, 2.02, midZ + 0.01, z1 - 0.01, mats.glass);
    addBox(parent, xGlass - 0.02, xGlass + 0.02, 2.00, 2.04, z0, z1, mats.chrome);
    addBox(parent, xGlass - 0.02, xGlass + 0.02, 0.02, 2.02, midZ - 0.015, midZ + 0.015, mats.chrome);
    addBox(parent, xGlass - 0.04, xGlass + 0.04, 0.96, 1.18, midZ + 0.10, midZ + 0.13, mats.chrome);
    const rotY = wallSide === "W" ? Math.PI / 2 : -Math.PI / 2;
    const sg = placeGroup(parent, showerWallX, 0.02, showerWallZ, rotY);
    addPart(sg, new THREE.CylinderGeometry(0.014, 0.014, 0.28, 8), mats.chrome, 0, 2.02, 0.14, Math.PI / 2, 0, 0);
    addPart(sg, new THREE.CylinderGeometry(0.105, 0.105, 0.02, 14), mats.chrome, 0, 1.98, 0.27);
    const drainX = wallSide === "W" ? showerWallX + 0.36 : showerWallX - 0.36;
    addPart(parent, new THREE.CylinderGeometry(0.04, 0.04, 0.01, 10), mats.chrome, px(drainX), 0.03, pz(showerWallZ));
  }

  // Muebles Altos y Bajos Cocina Monterosso: MELAMINA BLANCA 18 mm + tiradores aluminio
  function addWhiteUpperCabinets(parent, x0, x1, z0, z1, y0, y1, numDoors) {
    const gap = 0.008, doorT = 0.020, span = x1 - x0;
    const doors = numDoors || Math.max(1, Math.round(span / 0.42));
    const step = span / doors;
    addBox(parent, x0, x1, y0, y1, z0, z1 - doorT - 0.006, mats.closetWhite);
    addBox(parent, x0 + 0.005, x1 - 0.005, y0 + 0.005, y1 - 0.005, z1 - doorT - 0.005, z1 - doorT - 0.001, mats.cabinetGap);
    for (let i = 0; i < doors; i++) {
      const xa = x0 + i * step + gap * 0.5;
      const xb = x0 + (i + 1) * step - gap * 0.5;
      addBox(parent, xa, xb, y0 + 0.004, y1 - 0.004, z1 - doorT, z1, mats.cabinetWhiteDoor);
      const hx = (i % 2 === 0 && i + 1 < doors) ? xb - 0.038 : xa + 0.038;
      addBox(parent, hx - 0.006, hx + 0.006, y0 + 0.06, y0 + 0.20, z1, z1 + 0.022, mats.aluminumHandle);
    }
  }

  function addWhiteLowerCabinets(parent, x0, x1, z0, z1, yBottom, yTop, numDoors, drawerIdx = -1, topDrop = 0) {
    const gap = 0.008, doorT = 0.020, toeH = 0.095, golaH = 0.024;
    const doorY0 = yBottom + toeH, doorY1 = yTop - golaH, bodyY1 = yTop - topDrop;
    const span = x1 - x0, doors = numDoors || Math.max(1, Math.round(span / 0.48)), step = span / doors;
    addBox(parent, x0 + 0.005, x1 - 0.005, yBottom, doorY0, z0, z1 - 0.05, mats.cabinetGap);
    addBox(parent, x0, x1, doorY0, bodyY1, z0, z1 - doorT - 0.006, mats.closetWhite);
    if (topDrop > 0) {
      addBox(parent, x0, x0 + 0.02, bodyY1, yTop, z0, z1 - doorT - 0.006, mats.closetWhite);
      addBox(parent, x1 - 0.02, x1, bodyY1, yTop, z0, z1 - doorT - 0.006, mats.closetWhite);
    }
    addBox(parent, x0 + 0.005, x1 - 0.005, doorY0 + 0.005, doorY1, z1 - doorT - 0.005, z1 - doorT - 0.001, mats.cabinetGap);
    addBox(parent, x0, x1, doorY1, yTop, z1 - doorT - 0.015, z1 - 0.004, mats.aluminumHandle);
    for (let i = 0; i < doors; i++) {
      const xa = x0 + i * step + gap * 0.5;
      const xb = x0 + (i + 1) * step - gap * 0.5;
      if (i === drawerIdx) {
        const h3 = (doorY1 - doorY0) / 3;
        for (let d = 0; d < 3; d++) {
          const dy0 = doorY0 + d * h3 + gap * 0.5, dy1 = doorY0 + (d + 1) * h3 - gap * 0.5;
          addBox(parent, xa, xb, dy0, dy1, z1 - doorT, z1, mats.cabinetWhiteDoor);
          addBox(parent, (xa + xb) * 0.5 - 0.05, (xa + xb) * 0.5 + 0.05, (dy0 + dy1) * 0.5 - 0.006, (dy0 + dy1) * 0.5 + 0.006, z1, z1 + 0.018, mats.aluminumHandle);
        }
      } else {
        addBox(parent, xa, xb, doorY0 + 0.004, doorY1 - 0.004, z1 - doorT, z1, mats.cabinetWhiteDoor);
        const hx = (i % 2 === 0 && i + 1 < doors) ? xb - 0.042 : xa + 0.042;
        addBox(parent, hx - 0.006, hx + 0.006, doorY1 - 0.16, doorY1 - 0.03, z1, z1 + 0.020, mats.aluminumHandle);
      }
    }
  }

  // Clóset Oficial Memoria MONTEROSSO: Melamina blanca 18mm + tiradores aluminio 3D + canto grueso
  function addClosetWhite(parent, x0, x1, z0, z1, faceDir, doors, yTop = 2.28) {
    const doorT = 0.018;
    const isX = faceDir === "+X" || faceDir === "-X";
    const span = isX ? (z1 - z0) : (x1 - x0);
    const step = span / doors;
    const drawHandle = (uPos) => {
      const y0 = 0.94, y1 = 1.36, p1a = 0.99, p1b = 1.006, p2a = 1.294, p2b = 1.310;
      if (faceDir === "+X") {
        addBox(parent, x1 + 0.001, x1 + 0.027, p1a, p1b, uPos - 0.007, uPos + 0.007, mats.aluminumPost);
        addBox(parent, x1 + 0.001, x1 + 0.027, p2a, p2b, uPos - 0.007, uPos + 0.007, mats.aluminumPost);
        addBox(parent, x1 + 0.028, x1 + 0.044, y0, y1, uPos - 0.008, uPos + 0.008, mats.aluminumHandle);
      } else if (faceDir === "-X") {
        addBox(parent, x0 - 0.027, x0 - 0.001, p1a, p1b, uPos - 0.007, uPos + 0.007, mats.aluminumPost);
        addBox(parent, x0 - 0.027, x0 - 0.001, p2a, p2b, uPos - 0.007, uPos + 0.007, mats.aluminumPost);
        addBox(parent, x0 - 0.044, x0 - 0.028, y0, y1, uPos - 0.008, uPos + 0.008, mats.aluminumHandle);
      }
    };
    const handlePosForDoor = (i, u0, u1) => {
      if (doors === 1) return u0 + 0.055;
      if (i % 2 === 0) return (i + 1 < doors) ? (u1 - 0.048) : (u0 + 0.048);
      return u0 + 0.048;
    };
    if (faceDir === "+X") {
      addBox(parent, x0, x1 - doorT - 0.006, 0.015, yTop, z0, z1, mats.closetWhite);
      addBox(parent, x1 - doorT - 0.005, x1 - doorT - 0.001, 0.065, yTop - 0.004, z0 + 0.004, z1 - 0.004, mats.cabinetGap);
      addBox(parent, x1 - doorT - 0.005, x1 - 0.012, 0.015, 0.064, z0, z1, mats.closetWhite);
      for (let i = 0; i < doors; i++) {
        const u0 = z0 + i * step + (i === 0 ? 0.002 : 0.003);
        const u1 = z0 + (i + 1) * step - (i === doors - 1 ? 0.002 : 0.003);
        addBox(parent, x1 - doorT, x1, 0.066, yTop - 0.003, u0, u1, mats.cabinetWhiteDoor);
        drawHandle(handlePosForDoor(i, u0, u1));
      }
    } else if (faceDir === "-X") {
      addBox(parent, x0 + doorT + 0.006, x1, 0.015, yTop, z0, z1, mats.closetWhite);
      addBox(parent, x0 + doorT + 0.001, x0 + doorT + 0.005, 0.065, yTop - 0.004, z0 + 0.004, z1 - 0.004, mats.cabinetGap);
      addBox(parent, x0 + 0.012, x0 + doorT + 0.005, 0.015, 0.064, z0, z1, mats.closetWhite);
      for (let i = 0; i < doors; i++) {
        const u0 = z0 + i * step + (i === 0 ? 0.002 : 0.003);
        const u1 = z0 + (i + 1) * step - (i === doors - 1 ? 0.002 : 0.003);
        addBox(parent, x0, x0 + doorT, 0.066, yTop - 0.003, u0, u1, mats.cabinetWhiteDoor);
        drawHandle(handlePosForDoor(i, u0, u1));
      }
    }
  }

  // =========================================================================
  // 1. LOSA BASE Y PISOS ACABADOS (1:1 DPTO. 203 MONTEROSSO · 13.72 × 6.02 m)
  // =========================================================================
  addBox(level1Group, 0.00, 5.09, -0.14, 0.00, 0.00, 4.92, mats.slabEdge);   // Ala Oeste (Dorm 2 + Dorm 3 + B-2 hasta ducto)
  addBox(level1Group, 5.09, 5.95, -0.14, 0.00, 0.60, 4.92, mats.slabEdge);   // Bajo ducha B-2 + Pasadizo
  addBox(level1Group, 5.09, 5.95, -0.14, 0.005, 0.00, 0.60, mats.slabEdge);  // Base limpia ducto ventilación Norte B-2
  addWall(wallsGroup, 5.09, 5.95, 0.00, 0.06, 0.16, 0);                      // Pretil bajo cierre ducto Norte (evita ver texto detrás de VA2)
  addBox(level1Group, 5.95, 13.12, -0.14, 0.00, 0.00, 6.02, mats.slabEdge);  // Cuerpo Este (B-P + Dorm Principal + Cocina + Sala)
  addBox(level1Group, 1.80, 5.95, -0.14, 0.00, 4.92, 6.02, mats.slabEdge);   // Vestíbulo Ingreso (deja libre esquina SW)
  addBox(level1Group, 13.12, 13.72, -0.14, 0.00, 0.00, 1.48, mats.slabEdge); // Saliente NE clóset Dorm Principal

  // Piso cerámico tipo madera 1:1 (Dormitorios, Pasadizos, Cocina, Lavandería y Sala-Comedor)
  addFloorBox(level1Group, 0.15, 3.49, 0.00, 0.014, 0.25, 4.77, mats.woodFloor, 2.20, 2.20);   // Dorm 2 + Dorm 3
  addFloorBox(level1Group, 1.80, 4.69, 0.00, 0.014, 4.82, 5.87, mats.woodFloor, 2.20, 2.20);   // Corredor Ingreso
  addFloorBox(level1Group, 3.59, 4.69, 0.00, 0.014, 1.65, 4.82, mats.woodFloor, 2.20, 2.20);   // Pasadizo distribución
  addFloorBox(level1Group, 4.69, 12.97, 0.00, 0.014, 1.65, 2.67, mats.woodFloor, 2.20, 2.20);  // Pasadizo Suite + Dorm Principal Sur
  addFloorBox(level1Group, 8.59, 12.97, 0.00, 0.014, 0.25, 1.65, mats.woodFloor, 2.20, 2.20);  // Dorm Principal Norte
  addFloorBox(level1Group, 12.97, 13.57, 0.00, 0.014, 0.25, 1.38, mats.woodFloor, 2.20, 2.20); // Base clóset NE
  addFloorBox(level1Group, 4.69, 12.97, 0.00, 0.014, 2.67, 5.87, mats.woodFloor, 2.20, 2.20);  // Cocina + Comedor + Sala

  // Piso cerámico gris 60x60 en B-2 y B-P (2 mm encima de losa, sin z-fighting)
  addFloorBox(level1Group, 3.59, 5.95, 0.002, 0.018, 0.72, 1.65, mats.greyTile, 2.40, 2.40);   // B-2 zona ducha + general Sur
  addFloorBox(level1Group, 3.59, 5.09, 0.002, 0.018, 0.25, 0.72, mats.greyTile, 2.40, 2.40);   // B-2 Norte
  addFloorBox(level1Group, 6.08, 8.48, 0.002, 0.018, 0.25, 1.65, mats.greyTile, 2.40, 2.40);   // B-P completo

  // =========================================================================
  // 2. MUROS PERIMETRALES Y VENTANAS SISTEMA NOVA (DPTO. 203)
  // =========================================================================
  // Fachada Norte (z = 0.00..0.25) con retiro de ducto exterior entre B-2 y B-P (x = 5.09..5.95)
  addWall(wallsGroup, 0.00, 5.09, 0.00, 0.25);
  addWall(wallsGroup, 4.99, 5.09, 0.25, 0.72); // Mocheta Oeste ducto exterior Norte
  addWall(wallsGroup, 5.09, 5.95, 0.60, 0.72, 1.65, 0); // Alféizar bajo VA2 (ducto B-2)
  addWindowSegment(wallsGroup, 5.09, 5.95, 0.60, 0.72, 1.65, WALL_H, 1); // Ventana alta VA2 B-2
  addWall(wallsGroup, 5.95, 13.72, 0.00, 0.25);

  // Fachada Oeste (x = 0.00..0.15, z = 0.25..4.92) con Ventanas V7 (Dorm 2) y V6 (Dorm 3)
  addWall(wallsGroup, 0.00, 0.15, 0.25, 1.45);
  addWindowSegment(wallsGroup, 0.00, 0.15, 1.45, 2.50, 0.90, WALL_H, 2); // Ventana V7 Dorm 2
  addWall(wallsGroup, 0.00, 0.15, 2.50, 2.77);
  addWindowSegment(wallsGroup, 0.00, 0.15, 2.77, 4.27, 0.90, WALL_H, 2); // Ventana V6 Dorm 3
  addWall(wallsGroup, 0.00, 0.15, 4.27, 4.92);

  // Cierre Sur Dorm 3 + Vestíbulo de Ingreso (SW) + Puerta Principal Cedro P1 (x = 1.80)
  addWall(wallsGroup, 0.15, 3.59, 4.77, 4.92); // Muro Sur Dorm 3 (hasta pasadizo ingreso)
  addWall(wallsGroup, 1.80, 13.12, 5.87, 6.02); // Muro Sur continuo Ingreso + Cocina-Comedor + Sala
  addDoor(wallsGroup, 1.82, 5.81, 0.92, 0, 2.08, true); // Puerta Principal Cedro + palanca abre 90° Este sobre muro Sur

  // Fachada Este: Saliente Clóset NE + Columna + Ventana V10 (Dorm Principal) + Ventana V12 (Sala)
  addWall(wallsGroup, 13.57, 13.72, 0.25, 1.48); // Cierre Este clóset saliente NE
  addWall(wallsGroup, 12.97, 13.72, 1.38, 1.48); // Retorno Sur clóset saliente NE al ras de x=12.97
  addWall(wallsGroup, 12.97, 13.12, 1.48, 1.65); // Columna/mocheta Norte V10
  addWindowSegment(wallsGroup, 12.97, 13.12, 1.65, 2.67, 0.88, WALL_H, 2); // Ventana V10 Dorm Principal
  addWall(wallsGroup, 12.97, 13.12, 2.67, 2.82); // Encuentro con muro espina central
  addWindowSegment(wallsGroup, 12.97, 13.12, 2.82, 5.05, 0.80, WALL_H, 3); // Ventana amplia V12 Sala
  addWall(wallsGroup, 12.97, 13.12, 5.05, 5.87); // Esquina SE Sala (recibe columna)

  // =========================================================================
  // 3. TABIQUES INTERIORES Y PUERTAS INTERIORES (GLOSS BLANCO + PERILLA, 90°)
  // =========================================================================
  // Divisor horizontal Dorm 2 | Dorm 3 (se prolonga hasta x = 3.59 como jamba común de ambas P3)
  addWall(wallsGroup, 0.15, 3.59, 2.57, 2.67);
  // Dorm 2: Tabique Sur clóset (0.10 m) + Puerta P3 (abre 90° Oeste sobre divisor)
  addWall(wallsGroup, 2.89, 3.59, 1.65, 1.75);
  addWall(wallsGroup, 3.49, 3.59, 0.25, 1.65); // Respaldo Este clóset Dorm 2
  addDoor(wallsGroup, 3.53, 2.53, 0.78, Math.PI); // Puerta Dorm 2 abre 90° Oeste
  // Dorm 3: Tabique Norte clóset (0.10 m) + Puerta P3 (abre 90° Oeste sobre divisor)
  addWall(wallsGroup, 2.89, 3.59, 3.47, 3.57);
  addWall(wallsGroup, 3.49, 3.59, 3.57, 4.77); // Respaldo Este clóset Dorm 3
  addDoor(wallsGroup, 3.53, 2.71, 0.78, Math.PI); // Puerta Dorm 3 abre 90° Oeste

  // Baño Secundario (B-2): x = 3.59..5.95, z = 0.25..1.65 (puerta SW x = 3.63..4.33 abre 90° Norte)
  addWall(wallsGroup, 4.35, 6.08, 1.65, 1.77); // Muro Sur B-2 (desde puerta hasta divisor B-P)
  addDoor(wallsGroup, 3.63, 1.67, 0.70, Math.PI / 2); // Puerta B-2 abre 90° Norte pegada al muro Oeste
  addWall(wallsGroup, 5.95, 6.08, 0.25, 1.65); // Muro divisor B-2 / B-P

  // Baño Principal (B-P): x = 6.08..8.48, z = 0.25..1.65 (puerta SE x = 7.78..8.48 abre 90° Norte)
  addWall(wallsGroup, 6.08, 7.76, 1.65, 1.77); // Muro Sur B-P (hasta vano puerta)
  addDoor(wallsGroup, 8.44, 1.67, 0.68, Math.PI / 2); // Puerta B-P abre 90° Norte pegada al muro Este
  addWall(wallsGroup, 8.48, 8.59, 0.25, 1.77); // Muro divisor B-P / Clóset Dorm Principal
  addWall(wallsGroup, 8.59, 9.19, 1.67, 1.77); // Tabique remate Sur clóset Oeste Dorm Principal

  // Muro Espina Central (separa Dorm Principal y Pasadizo Suite de Cocina y Sala)
  addWall(wallsGroup, 4.59, 12.97, 2.67, 2.77);
  addDoor(wallsGroup, 6.08, 2.63, 0.85, 0); // Puerta Suite P2 en pasadizo abre 90° Este pegada a espina

  // Caja Cocina - Lavandería (Oeste + Sur parcial hasta refrigeradora + Ducto vertical SW)
  addWall(wallsGroup, 4.59, 4.69, 2.77, 4.92); // Muro Oeste Cocina-Lavandería
  addWall(wallsGroup, 4.69, 7.05, 4.82, 4.92); // Muro Sur parcial Cocina-Lavandería
  addWall(wallsGroup, 5.38, 5.96, 4.28, 4.82, WALL_H); // Ducto vertical Cocina (toda la altura, sin z-fighting)

  // =========================================================================
  // 4. CLÓSETS MELAMINA BLANCA 18mm + TIRADORES ALUMINIO 3D
  // =========================================================================
  addClosetWhite(furnitureGroup, 2.89, 3.49, 0.25, 1.65, "-X", 3, 2.28);   // Clóset Dorm 2
  addClosetWhite(furnitureGroup, 2.89, 3.49, 3.57, 4.77, "-X", 2, 2.28);   // Clóset Dorm 3
  addClosetWhite(furnitureGroup, 8.59, 9.19, 0.25, 1.67, "+X", 3, 2.28);   // Clóset Oeste Dorm Principal
  addClosetWhite(furnitureGroup, 12.97, 13.57, 0.25, 1.38, "-X", 2, 2.28); // Clóset NE saliente Dorm Principal

  // =========================================================================
  // 5. BAÑOS COMPLETOS (CERÁMICO 30×60 BLANCO + GRIS 60×60 + ACABADOS MONTEROSSO)
  // =========================================================================
  // Baño Secundario B-2 (x = 3.59..5.95, z = 0.25..1.65)
  addWallTilePanel(wallsGroup, 3.59, 3.606, 0.02, WALL_H - 0.04, 0.25, 1.65, mats.bathWallTile); // Oeste
  addWallTilePanel(wallsGroup, 3.59, 5.09, 0.02, WALL_H - 0.04, 0.25, 0.266, mats.bathWallTile); // Norte sobre lavamanos/inodoro
  addWallTilePanel(wallsGroup, 5.09, 5.95, 0.02, 1.65, 0.72, 0.736, mats.bathWallTile);          // Norte ducha bajo VA2
  addWallTilePanel(wallsGroup, 5.934, 5.95, 0.02, WALL_H - 0.04, 0.72, 1.65, mats.bathWallTile); // Este ducha
  addWallTilePanel(wallsGroup, 4.35, 5.95, 0.02, WALL_H - 0.04, 1.634, 1.65, mats.bathWallTile); // Sur
  addBox(furnitureGroup, 5.05, 5.13, 0.018, 0.095, 0.72, 1.65, mats.greyTile);                  // Sardinel ducha B-2
  addDetailedShowerX(furnitureGroup, 5.09, 0.73, 1.64, 5.93, 1.18, "E");                          // Mampara doble + regadera Este
  addDetailedToilet(furnitureGroup, 4.62, 0.56, 0);                                             // Inodoro Trébol blanco
  addPedestalSink(furnitureGroup, 3.98, 0.48, 0);                                               // Lavamanos Pedestal Universal Trébol

  // Baño Principal B-P (x = 6.08..8.48, z = 0.25..1.65)
  addWallTilePanel(wallsGroup, 6.08, 6.096, 0.02, WALL_H - 0.04, 0.25, 1.65, mats.bathWallTile); // Oeste ducha
  addWallTilePanel(wallsGroup, 6.08, 8.48, 0.02, WALL_H - 0.04, 0.25, 0.266, mats.bathWallTile); // Norte completo
  addWallTilePanel(wallsGroup, 8.464, 8.48, 0.02, WALL_H - 0.04, 0.25, 1.65, mats.bathWallTile); // Este
  addWallTilePanel(wallsGroup, 6.08, 7.76, 0.02, WALL_H - 0.04, 1.634, 1.65, mats.bathWallTile); // Sur hasta puerta
  addBox(furnitureGroup, 6.94, 7.02, 0.018, 0.095, 0.25, 1.65, mats.greyTile);                  // Sardinel ducha B-P
  addDetailedShowerX(furnitureGroup, 6.98, 0.26, 1.64, 6.10, 0.95, "W");                          // Mampara doble + regadera Oeste
  addDetailedToilet(furnitureGroup, 7.46, 0.56, 0);                                             // Inodoro Trébol blanco
  addCarraraVanity(furnitureGroup, 8.10, 0.48, 0.62, 0);                                        // Mármol Carrara + Ovalín Mimbel

  // =========================================================================
  // 6. COCINA Y LAVANDERÍA (MELAMINA BLANCA + GRANITO BLANCO SERENA + 30×60)
  // =========================================================================
  // Enchape cerámico blanco brillante 30x60 en muro Norte Cocina
  addWallTilePanel(wallsGroup, 4.69, 8.95, 0.88, 1.62, 2.77, 2.788, mats.bathWallTile);

  // Lavadora carga superior / frontal en esquina NW Lavandería (SIN mueble alto encima)
  addBox(furnitureGroup, 4.74, 5.36, 0.015, 0.88, 2.82, 3.40, mats.closetWhite);
  addBox(furnitureGroup, 4.78, 5.32, 0.88, 0.90, 2.86, 3.36, mats.inoxSatin); // Tapa superior lavadora
  addBox(furnitureGroup, 4.78, 5.32, 0.88, 0.94, 2.82, 2.94, mats.darkFrame); // Consola de control

  // Mostrador Norte Cocina: muebles bajos melamina blanca + Granito Blanco Serena + poza inox + encimera 4H + altos blancos
  addWhiteLowerCabinets(furnitureGroup, 5.42, 8.95, 2.78, 3.38, 0.015, 0.86, 6, 4, 0.20);
  // Tablero Granito Blanco Serena partido alrededor de cubeta inox (x = 5.76..6.24, z = 2.87..3.27)
  addBox(furnitureGroup, 5.40, 5.76, 0.86, 0.90, 2.77, 3.40, mats.granitoSerena);
  addBox(furnitureGroup, 6.24, 8.97, 0.86, 0.90, 2.77, 3.40, mats.granitoSerena);
  addBox(furnitureGroup, 5.76, 6.24, 0.86, 0.90, 2.77, 2.87, mats.granitoSerena);
  addBox(furnitureGroup, 5.76, 6.24, 0.86, 0.90, 3.27, 3.40, mats.granitoSerena);
  addLavaderoInox3D(furnitureGroup, 6.00, 3.07, 0.90, 0, 0.48, 0.40, 0.17);
  addEncimeraGas60(furnitureGroup, 7.12, 3.08, 0.90, 0);
  // Muebles altos melamina blanca 18 mm
  addWhiteUpperCabinets(furnitureGroup, 5.42, 6.82, 2.78, 3.12, 1.56, WALL_H - 0.035, 3);
  addWhiteUpperCabinets(furnitureGroup, 6.82, 7.42, 2.78, 3.12, 1.70, WALL_H - 0.035, 2); // Sobre campana
  addCampanaInox60(furnitureGroup, 7.12, 2.78, 1.56, 0);
  addWhiteUpperCabinets(furnitureGroup, 7.42, 8.95, 2.78, 3.12, 1.56, WALL_H - 0.035, 3);
  addBox(furnitureGroup, 5.45, 6.80, 1.545, 1.56, 2.80, 3.10, mats.warmLed);
  addBox(furnitureGroup, 7.44, 8.92, 1.545, 1.56, 2.80, 3.10, mats.warmLed);

  // Sur Lavandería/Cocina: Poza Trébol Amazonas blanco (esquina SW) + Refrigeradora (junto al ducto, SIN mueble alto encima)
  addLavarropaAmazonas3D(furnitureGroup, 5.04, 4.52, Math.PI);
  // Refrigeradora mirando al Norte (-Z)
  {
    const g = placeGroup(furnitureGroup, 6.48, 0.015, 4.46, Math.PI);
    const W = 0.74, H = 1.80, D = 0.64, bodyD = D - 0.055, doorT = 0.048, fz = D * 0.5 - doorT * 0.5;
    addPart(g, new THREE.BoxGeometry(W, H, bodyD), mats.steel, 0, H * 0.5, -0.027);
    const upH = H - 0.63, doorW = (W - 0.016) * 0.5;
    addPart(g, new THREE.BoxGeometry(doorW, upH, doorT), mats.inoxSatin, -(doorW * 0.5 + 0.008), 0.63 + upH * 0.5, fz);
    addPart(g, new THREE.BoxGeometry(doorW, upH, doorT), mats.inoxSatin,  (doorW * 0.5 + 0.008), 0.63 + upH * 0.5, fz);
    addPart(g, new THREE.BoxGeometry(W, 0.57, doorT), mats.inoxSatin, 0, 0.325, fz);
    for (const sx of [-0.045, 0.045]) {
      addPart(g, new THREE.CylinderGeometry(0.009, 0.009, 0.54, 10), mats.darkFrame, sx, 1.14, D * 0.5 + 0.018);
    }
    addPart(g, new THREE.CylinderGeometry(0.009, 0.009, W * 0.66, 10), mats.darkFrame, 0, 0.535, D * 0.5 + 0.018, 0, 0, Math.PI / 2);
  }

  // =========================================================================
  // 7. COMEDOR Y SALA (x = 7.40..12.97, z = 2.77..5.87)
  // =========================================================================
  const dtX = 8.48, dtZ = 4.65;
  {
    const dg = placeGroup(furnitureGroup, dtX, 0.015, dtZ, 0);
    addPart(dg, new THREE.BoxGeometry(0.92, 0.042, 0.92), mats.oakWood, 0, 0.748, 0);
    addPart(dg, new THREE.BoxGeometry(0.84, 0.024, 0.84), mats.walnutWood, 0, 0.716, 0);
    addPart(dg, new THREE.CylinderGeometry(0.11, 0.14, 0.69, 16), mats.walnutWood, 0, 0.36, 0);
    addPart(dg, new THREE.BoxGeometry(0.46, 0.032, 0.46), mats.walnutWood, 0, 0.016, 0);
    addPart(dg, new THREE.CylinderGeometry(0.13, 0.07, 0.06, 16), mats.terracotta, 0, 0.798, 0);
  }
  const chairs = [
    [dtX, dtZ - 0.62, Math.PI],
    [dtX, dtZ + 0.62, 0],
    [dtX - 0.62, dtZ, -Math.PI / 2],
    [dtX + 0.62, dtZ, Math.PI / 2],
  ];
  for (const [cx, cz, ry] of chairs) {
    addDetailedDiningChair(furnitureGroup, cx, cz, ry);
  }

  // Sala: Sofá en muro Norte mirando Sur, Mesa centro sobre alfombra, Poltrona Este y Mueble TV en muro Sur
  addDetailedSofa(furnitureGroup, 11.15, 3.25, 1.88, 0.82, Math.PI); // Espalda en Norte (z=2.77), mira al Sur
  addBox(furnitureGroup, 9.95, 12.60, 0.015, 0.024, 3.72, 5.42, mats.rug);
  addDetailedCoffeeTable(furnitureGroup, 11.08, 4.48, 0.44, 0.28, 0.36);
  addDetailedArmchair(furnitureGroup, 12.36, 4.48, Math.PI / 2); // Mira Oeste hacia mesa de centro
  addDetailedTVConsole(furnitureGroup, 11.15, 5.64, 1.46, Math.PI); // Espalda en Sur (z=5.87), mira Norte

  // =========================================================================
  // 8. DORMITORIOS (CAMAS ACOLCHADAS REALISTAS 3D — 1:1 PLANO 203)
  // =========================================================================
  // Dormitorio Principal (Queen 1.56 x 1.96 m, cabecera al Norte z=0.25, 2 veladores)
  addBox(furnitureGroup, 9.75, 12.35, 0.015, 0.024, 0.32, 2.38, mats.rug);
  addDetailedBed(furnitureGroup, 11.05, 1.32, 1.56, 1.96, Math.PI, "both");

  // Dormitorio 2 (cama 1.12 x 1.90 m, cabecera al Norte z=0.25, pegada al lado Oeste)
  addBox(furnitureGroup, 0.18, 1.98, 0.015, 0.024, 0.32, 2.35, mats.rug);
  addDetailedBed(furnitureGroup, 0.76, 1.26, 1.12, 1.90, Math.PI, "none");

  // Dormitorio 3 (cama 1.12 x 1.90 m, cabecera al Sur z=4.77, pegada al lado Oeste)
  addBox(furnitureGroup, 0.18, 1.98, 0.015, 0.024, 2.84, 4.68, mats.rug);
  addDetailedBed(furnitureGroup, 0.76, 3.78, 1.12, 1.90, 0, "none");

  // =========================================================================
  // 8B. ZÓCALOS OFICIALES MONTEROSSO (h = 10 cm, 1 mm fuera de muro, CERO cruces de puertas)
  // =========================================================================
  // Dormitorio 2 (Oeste bajo ventana, Norte, Sur hasta puerta abierta)
  addZocalo(wallsGroup, 0.151, 0.165, 0.25, 2.57, 0.10, mats.zocaloWood);
  addZocalo(wallsGroup, 0.151, 2.89, 0.251, 0.265, 0.10, mats.zocaloWood);
  addZocalo(wallsGroup, 0.151, 2.73, 2.555, 2.569, 0.10, mats.zocaloWood);
  addZocalo(wallsGroup, 2.89, 3.49, 1.751, 1.765, 0.10, mats.zocaloWood);
  // Dormitorio 3 (Oeste bajo ventana, Sur, Norte hasta puerta abierta)
  addZocalo(wallsGroup, 0.151, 0.165, 2.67, 4.77, 0.10, mats.zocaloWood);
  addZocalo(wallsGroup, 0.151, 2.89, 4.755, 4.769, 0.10, mats.zocaloWood);
  addZocalo(wallsGroup, 0.151, 2.73, 2.671, 2.685, 0.10, mats.zocaloWood);
  addZocalo(wallsGroup, 2.89, 3.49, 3.455, 3.469, 0.10, mats.zocaloWood);
  // Hallway & Vestíbulo Ingreso (CERO cruce de puertas)
  addZocalo(wallsGroup, 3.591, 3.605, 3.47, 4.92, 0.10, mats.zocaloWood);   // Cara Este muro Dorm 3 hacia pasadizo (después puerta P3)
  addZocalo(wallsGroup, 4.35, 6.08, 1.771, 1.785, 0.10, mats.zocaloWood);   // Cara Sur muro B-2 en pasadizo
  addZocalo(wallsGroup, 1.80, 3.59, 4.921, 4.935, 0.10, mats.zocaloWood);   // Cara Sur muro Dorm 3 en vestíbulo
  addZocalo(wallsGroup, 2.78, 12.97, 5.855, 5.869, 0.10, mats.zocaloWood);  // Sur continuo después de hoja puerta P1 hasta SE Sala
  addZocalo(wallsGroup, 4.575, 4.589, 2.67, 4.92, 0.10, mats.zocaloWood);   // Cara Oeste muro Cocina hacia corredor
  addZocalo(wallsGroup, 4.69, 7.05, 4.921, 4.935, 0.10, mats.zocaloWood);   // Cara Sur muro Cocina hacia vestíbulo/comedor
  addZocalo(wallsGroup, 7.051, 7.065, 4.82, 4.92, 0.10, mats.zocaloWood);   // Punta Este muro Cocina junto a refrigeradora
  // Suite + Dormitorio Principal
  addZocalo(wallsGroup, 6.08, 7.76, 1.771, 1.785, 0.10, mats.zocaloWood);   // Cara Sur B-P (antes puerta B-P)
  addZocalo(wallsGroup, 8.59, 9.19, 1.771, 1.785, 0.10, mats.zocaloWood);   // Remate Sur tabique clóset Oeste Dorm Principal
  addZocalo(wallsGroup, 9.19, 12.97, 0.251, 0.265, 0.10, mats.zocaloWood);  // Norte Dorm Principal (detrás cama)
  addZocalo(wallsGroup, 7.00, 12.97, 2.655, 2.669, 0.10, mats.zocaloWood);  // Sur espina en Dorm Principal (después puerta P2)
  addZocalo(wallsGroup, 12.955, 12.969, 1.48, 2.67, 0.10, mats.zocaloWood); // Este Dorm Principal bajo ventana V10
  // Sala - Comedor
  addZocalo(wallsGroup, 8.95, 12.97, 2.771, 2.785, 0.10, mats.zocaloWood);  // Norte Sala detrás sofá
  addZocalo(wallsGroup, 12.955, 12.969, 2.77, 5.87, 0.10, mats.zocaloWood); // Este Sala bajo ventana V12
  // Cocina lado Oeste libre
  addZocalo(wallsGroup, 4.691, 4.705, 3.40, 4.22, 0.10, mats.zocaloWood);   // Oeste Cocina entre lavadora y poza Amazonas

  // =========================================================================
  // 9. TECHO TRASLÚCIDO OPCIONAL (1ª PERSONA) & RÓTULOS DE AMBIENTES
  // =========================================================================
  addBox(roofGroup, 0.00, 5.09, WALL_H + 0.01, WALL_H + 0.09, 0.00, 4.92, mats.roofGlass);
  addBox(roofGroup, 5.09, 5.95, WALL_H + 0.01, WALL_H + 0.09, 0.60, 4.92, mats.roofGlass);
  addBox(roofGroup, 5.95, 13.12, WALL_H + 0.01, WALL_H + 0.09, 0.00, 6.02, mats.roofGlass);
  addBox(roofGroup, 1.80, 5.95, WALL_H + 0.01, WALL_H + 0.09, 4.92, 6.02, mats.roofGlass);
  addBox(roofGroup, 13.12, 13.72, WALL_H + 0.01, WALL_H + 0.09, 0.00, 1.48, mats.roofGlass);

  const roomLabels = [
    ["DORM. 2", "2.30 × 3.30 m", 1.80, 1.72, 1.45],
    ["DORM. 3", "2.05 × 2.60 m", 1.80, 1.72, 3.72],
    ["B-2", "1.40 × 2.35 m", 4.78, 1.58, 1.05],
    ["B-P", "1.40 × 2.40 m", 7.28, 1.58, 0.96],
    ["DORM. PRINCIPAL", "2.45 × 3.75 m", 11.10, 1.75, 1.45],
    ["COCINA - LAV.", "2.05 × 4.45 m", 6.80, 1.68, 3.85],
    ["SALA - COMEDOR", "3.10 × 3.80 m", 10.65, 1.78, 4.45],
  ];
  for (const [t, d, lx, ly, lz] of roomLabels) {
    const sp = makeRoomLabelSprite(THREE, t, d);
    sp.position.set(px(lx), ly, pz(lz));
    labelsGroup.add(sp);
  }

  root.add(level1Group);

  let mode = "full";
  let labelsEnabled = true;
  let riseActive = false;
  let riseElapsed = 0;
  const RISE_DURATION = 1.15;

  function easeOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - c, 3);
  }

  function playRiseAnimation() {
    riseActive = true;
    riseElapsed = 0;
    level1Group.scale.y = 0.015;
    syncLabelsVisibility();
  }

  function syncLabelsVisibility() {
    labelsGroup.visible = labelsEnabled && !riseActive;
  }

  function setMode(nextMode) {
    mode = nextMode || "full";
    riseActive = false;
    level1Group.scale.y = 1.0;
    if (mode === "full") {
      wallsGroup.scale.y = 1.0;
      furnitureGroup.visible = true;
    } else if (mode === "low") {
      wallsGroup.scale.y = 0.52;
      furnitureGroup.visible = true;
    } else if (mode === "walls") {
      wallsGroup.scale.y = 1.0;
      furnitureGroup.visible = false;
    }
    syncLabelsVisibility();
  }

  function updateAnimation(dt) {
    if (!riseActive) return;
    riseElapsed += dt;
    const p = easeOutCubic(riseElapsed / RISE_DURATION);
    level1Group.scale.y = 0.015 + 0.985 * p;
    if (riseElapsed >= RISE_DURATION) {
      riseActive = false;
      level1Group.scale.y = 1.0;
      syncLabelsVisibility();
    }
  }

  function setLabelsVisible(visible) {
    labelsEnabled = Boolean(visible);
    syncLabelsVisibility();
  }

  function setRoofVisible(visible) {
    roofGroup.visible = Boolean(visible);
  }

  syncLabelsVisibility();

  return {
    root,
    level1Group,
    wallsGroup,
    furnitureGroup,
    roofGroup,
    labelsGroup,
    setMode,
    getMode: () => mode,
    playRiseAnimation,
    updateAnimation,
    setLabelsVisible,
    setRoofVisible,
    dims: {
      width: 13.72,
      mainWidth: 13.72,
      length: 6.02,
      wallHeight: WALL_H,
      centerX: CX,
      centerZ: CZ,
    },
  };
}
