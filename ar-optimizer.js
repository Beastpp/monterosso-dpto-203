// ============================================================================
// AR OPTIMIZER + GYRO-FUSED SE(3) TRACKER + NATIVE WEBXR 6-DOF SLAM (ARCORE)
// DECAL PROYECTO MONTEROSSO
// ============================================================================

export const MINDAR_OPTIMAL_CONFIG = {
  filterMinCF: 0.0005,  // Suprime micro-vibración PnP antes del filtro SE(3)
  filterBeta: 85,       // Rampa rápida calibrada en ms para acompañar giros sin desfase
  warmupTolerance: 3,   // Anclaje rápido
  missTolerance: 8,     // Evita arrastrar pose congelada al apartar la cámara
  uiScanning: 'no',
  uiLoading: 'no',
};

function mergeGeometriesBatch(THREE, items) {
  let totalVerts = 0;
  const prepared = [];

  for (let i = 0; i < items.length; i++) {
    const { mesh, relMatrix } = items[i];
    const src = mesh.geometry;
    if (!src || !src.attributes || !src.attributes.position) continue;

    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(relMatrix);

    if (relMatrix.determinant() < 0) {
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let v = 0; v < pos.count; v += 3) {
        for (let k = 0; k < 3; k++) {
          const tmp = pos.array[(v + 1) * 3 + k];
          pos.array[(v + 1) * 3 + k] = pos.array[(v + 2) * 3 + k];
          pos.array[(v + 2) * 3 + k] = tmp;
        }
        if (uv) {
          for (let k = 0; k < 2; k++) {
            const tmp = uv.array[(v + 1) * 2 + k];
            uv.array[(v + 1) * 2 + k] = uv.array[(v + 2) * 2 + k];
            uv.array[(v + 2) * 2 + k] = tmp;
          }
        }
      }
      g.computeVertexNormals();
    } else if (!g.attributes.normal) {
      g.computeVertexNormals();
    }

    const count = g.attributes.position.count;
    if (count > 0) {
      prepared.push({ g, count });
      totalVerts += count;
    } else {
      g.dispose();
    }
  }

  if (totalVerts === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (let i = 0; i < prepared.length; i++) {
    const { g, count } = prepared[i];
    positions.set(g.attributes.position.array, offset * 3);
    if (g.attributes.normal) {
      normals.set(g.attributes.normal.array, offset * 3);
    }
    if (g.attributes.uv && g.attributes.uv.array.length >= count * 2) {
      uvs.set(g.attributes.uv.array.subarray(0, count * 2), offset * 2);
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Combina mallas estáticas por material dentro de cada grupo lógico (~20x menos draw calls).
 */
export function optimizeARModel(THREE, model) {
  if (!model || !model.root || model.__optimized) return { before: 0, after: 0 };
  model.__optimized = true;

  const containers = [
    model.wallsGroup,
    model.furnitureGroup,
    model.terraceGroup,
    model.level2Group,
    model.level1Group,
  ].filter(Boolean);

  const containerSet = new Set(containers);
  const protectedSet = new Set([
    model.root,
    model.roofGroup,
    ...containers,
    model.labelsGroup,
    model.labelsGroupN1,
    model.labelsGroupN2,
    model.labels1,
    model.labels2,
    model.guideLinesGroup,
  ].filter(Boolean));

  const prevVis = containers.map((c) => c.visible);
  containers.forEach((c) => { c.visible = true; });
  model.root.updateMatrixWorld(true);

  let meshesBefore = 0;
  let meshesAfter = 0;

  for (const container of containers) {
    const invContainer = container.matrixWorld.clone().invert();
    const byMat = new Map();
    const toRemove = [];

    const walk = (node) => {
      for (let i = 0; i < node.children.length; i++) {
        const ch = node.children[i];
        if (containerSet.has(ch) || protectedSet.has(ch)) continue;
        if (ch.isSprite || ch.isLine) continue;
        if (ch.isMesh && ch.geometry && ch.material && !Array.isArray(ch.material)) {
          meshesBefore++;
          const relMatrix = invContainer.clone().multiply(ch.matrixWorld);
          let list = byMat.get(ch.material);
          if (!list) { list = []; byMat.set(ch.material, list); }
          list.push({ mesh: ch, relMatrix });
          toRemove.push(ch);
        } else if (ch.children && ch.children.length > 0) {
          walk(ch);
        }
      }
    };
    walk(container);

    for (const [mat, list] of byMat.entries()) {
      if (list.length === 1) {
        list[0].mesh.frustumCulled = false;
        const idx = toRemove.indexOf(list[0].mesh);
        if (idx !== -1) toRemove.splice(idx, 1);
        meshesAfter++;
        continue;
      }
      const mergedGeo = mergeGeometriesBatch(THREE, list);
      if (!mergedGeo) continue;
      const batchedMesh = new THREE.Mesh(mergedGeo, mat);
      batchedMesh.name = 'Batched_' + (mat.name || meshesAfter);
      batchedMesh.frustumCulled = false;
      batchedMesh.matrixAutoUpdate = false;
      batchedMesh.updateMatrix();
      container.add(batchedMesh);
      meshesAfter++;
    }

    for (let i = 0; i < toRemove.length; i++) {
      const m = toRemove[i];
      if (m.parent) m.parent.remove(m);
      if (m.geometry) m.geometry.dispose();
    }

    const pruneEmpty = (node) => {
      for (let i = node.children.length - 1; i >= 0; i--) {
        const ch = node.children[i];
        if (protectedSet.has(ch) || ch.isMesh || ch.isSprite || ch.isLine) continue;
        pruneEmpty(ch);
        if (ch.children.length === 0) node.remove(ch);
      }
    };
    pruneEmpty(container);
  }

  containers.forEach((c, idx) => { c.visible = prevVis[idx]; });
  model.root.updateMatrixWorld(true);
  return { before: meshesBefore, after: meshesAfter };
}

/**
 * Filtro adaptativo SE(3) fusionado con Giroscopio del celular (DeviceMotion).
 * - Cuando el giroscopio detecta mano quieta: bloquea ruido PnP de MindAR (cero temblor).
 * - Cuando el giroscopio detecta movimiento real: abre el filtro 1:1 sin retraso.
 */
export function createAdaptivePoseTracker(THREE) {
  const rawPos = new THREE.Vector3();
  const rawQuat = new THREE.Quaternion();
  const rawScale = new THREE.Vector3();

  const filtPos = new THREE.Vector3();
  const filtQuat = new THREE.Quaternion();
  const filtScale = new THREE.Vector3(1, 1, 1);

  let synced = false;
  let spikeCount = 0;
  let gyroActive = false;
  let gyroMagDeg = 0; // grados/seg de rotación real del teléfono
  let accelMag = 0;   // m/s² de traslación real del teléfono

  const onMotion = (e) => {
    const r = e.rotationRate;
    if (r && (r.alpha != null || r.beta != null || r.gamma != null)) {
      gyroActive = true;
      const g = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0);
      gyroMagDeg = gyroMagDeg * 0.65 + g * 0.35;
    }
    const a = e.acceleration;
    if (a && (a.x != null || a.y != null || a.z != null)) {
      const am = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
      accelMag = accelMag * 0.7 + am * 0.3;
    }
  };
  try {
    window.addEventListener('devicemotion', onMotion, { passive: true });
  } catch (_) {}

  return {
    reset() {
      synced = false;
      spikeCount = 0;
    },
    isSynced() {
      return synced;
    },
    dispose() {
      try { window.removeEventListener('devicemotion', onMotion); } catch (_) {}
    },
    update(anchorGroup, targetGroup, dt = 0.016) {
      anchorGroup.updateMatrixWorld(true);
      anchorGroup.matrixWorld.decompose(rawPos, rawQuat, rawScale);

      if (
        !Number.isFinite(rawPos.x) ||
        !Number.isFinite(rawPos.y) ||
        !Number.isFinite(rawPos.z) ||
        !Number.isFinite(rawScale.x) ||
        rawScale.x <= 1e-5
      ) {
        return false;
      }

      if (!synced) {
        filtPos.copy(rawPos);
        filtQuat.copy(rawQuat);
        filtScale.copy(rawScale);
        targetGroup.position.copy(filtPos);
        targetGroup.quaternion.copy(filtQuat);
        targetGroup.scale.copy(filtScale);
        synced = true;
        spikeCount = 0;
        return true;
      }

      const depth = Math.max(0.35, filtPos.length());
      const dPos = rawPos.distanceTo(filtPos) / depth;
      const dRot = filtQuat.angleTo(rawQuat); // rad

      // Rechazar picos ópticos bruscos de 1-2 frames
      if ((dPos > 0.36 || dRot > 0.65) && spikeCount < 2) {
        spikeCount++;
        return true;
      }
      spikeCount = 0;

      // Combinar evidencia visual (con umbral anti-ruido PnP: 1.2% pos / 1.7° rot) + Giroscopio real
      const visualMotion = Math.max(dPos / 0.012, dRot / 0.030);
      const imuMotion = gyroActive ? Math.max(gyroMagDeg / 14.0, accelMag / 0.65) : visualMotion;
      const isPhoneStill = gyroActive
        ? (gyroMagDeg < 7.5 && accelMag < 0.35 && dPos < 0.035 && dRot < 0.065)
        : (visualMotion < 0.95);

      let alphaPos, alphaRot, alphaScale;
      if (isPhoneStill) {
        // Celular quieto: amortiguación ultra-fuerte para matar el temblor PnP de MindAR
        alphaPos = 0.035;
        alphaRot = 0.025;
        alphaScale = 0.025;
      } else {
        // Movimiento real del usuario: rampa inmediata hasta 1.0 (sincronía exacta con la hoja)
        const combined = Math.max(visualMotion, imuMotion);
        const t = Math.min(1, Math.max(0, (combined - 0.8) / 2.8));
        const s = t * t * (3 - 2 * t);
        alphaPos = 0.18 + 0.82 * s;
        alphaRot = 0.14 + 0.86 * s;
        alphaScale = 0.12 + 0.78 * s;
      }

      filtPos.lerp(rawPos, alphaPos);
      filtQuat.slerp(rawQuat, alphaRot);
      filtScale.lerp(rawScale, alphaScale);

      targetGroup.position.copy(filtPos);
      targetGroup.quaternion.copy(filtQuat);
      targetGroup.scale.copy(filtScale);
      return true;
    },
  };
}

/**
 * Optimiza WebGLRenderer para móviles.
 */
export function tuneRendererForMobile(THREE, renderer, isLiveAR = false) {
  if (!renderer) return;
  const maxDpr = isLiveAR ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (renderer.shadowMap) renderer.shadowMap.enabled = false;
}

/**
 * Gestos táctiles fluidos en modo "Fijar" (MindAR) o sobre modelo colocado (WebXR):
 * - 1 dedo horizontal: rotar 360°
 * - 1 dedo vertical: inclinar vista (si enableTilt = true)
 * - 2 dedos (pellizco): zoom suave
 */
export function bindARInspectGestures(viewportEl, getState) {
  const pointers = new Map();
  let lastPinchDist = 0;
  let lastSingleX = 0;
  let lastSingleY = 0;
  let zoomFactor = 1.0;
  let tiltOffset = 0.0;

  const applyTransform = () => {
    const st = getState();
    if (!st || !st.arModel || !st.arHolder) return;
    st.arModel.root.scale.setScalar(zoomFactor);
    st.arHolder.rotation.x = Math.PI / 2 + tiltOffset;
  };

  viewportEl.addEventListener('pointerdown', (e) => {
    const st = getState();
    if (!st || !st.frozen) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      lastSingleX = e.clientX;
      lastSingleY = e.clientY;
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  window.addEventListener('pointermove', (e) => {
    const st = getState();
    if (!st || !st.frozen || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && st.arModel && st.arHolder) {
      const dx = e.clientX - lastSingleX;
      const dy = e.clientY - lastSingleY;
      lastSingleX = e.clientX;
      lastSingleY = e.clientY;
      st.arModel.root.rotation.y += dx * 0.0085;
      tiltOffset = Math.max(-0.45, Math.min(0.55, tiltOffset + dy * 0.0045));
      applyTransform();
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 10 && dist > 10) {
        zoomFactor = Math.max(0.65, Math.min(2.4, zoomFactor * (dist / lastPinchDist)));
        applyTransform();
      }
      lastPinchDist = dist;
    }
  });

  const endPtr = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const pt = [...pointers.values()][0];
      lastSingleX = pt.x;
      lastSingleY = pt.y;
    }
    if (pointers.size < 2) lastPinchDist = 0;
  };
  window.addEventListener('pointerup', endPtr);
  window.addEventListener('pointercancel', endPtr);

  return {
    reset() {
      zoomFactor = 1.0;
      tiltOffset = 0.0;
      const st = getState();
      if (st?.arModel) {
        st.arModel.root.rotation.y = 0;
        st.arModel.root.scale.setScalar(1.0);
      }
      if (st?.arHolder) {
        st.arHolder.rotation.set(Math.PI / 2, 0, 0);
      }
    },
  };
}

/**
 * ============================================================================
 * MODO AR ULTRA-ESTABLE 6-DOF SLAM (WebXR ARCore nativo en Android Chrome)
 * Exacta estabilidad de maqueta arquitectónica clavada a la mesa/hoja (0% temblor).
 * ============================================================================
 */
export async function isWebXRARSupported() {
  try {
    if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') return false;
    return await navigator.xr.isSessionSupported('immersive-ar');
  } catch (_) {
    return false;
  }
}

export async function startWebXRTabletopAR({
  THREE,
  container,
  createModelFn,
  addLightsFn,
  applyStateFn,
  unitName,
  onBanner,
  onToast,
  onEnd,
}) {
  const supported = await isWebXRARSupported();
  if (!supported) {
    throw new Error('WebXR ARCore no disponible en este navegador.');
  }

  const sessionInit = {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay', 'local-floor'],
    domOverlay: { root: document.body },
  };
  const session = await navigator.xr.requestSession('immersive-ar', sessionInit);

  // Hacer transparente html/body para que se vea la cámara real de ARCore
  const prevHtmlBg = document.documentElement.style.background;
  const prevBodyBg = document.body.style.background;
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  container.hidden = false;
  container.innerHTML = '';
  container.style.background = 'transparent';

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  tuneRendererForMobile(THREE, renderer, true);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.02, 40);
  addLightsFn(scene);

  // Retícula dorada de anclaje en la mesa / hoja
  const reticleGeo = new THREE.RingGeometry(0.06, 0.085, 36).rotateX(-Math.PI / 2);
  const reticleMat = new THREE.MeshBasicMaterial({ color: 0xe2b659, side: THREE.DoubleSide });
  const reticle = new THREE.Mesh(reticleGeo, reticleMat);
  const reticleDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.016, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x14b8a6, side: THREE.DoubleSide })
  );
  reticle.add(reticleDot);
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  // Maqueta 3D optimizada (~20x menos draw calls)
  const model = createModelFn(THREE);
  optimizeARModel(THREE, model);
  applyStateFn(model);

  const worldAnchor = new THREE.Group();
  worldAnchor.visible = false;
  const baseScale = 0.028; // ~40 cm reales sobre mesa/hoja A4 (escalable con pellizco)
  let scaleMult = 1.0;
  model.root.position.y = 0.145;
  model.root.scale.setScalar(baseScale);
  worldAnchor.add(model.root);
  scene.add(worldAnchor);

  let placed = false;
  let hitTestSource = null;
  let hitTestRequested = false;

  const placeAtReticle = () => {
    if (!reticle.visible) return;
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    reticle.matrix.decompose(p, q, s);
    worldAnchor.position.copy(p);
    // Mantener la maqueta 100% horizontal nivelada con la mesa (solo yaw hacia cámara)
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const yaw = Math.atan2(camPos.x - p.x, camPos.z - p.z);
    worldAnchor.rotation.set(0, yaw, 0);
    worldAnchor.visible = true;
    reticle.visible = false;
    placed = true;
    if (typeof model.playRiseAnimation === 'function') model.playRiseAnimation();
    onBanner?.(`${unitName} anclado 6-DOF · Camina alrededor o arrastra para rotar / 2 dedos zoom`, true);
    onToast?.('Maqueta anclada 6-DOF · 0% temblor');
  };

  // Tocar en el viewport coloca la maqueta; luego 1 dedo rota y 2 dedos hacen zoom
  const pointers = new Map();
  let lastX = 0;
  let lastPinch = 0;
  let moved = false;

  const onDown = (e) => {
    if (e.target.closest('button, a, .hud-dock, .hud-top, .modal-backdrop')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pointers.size === 1) lastX = e.clientX;
    else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };
  const onMove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!placed) return;
    if (pointers.size === 1) {
      const dx = e.clientX - lastX;
      if (Math.abs(dx) > 3) moved = true;
      lastX = e.clientX;
      model.root.rotation.y += dx * 0.009;
    } else if (pointers.size === 2) {
      moved = true;
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinch > 10 && d > 10) {
        scaleMult = Math.max(0.45, Math.min(3.0, scaleMult * (d / lastPinch)));
        model.root.scale.setScalar(baseScale * scaleMult);
      }
      lastPinch = d;
    }
  };
  const onUp = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const wasSingleTap = pointers.size === 1 && !moved;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (wasSingleTap && !placed && reticle.visible) {
      placeAtReticle();
    }
  };

  window.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  onBanner?.('Apunta a tu mesa o a la hoja A4 y toca el círculo dorado para anclar...', false);

  await renderer.xr.setSession(session);
  const clk = new THREE.Clock();

  const cleanup = () => {
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    renderer.setAnimationLoop(null);
    renderer.dispose();
    container.innerHTML = '';
    container.style.background = '#000';
    container.hidden = true;
    document.documentElement.style.background = prevHtmlBg;
    document.body.style.background = prevBodyBg;
    onEnd?.();
  };

  session.addEventListener('end', cleanup);

  renderer.setAnimationLoop((timestamp, frame) => {
    const dt = Math.min(0.05, clk.getDelta());
    if (frame && !placed) {
      const refSpace = renderer.xr.getReferenceSpace();
      const xrSession = renderer.xr.getSession();
      if (!hitTestRequested && xrSession) {
        hitTestRequested = true;
        xrSession.requestReferenceSpace('viewer').then((viewerSpace) => {
          xrSession.requestHitTestSource({ space: viewerSpace }).then((src) => {
            hitTestSource = src;
          }).catch(() => {});
        }).catch(() => {});
      }
      if (hitTestSource && refSpace) {
        const hits = frame.getHitTestResults(hitTestSource);
        if (hits.length > 0) {
          const pose = hits[0].getPose(refSpace);
          if (pose) {
            reticle.visible = true;
            reticle.matrix.fromArray(pose.transform.matrix);
          }
        } else {
          reticle.visible = false;
        }
      }
    }
    model.updateAnimation(dt);
    renderer.render(scene, camera);
  });

  return {
    model,
    session,
    relocate() {
      placed = false;
      worldAnchor.visible = false;
      reticle.visible = false;
      onBanner?.('Apunta a la mesa o hoja A4 y toca el círculo dorado para reubicar...', false);
      onToast?.('Toca sobre la mesa/hoja para anclar');
    },
    async stop() {
      try { await session.end(); } catch (_) { cleanup(); }
    },
  };
}

/**
 * Precarga en segundo plano el target .mind para apertura AR instantánea.
 */
export function preloadARAssets(mindTargetUrl) {
  const run = () => {
    if (mindTargetUrl) fetch(mindTargetUrl, { cache: 'force-cache' }).catch(() => {});
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 1500 });
  } else {
    setTimeout(run, 400);
  }
}

/**
 * Aplica reflexión ambiental PMREM (RoomEnvironment) para realismo en cerámica, madera y vidrio.
 */
export function enableRoomEnvironment(THREE, RoomEnvironment, renderer, scene, model, envIntensity = 0.55) {
  if (RoomEnvironment && renderer && scene && !scene.environment) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch (_) {}
  }
  if (model && model.root) {
    model.root.traverse((o) => {
      if (o.isMesh && o.material && !o.material.transparent && !o.material.isMeshBasicMaterial) {
        o.material.envMapIntensity = envIntensity;
        o.material.needsUpdate = true;
      }
    });
  }
}

/**
 * Calcula vector direccional del sol real de Proyecto MIAMI (Surco, Lima):
 * Lat -12.1252° S, Lon -76.9795° W, UTC-5, Norte Real = 44° NE respecto a -Z local.
 */
function computeMiamiSunVector(month = 11, hourFloat = 12.25, radius = 26) {
  const m = Math.max(1, Math.min(12, Math.round(Number(month) || 11)));
  const hr = Math.max(0, Math.min(24, Number(hourFloat) ?? 12.25));
  const latRad = (-12.1252 * Math.PI) / 180;
  const lonDeg = -76.9795;
  const dayOfYear = Math.round((m - 0.5) * 30.44);
  const declDeg = 23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const declRad = (declDeg * Math.PI) / 180;
  const bRad = ((2 * Math.PI) / 364) * (dayOfYear - 81);
  const eotMin = 9.87 * Math.sin(2 * bRad) - 7.53 * Math.cos(bRad) - 1.5 * Math.sin(bRad);
  const solarHr = hr + ((4 * (lonDeg - (-75.0)) + eotMin) / 60);
  const haRad = ((solarHr - 12) * 15 * Math.PI) / 180;
  const sinEl = Math.max(-1, Math.min(1,
    Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad)
  ));
  const elRadRaw = Math.asin(sinEl);
  const cosEl = Math.max(Math.cos(elRadRaw), 1e-4);
  const cosAz = Math.max(-1, Math.min(1,
    (Math.sin(declRad) - Math.sin(latRad) * sinEl) / (Math.cos(latRad) * cosEl)
  ));
  let azimuthDeg = (Math.acos(cosAz) * 180) / Math.PI;
  if (Math.sin(haRad) > 0) azimuthDeg = 360 - azimuthDeg;

  // Elevación acotada [18°, 32°] para entrada oblicua realista solo por ventanas y terrazas abiertas
  const clampedDeg = Math.max(18, Math.min(32, (elRadRaw * 180) / Math.PI));
  const elRad = (clampedDeg * Math.PI) / 180;
  const theta = ((azimuthDeg + 44) * Math.PI) / 180;
  return {
    x: +(radius * Math.cos(elRad) * Math.sin(theta)).toFixed(3),
    y: +(radius * Math.sin(elRad)).toFixed(3),
    z: +(radius * Math.cos(elRad) * (-Math.cos(theta))).toFixed(3),
    azimuthDeg: +azimuthDeg.toFixed(1),
    elevationDeg: +clampedDeg.toFixed(1),
  };
}

/**
 * Showroom Cinemático en tiempo real para Modo 3D ("Sin Papel"):
 * - Muros 100% sólidos y opacos siempre
 * - Techo invisible bloqueador (ShadowRoofCaster): evita sombras solares cenitales dentro de zonas techadas
 * - Rayos solares geoposicionados (Lat -12.1252°, Norte 44° NE) entrando solo por ventanas y terrazas abiertas
 * - Tone mapping ACESFilmic + rebote cálido interior + RoomEnvironment PMREM
 * - Fondo de estudio degradado beige cálido a negro obsidiana
 */
export function enableCinematicShowroom({
  THREE,
  RoomEnvironment,
  renderer,
  scene,
  model,
  sheetMesh = null,
  aoMaps = [],
  solarConfig = null,
}) {
  if (!renderer || !scene) return;

  if (THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }
  renderer.toneMappingExposure = 1.00;
  if (renderer.shadowMap) {
    renderer.shadowMap.enabled = true;
    if (THREE.PCFSoftShadowMap) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  // 1) Cúpula de estudio degradada (horizonte cálido arriba -> obsidiana abajo)
  const prevDome = scene.getObjectByName('StudioSkyDome');
  if (prevDome) scene.remove(prevDome);
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.00, '#dfd4bf');
    grad.addColorStop(0.32, '#bfb19a');
    grad.addColorStop(0.42, '#8b7e6b');
    grad.addColorStop(0.50, '#363029');
    grad.addColorStop(0.58, '#08090c');
    grad.addColorStop(1.00, '#040507');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);
    const skyTex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(41, 32, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    dome.name = 'StudioSkyDome';
    dome.renderOrder = -10;
    scene.add(dome);
  }

  // 2) Esquema lumínico: interior brillante uniforme bajo techo + sol geoposicionado solo por ventanas y terrazas
  for (let i = scene.children.length - 1; i >= 0; i--) {
    const ch = scene.children[i];
    if (ch && ch.isLight) scene.remove(ch);
  }
  const hemi = new THREE.HemisphereLight(0xfffaf2, 0x9c9388, 1.32);
  scene.add(hemi);

  const windowSun = solarConfig?.windowSun !== false;
  let sx = 11.5, sy = 10.5, sz = 9.0;
  if (Array.isArray(solarConfig?.sunPos) && solarConfig.sunPos.length === 3) {
    [sx, sy, sz] = solarConfig.sunPos;
  } else if (solarConfig && (solarConfig.month != null || solarConfig.hour != null)) {
    const vec = computeMiamiSunVector(solarConfig.month ?? 11, solarConfig.hour ?? 10.0, 26);
    sx = vec.x; sy = vec.y; sz = vec.z;
  }

  const sunIntensity = !windowSun ? 0.25 : (typeof solarConfig?.intensity === 'number' ? solarConfig.intensity : 0.88);
  const sun = new THREE.DirectionalLight(0xfff0d4, sunIntensity);
  sun.position.set(sx, sy, sz);
  sun.castShadow = windowSun && (solarConfig?.castShadow !== false);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1.0;
  sun.shadow.camera.far = 52.0;
  sun.shadow.camera.left = -12.5;
  sun.shadow.camera.right = 12.5;
  sun.shadow.camera.top = 12.5;
  sun.shadow.camera.bottom = -12.5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = 4.5;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0xeef4ff, 0.42);
  rim.position.set(-sx, 10.0, -sz);
  rim.castShadow = false;
  scene.add(rim);

  // 2b) Techo invisible bloqueador de sombras solares sobre áreas techadas (terrazas quedan 100% libres)
  const isDuplex = Boolean((model && model.level1Group && model.level2Group) || solarConfig?.duplexNoN1Shadow);
  const isDescendantOf = (node, ancestor) => {
    if (!ancestor) return false;
    let cur = node;
    while (cur) {
      if (cur === ancestor) return true;
      cur = cur.parent;
    }
    return false;
  };

  let shadowRoof = null;
  if (model && model.roofGroup && model.roofGroup.parent) {
    const roofParent = model.roofGroup.parent;
    const prevCaster = roofParent.getObjectByName('ShadowRoofCaster');
    if (prevCaster) roofParent.remove(prevCaster);
    if (windowSun && (solarConfig?.castShadow !== false)) {
      shadowRoof = new THREE.Group();
      shadowRoof.name = 'ShadowRoofCaster';
      shadowRoof.position.copy(model.roofGroup.position);
      shadowRoof.position.y -= 0.02;
      const casterMat = new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      model.roofGroup.updateWorldMatrix(true, true);
      model.roofGroup.traverse((o) => {
        if (o.isMesh && o.geometry) {
          const clone = new THREE.Mesh(o.geometry, casterMat);
          clone.position.copy(o.position);
          clone.rotation.copy(o.rotation);
          clone.scale.copy(o.scale);
          clone.castShadow = true;
          clone.receiveShadow = false;
          shadowRoof.add(clone);

          // En dúplex: sellar volumen vertical bajo área techada N2 para evitar rayos solares oblicuos dentro de salas/baños N2
          if (isDuplex) {
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const bb = o.geometry.boundingBox;
            if (bb) {
              const rx0 = bb.min.x * o.scale.x + o.position.x;
              const rx1 = bb.max.x * o.scale.x + o.position.x;
              const rz0 = bb.min.z * o.scale.z + o.position.z;
              const rz1 = bb.max.z * o.scale.z + o.position.z;
              const rw = Math.max(0.10, (rx1 - rx0) - 0.08);
              const rd = Math.max(0.10, (rz1 - rz0) - 0.08);
              const topY = bb.max.y * o.scale.y + o.position.y;
              const botY = 0.04;
              if (topY > botY + 0.1) {
                const enc = new THREE.Mesh(new THREE.BoxGeometry(rw, topY - botY, rd), casterMat);
                enc.position.set((rx0 + rx1) * 0.5, (botY + topY) * 0.5, (rz0 + rz1) * 0.5);
                enc.castShadow = true;
                enc.receiveShadow = false;
                shadowRoof.add(enc);
              }
            }
          }
        }
      });
      roofParent.add(shadowRoof);
    }
  }

  // 3) Reflejos PMREM + sombras selectivas (En dúplex: CERO sombra solar en Nivel 1 y área techada N2; sol solo en área libre N2)
  enableRoomEnvironment(THREE, RoomEnvironment, renderer, scene, model, 0.50);
  if (model && model.root) {
    model.root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (shadowRoof && (o === shadowRoof || o.parent === shadowRoof)) {
        o.castShadow = true;
        o.receiveShadow = false;
        return;
      }
      if (isDuplex && isDescendantOf(o, model.level1Group)) {
        o.castShadow = false;
        o.receiveShadow = false;
        return;
      }
      if (o.material.transparent || o.material.isMeshBasicMaterial || (o.name && o.name.includes('AO_'))) {
        o.castShadow = false;
        o.receiveShadow = false;
      } else {
        o.receiveShadow = true;
        o.castShadow = (o.material.roughness == null || o.material.roughness < 0.95);
      }
    });
  }
  if (sheetMesh) sheetMesh.receiveShadow = !isDuplex;

  // 4) Overlays opcionales de luz global / AO horneada en Blender Cycles
  if (model && Array.isArray(aoMaps)) {
    for (const cfg of aoMaps) {
      const targetGrp = cfg.targetGroup || model.furnitureGroup || model.root;
      if (!targetGrp || targetGrp.getObjectByName(cfg.name)) continue;
      const aoMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: cfg.opacity ?? 0.50,
        blending: THREE.MultiplyBlending,
        depthWrite: false,
      });
      const aoMesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.depth), aoMat);
      aoMesh.name = cfg.name;
      aoMesh.rotation.x = -Math.PI / 2;
      aoMesh.position.set(cfg.x ?? 0, cfg.y ?? 0.0208, cfg.z ?? 0);
      aoMesh.visible = false;
      aoMesh.castShadow = false;
      aoMesh.receiveShadow = false;
      targetGrp.add(aoMesh);
      new THREE.TextureLoader().load(cfg.url, (tex) => {
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        aoMat.map = tex;
        aoMat.needsUpdate = true;
        aoMesh.visible = true;
      });
    }
  }
}

/**
 * Modo Vista en Primera Persona ("Sin Papel" Preview):
 * - W/S/A/D (o Flechas): recorrer horizontalmente a nivel de mirada
 * - Q: subir altura de la vista | E: bajar altura de la vista hasta nivel del piso
 * - Scroll mouse: Zoom Out hasta vista aérea completa del plano / Zoom In a nivel persona
 * - Arrastrar mouse / dedo: mirar alrededor | ESC: volver a vista orbital
 */
export function createFirstPersonController(THREE, camera, controls, domElement, opts = {}) {
  const startPos = opts.startPos || [0, 1.62, 0];
  const lookTarget = opts.lookTarget || [0, 1.18, -2.0];
  const eyeHeight = startPos[1];
  const minY = typeof opts.minY === 'number' ? opts.minY : 0.14;
  const maxY = typeof opts.maxY === 'number' ? opts.maxY : 6.80;
  const moveSpeed = typeof opts.moveSpeed === 'number' ? opts.moveSpeed : 2.7;
  const vertSpeed = typeof opts.vertSpeed === 'number' ? opts.vertSpeed : 1.75;
  const defaultFov = typeof opts.defaultFov === 'number' ? opts.defaultFov : 58;
  const overviewFov = typeof opts.overviewFov === 'number' ? opts.overviewFov : 48;
  const overviewPitch = -1.555;
  const onToggle = typeof opts.onToggle === 'function' ? opts.onToggle : null;
  const onToast = typeof opts.onToast === 'function' ? opts.onToast : null;
  const modelRef = opts.model || null;
  const sceneRef = opts.scene || null;
  const ceilingConfig = opts.ceilingConfig || null;

  let active = false;
  let yaw = 0;
  let pitch = 0;
  const basePos = new THREE.Vector3(startPos[0], startPos[1], startPos[2]);
  let basePitch = 0;
  let defaultEyePitch = 0;
  let initialYaw = 0;
  let zoomT = 0;
  let targetZoomT = 0;
  const overviewPos = new THREE.Vector3(0, 14, 0);
  let lastOverviewAspect = 0;
  let fpCeilingsShown = true;
  let savedOrbit = null;
  let prevRoofVis = false;
  let prevRoofY = 0;
  let savedRoofStates = [];
  let savedCasterVis = null;
  let savedLabelStates = [];
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f1,
    emissive: 0xf4f1eb,
    emissiveIntensity: 0.28,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const fpLight = new THREE.PointLight(0xfff5e6, 1.35, 16, 1.2);
  const keys = Object.create(null);

  // Cielorraso N1 (dúplex) y luminarias LED empotradas MIAMI para vista 1ª Persona
  let n1CeilingGroup = null;
  let ledsN1Group = null;
  let ledsN2Group = null;

  function buildLedFixtureGroup(leds, yPos, groupName) {
    if (!Array.isArray(leds) || leds.length === 0) return null;
    const grp = new THREE.Group();
    grp.name = groupName;
    grp.visible = false;

    const bezelMat = new THREE.MeshStandardMaterial({ color: 0xe6e4e0, roughness: 0.45, metalness: 0.15 });
    const lensWarmMat = new THREE.MeshBasicMaterial({ color: 0xfff6e3 });
    const lensNeutralMat = new THREE.MeshBasicMaterial({ color: 0xf4faff });
    const haloWarmMat = new THREE.MeshBasicMaterial({
      color: 0xffe8b8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
    });
    const haloNeutralMat = new THREE.MeshBasicMaterial({
      color: 0xdff0ff, transparent: true, opacity: 0.20, depthWrite: false, side: THREE.DoubleSide,
    });

    const bezelGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.012, 20);
    const lensGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.015, 20);
    const haloGeo = new THREE.CircleGeometry(0.16, 20);

    for (const item of leds) {
      const lx = item.x ?? 0;
      const lz = item.z ?? 0;
      const scaleR = (item.r || 0.095) / 0.095;
      const isWarm = item.temp !== 'neutral';

      const bezel = new THREE.Mesh(bezelGeo, bezelMat);
      bezel.position.set(lx, yPos, lz);
      bezel.scale.set(scaleR, 1, scaleR);
      bezel.castShadow = false;
      bezel.receiveShadow = false;
      grp.add(bezel);

      const lens = new THREE.Mesh(lensGeo, isWarm ? lensWarmMat : lensNeutralMat);
      lens.position.set(lx, yPos - 0.002, lz);
      lens.scale.set(scaleR, 1, scaleR);
      lens.castShadow = false;
      lens.receiveShadow = false;
      grp.add(lens);

      const halo = new THREE.Mesh(haloGeo, isWarm ? haloWarmMat : haloNeutralMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(lx, yPos - 0.011, lz);
      halo.scale.set(scaleR, scaleR, 1);
      halo.castShadow = false;
      halo.receiveShadow = false;
      grp.add(halo);
    }
    return grp;
  }

  if (ceilingConfig && modelRef) {
    const wallH = typeof ceilingConfig.wallH === 'number' ? ceilingConfig.wallH : 2.49;
    const ledY = wallH - 0.024;
    const n1Parent = modelRef.level1Group || modelRef.root;

    if (n1Parent && Array.isArray(ceilingConfig.n1Slabs) && ceilingConfig.n1Slabs.length > 0) {
      const prevN1Ceil = n1Parent.getObjectByName('FirstPersonCeilingN1');
      if (prevN1Ceil) n1Parent.remove(prevN1Ceil);
      n1CeilingGroup = new THREE.Group();
      n1CeilingGroup.name = 'FirstPersonCeilingN1';
      n1CeilingGroup.visible = false;
      for (const s of ceilingConfig.n1Slabs) {
        const [x0, x1, z0, z1] = s;
        const w = Math.max(0.05, x1 - x0);
        const d = Math.max(0.05, z1 - z0);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), ceilingMat);
        slab.position.set((x0 + x1) * 0.5, wallH - 0.005, (z0 + z1) * 0.5);
        slab.castShadow = false;
        slab.receiveShadow = false;
        n1CeilingGroup.add(slab);
      }
      n1Parent.add(n1CeilingGroup);
    }

    if (n1Parent && Array.isArray(ceilingConfig.ledsN1)) {
      const prevL1 = n1Parent.getObjectByName('FirstPersonLEDsN1');
      if (prevL1) n1Parent.remove(prevL1);
      ledsN1Group = buildLedFixtureGroup(ceilingConfig.ledsN1, ledY, 'FirstPersonLEDsN1');
      if (ledsN1Group) n1Parent.add(ledsN1Group);
    }

    if (modelRef.level2Group && Array.isArray(ceilingConfig.ledsN2)) {
      const prevL2 = modelRef.level2Group.getObjectByName('FirstPersonLEDsN2');
      if (prevL2) modelRef.level2Group.remove(prevL2);
      ledsN2Group = buildLedFixtureGroup(ceilingConfig.ledsN2, ledY, 'FirstPersonLEDsN2');
      if (ledsN2Group) modelRef.level2Group.add(ledsN2Group);
    }
  }

  let btnEl = null;
  let hintEl = null;
  let heightEl = null;
  let zoomEl = null;

  function syncZoomReadout() {
    if (!zoomEl) return;
    if (zoomT < 0.08) zoomEl.textContent = 'Vista: Persona';
    else if (zoomT >= 0.88) zoomEl.textContent = 'Vista: Plano Superior';
    else zoomEl.textContent = `Vista: ${Math.round(zoomT * 100)}% Aérea`;
  }

  function setFpCeilingsVisible(show) {
    if (show === fpCeilingsShown) return;
    fpCeilingsShown = show;
    if (modelRef && modelRef.roofGroup) modelRef.roofGroup.visible = show;
    if (n1CeilingGroup) n1CeilingGroup.visible = show;
    if (ledsN1Group) ledsN1Group.visible = show;
    if (ledsN2Group) ledsN2Group.visible = show;
  }

  function isIgnoredForOverview(obj) {
    let cur = obj;
    while (cur) {
      if (
        cur === modelRef?.roofGroup ||
        cur === n1CeilingGroup ||
        cur === ledsN1Group ||
        cur === ledsN2Group ||
        (cur.name && (
          cur.name.startsWith('Cotas_') ||
          cur.name === 'ShadowRoofCaster' ||
          cur.name === 'FirstPersonCeilingN1' ||
          cur.name === 'FirstPersonLEDsN1' ||
          cur.name === 'FirstPersonLEDsN2'
        ))
      ) return true;
      if (!cur.visible) return true;
      cur = cur.parent;
    }
    return false;
  }

  function computeOverviewPose() {
    const box = new THREE.Box3();
    if (modelRef && modelRef.root) {
      modelRef.root.updateMatrixWorld(true);
      const tmpBox = new THREE.Box3();
      modelRef.root.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        if (isIgnoredForOverview(o)) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (!o.geometry.boundingBox || o.geometry.boundingBox.isEmpty()) return;
        tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        box.union(tmpBox);
      });
    }
    const center = new THREE.Vector3(0, 1.2, 0);
    const size = new THREE.Vector3(12, 3, 10);
    if (!box.isEmpty()) {
      box.getCenter(center);
      box.getSize(size);
    }
    const sx = Math.max(4, size.x);
    const sz = Math.max(4, size.z);
    const maxYBox = box.isEmpty() ? 3.0 : box.max.y;
    const aspect = camera.aspect || 1.5;
    lastOverviewAspect = aspect;
    const tanV = Math.tan(THREE.MathUtils.degToRad(overviewFov * 0.5));
    const tanH = Math.max(0.05, tanV * aspect);
    const sinY = Math.abs(Math.sin(initialYaw));
    const cosY = Math.abs(Math.cos(initialYaw));
    const vertSpan = Math.max(sz, sx * sinY + sz * cosY);
    const horizSpan = Math.max(sx, sx * cosY + sz * sinY);
    const needH_z = (vertSpan * 0.88) / tanV;
    const needH_x = (horizSpan * 0.78) / tanH;
    const overviewY = Math.min(55, Math.max(maxYBox + 4.5, center.y + Math.max(needH_z, needH_x)));
    const hudOffset = Math.max(2.0, vertSpan * 0.16);
    overviewPos.set(
      center.x + Math.sin(initialYaw) * hudOffset,
      overviewY,
      center.z + Math.cos(initialYaw) * hudOffset
    );
  }

  function applyCameraPose() {
    const e = zoomT * zoomT * (3 - 2 * zoomT);
    const ey = Math.pow(zoomT, 1.28);
    camera.position.set(
      basePos.x + (overviewPos.x - basePos.x) * e,
      basePos.y + (overviewPos.y - basePos.y) * ey,
      basePos.z + (overviewPos.z - basePos.z) * e
    );
    pitch = basePitch + (overviewPitch - basePitch) * e;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    const nextFov = defaultFov + (overviewFov - defaultFov) * e;
    if (Math.abs(camera.fov - nextFov) > 0.05) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    setFpCeilingsVisible(zoomT <= 0.14);
    if (sceneRef) {
      fpLight.position.set(camera.position.x, camera.position.y + 0.25, camera.position.z);
    }
    if (heightEl) heightEl.textContent = `Alt: ${camera.position.y.toFixed(2)} m`;
    syncZoomReadout();
  }

  function ensureHintPill() {
    if (hintEl || typeof document === 'undefined') return hintEl;
    let existing = document.getElementById('fpWalkHint');
    if (!existing) {
      existing = document.createElement('div');
      existing.id = 'fpWalkHint';
      existing.hidden = true;
      existing.style.cssText = [
        'position:fixed',
        'left:50%',
        'transform:translateX(-50%)',
        'bottom:calc(max(12px, env(safe-area-inset-bottom)) + 104px)',
        'z-index:9995',
        'display:flex',
        'align-items:center',
        'gap:8px',
        'flex-wrap:wrap',
        'justify-content:center',
        'max-width:calc(100vw - 24px)',
        'background:rgba(15,23,38,0.92)',
        'backdrop-filter:blur(12px)',
        '-webkit-backdrop-filter:blur(12px)',
        'border:1px solid rgba(226,182,89,0.52)',
        'border-radius:14px',
        'padding:7px 12px',
        'color:#f8fafc',
        'font-size:11.5px',
        'font-weight:700',
        'box-shadow:0 10px 28px rgba(0,0,0,0.45)',
        'pointer-events:auto',
      ].join(';');
      existing.innerHTML =
        '<span style="color:#fde68a;">🚶 1ª Persona</span>' +
        '<span style="color:#cbd5e1;font-weight:600;">W S A D recorrer · Arrastrar mirar · Scroll: Persona ↔ Plano</span>' +
        '<button type="button" id="fpBtnQ" style="border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">Q ↑ Subir</button>' +
        '<button type="button" id="fpBtnE" style="border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">E ↓ Bajar</button>' +
        '<span id="fpHeightReadout" style="color:#5eead4;font-variant-numeric:tabular-nums;">Alt: 1.62 m</span>' +
        '<span id="fpZoomReadout" style="color:#93c5fd;font-variant-numeric:tabular-nums;">Vista: Persona</span>' +
        '<button type="button" id="fpBtnExit" style="border:1px solid rgba(248,113,113,0.45);background:rgba(239,68,68,0.18);color:#fecaca;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">Salir (ESC)</button>';
      document.body.appendChild(existing);
    }
    hintEl = existing;
    heightEl = existing.querySelector('#fpHeightReadout');
    zoomEl = existing.querySelector('#fpZoomReadout');
    const bQ = existing.querySelector('#fpBtnQ');
    const bE = existing.querySelector('#fpBtnE');
    const bExit = existing.querySelector('#fpBtnExit');
    const bindHold = (el, code) => {
      if (!el) return;
      el.addEventListener('pointerdown', (ev) => { ev.preventDefault(); keys[code] = true; });
      const clear = () => { keys[code] = false; };
      el.addEventListener('pointerup', clear);
      el.addEventListener('pointerleave', clear);
      el.addEventListener('pointercancel', clear);
    };
    bindHold(bQ, 'KeyQ');
    bindHold(bE, 'KeyE');
    if (bExit) bExit.addEventListener('click', () => exit());
    return hintEl;
  }

  function mapKeyToCode(e) {
    if (e.code === 'KeyW' || e.key === 'w' || e.key === 'W') return 'KeyW';
    if (e.code === 'KeyS' || e.key === 's' || e.key === 'S') return 'KeyS';
    if (e.code === 'KeyA' || e.key === 'a' || e.key === 'A') return 'KeyA';
    if (e.code === 'KeyD' || e.key === 'd' || e.key === 'D') return 'KeyD';
    if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') return 'KeyQ';
    if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') return 'KeyE';
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') return e.code;
    return null;
  }

  const onKeyDown = (e) => {
    if (!active) return;
    if (e.code === 'Escape' || e.key === 'Escape') {
      exit();
      return;
    }
    const c = mapKeyToCode(e);
    if (c) {
      keys[c] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    }
  };

  const onKeyUp = (e) => {
    const c = mapKeyToCode(e);
    if (c) keys[c] = false;
  };

  let dragPtr = null;
  let lastX = 0;
  let lastY = 0;

  const onPtrDown = (e) => {
    if (!active) return;
    if (e.target && e.target.closest && e.target.closest('button, a, .hud-dock, .hud-top, #fpWalkHint')) return;
    dragPtr = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPtrMove = (e) => {
    if (!active || dragPtr !== e.pointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    yaw -= dx * 0.0052;
    basePitch = Math.max(-1.38, Math.min(1.38, basePitch - dy * 0.0044));
    applyCameraPose();
  };
  const onPtrUp = (e) => {
    if (dragPtr === e.pointerId) dragPtr = null;
  };

  const onWheel = (e) => {
    if (!active) return;
    if (e.target && e.target.closest && e.target.closest('button, a, .hud-dock, .hud-top, #fpWalkHint')) return;
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
    if (!rawDelta) return;
    e.preventDefault();
    if (Math.abs((camera.aspect || 1.5) - lastOverviewAspect) > 0.02) {
      computeOverviewPose();
    }
    const step = Math.sign(rawDelta) * Math.min(0.24, Math.max(0.018, Math.abs(rawDelta) * 0.0014));
    targetZoomT = Math.max(0, Math.min(1, targetZoomT + step));
    if (rawDelta < 0 && targetZoomT <= 0.08) {
      basePos.y += (eyeHeight - basePos.y) * 0.35;
      basePitch += (defaultEyePitch - basePitch) * 0.35;
      if (targetZoomT === 0) {
        if (Math.abs(basePos.y - eyeHeight) < 0.05) basePos.y = eyeHeight;
        if (Math.abs(basePitch - defaultEyePitch) < 0.04) basePitch = defaultEyePitch;
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  if (domElement) {
    domElement.addEventListener('pointerdown', onPtrDown);
    domElement.addEventListener('wheel', onWheel, { passive: false });
  }
  window.addEventListener('pointermove', onPtrMove);
  window.addEventListener('pointerup', onPtrUp);
  window.addEventListener('pointercancel', onPtrUp);

  function syncUI() {
    if (btnEl) {
      btnEl.classList.toggle('is-on', active);
      btnEl.textContent = active ? '1ª Persona: ON' : '1ª Persona';
    }
    const h = ensureHintPill();
    if (h) h.hidden = !active;
  }

  function enter() {
    if (active) return;
    savedOrbit = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
      fov: camera.fov,
      near: camera.near,
    };
    active = true;
    controls.enabled = false;
    basePos.set(startPos[0], startPos[1], startPos[2]);
    camera.near = 0.05;
    camera.fov = defaultFov;
    camera.updateProjectionMatrix();

    const dx = lookTarget[0] - startPos[0];
    const dy = lookTarget[1] - startPos[1];
    const dz = lookTarget[2] - startPos[2];
    yaw = Math.atan2(-dx, -dz);
    initialYaw = yaw;
    const horiz = Math.hypot(dx, dz) || 1e-4;
    basePitch = Math.max(-1.35, Math.min(1.35, Math.atan2(dy, horiz)));
    defaultEyePitch = Math.max(-0.35, Math.min(0.25, basePitch));
    zoomT = 0;
    targetZoomT = 0;
    fpCeilingsShown = true;

    // En 1ª Persona encender techo sólido opaco solo sobre ambientes techados (terrazas siguen al cielo)
    if (modelRef && modelRef.roofGroup) {
      prevRoofVis = modelRef.roofGroup.visible;
      prevRoofY = modelRef.roofGroup.position.y;
      modelRef.roofGroup.position.y = prevRoofY - 0.02;
      savedRoofStates = [];
      modelRef.roofGroup.traverse((o) => {
        if (o.isMesh) {
          savedRoofStates.push({ o, mat: o.material, cast: o.castShadow, recv: o.receiveShadow });
          o.material = ceilingMat;
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      modelRef.roofGroup.visible = true;
      const caster = modelRef.roofGroup.parent?.getObjectByName('ShadowRoofCaster');
      if (caster) {
        savedCasterVis = caster.visible;
        caster.visible = false;
      }
    }
    if (n1CeilingGroup) n1CeilingGroup.visible = true;
    if (ledsN1Group) ledsN1Group.visible = true;
    if (ledsN2Group) ledsN2Group.visible = true;
    if (modelRef && modelRef.root) {
      savedLabelStates = [];
      modelRef.root.traverse((o) => {
        if ((o.name && o.name.startsWith('Cotas_')) || o.isSprite) {
          savedLabelStates.push({ o, vis: o.visible });
          o.visible = false;
        }
      });
    }
    if (sceneRef && !fpLight.parent) sceneRef.add(fpLight);

    computeOverviewPose();
    applyCameraPose();
    syncUI();
    onToggle?.(true);
    onToast?.('Vista 1ª Persona · Techo y LEDs activos · WASD mover · Q↑ / E↓ altura · Scroll: Persona ↔ Plano Superior');
  }

  function exit() {
    if (!active) return;
    active = false;
    dragPtr = null;
    for (const k of Object.keys(keys)) keys[k] = false;
    if (n1CeilingGroup) n1CeilingGroup.visible = false;
    if (ledsN1Group) ledsN1Group.visible = false;
    if (ledsN2Group) ledsN2Group.visible = false;
    if (modelRef && modelRef.roofGroup) {
      for (const st of savedRoofStates) {
        st.o.material = st.mat;
        st.o.castShadow = st.cast;
        st.o.receiveShadow = st.recv;
      }
      savedRoofStates = [];
      modelRef.roofGroup.position.y = prevRoofY;
      modelRef.roofGroup.visible = prevRoofVis;
      const caster = modelRef.roofGroup.parent?.getObjectByName('ShadowRoofCaster');
      if (caster && savedCasterVis !== null) {
        caster.visible = savedCasterVis;
        savedCasterVis = null;
      }
    }
    if (savedLabelStates.length) {
      for (const st of savedLabelStates) st.o.visible = st.vis;
      savedLabelStates = [];
    }
    if (fpLight.parent) fpLight.parent.remove(fpLight);
    if (savedOrbit) {
      camera.position.copy(savedOrbit.pos);
      camera.fov = savedOrbit.fov;
      camera.near = savedOrbit.near;
      camera.updateProjectionMatrix();
      controls.target.copy(savedOrbit.target);
    }
    controls.enabled = true;
    controls.update();
    syncUI();
    onToggle?.(false);
  }

  return {
    isActive: () => active,
    enter,
    exit,
    toggle() {
      if (active) exit();
      else enter();
      return active;
    },
    attachButton(btn) {
      btnEl = btn;
      syncUI();
    },
    setKey(code, isDown) {
      keys[code] = Boolean(isDown);
    },
    setLook(newYaw, newPitch) {
      if (typeof newYaw === 'number') yaw = newYaw;
      if (typeof newPitch === 'number') basePitch = Math.max(-1.38, Math.min(1.38, newPitch));
      applyCameraPose();
    },
    getLook() {
      return { yaw, pitch };
    },
    getFov: () => camera.fov,
    setFov: (fov) => {
      if (active && typeof fov === 'number') {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },
    getZoomLevel: () => zoomT,
    setZoomLevel: (t) => {
      if (!active || typeof t !== 'number') return;
      targetZoomT = zoomT = Math.max(0, Math.min(1, t));
      computeOverviewPose();
      applyCameraPose();
    },
    update(dt = 0.016) {
      if (!active) return false;
      const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      const vert = (keys.KeyQ ? 1 : 0) - (keys.KeyE ? 1 : 0);

      if (fwd !== 0 || strafe !== 0) {
        const len = Math.hypot(fwd, strafe) || 1;
        const nf = fwd / len;
        const ns = strafe / len;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        const spd = moveSpeed * (1 + zoomT * 1.2);
        basePos.x += (fx * nf + rx * ns) * spd * dt;
        basePos.z += (fz * nf + rz * ns) * spd * dt;
      }
      if (vert !== 0) {
        basePos.y = Math.max(minY, Math.min(maxY, basePos.y + vert * vertSpeed * dt));
      }
      const alpha = 1 - Math.exp(-12 * Math.min(0.10, dt));
      zoomT += (targetZoomT - zoomT) * alpha;
      if (Math.abs(targetZoomT - zoomT) < 0.001) zoomT = targetZoomT;
      applyCameraPose();
      return true;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (domElement) {
        domElement.removeEventListener('pointerdown', onPtrDown);
        domElement.removeEventListener('wheel', onWheel);
      }
      window.removeEventListener('pointermove', onPtrMove);
      window.removeEventListener('pointerup', onPtrUp);
      window.removeEventListener('pointercancel', onPtrUp);
    },
  };
}
