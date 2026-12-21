/* =========================================================
   真实解剖人体 + WHO 标准穴位（Acu361 数据）
   Three.js r128 + GLTFLoader + OrbitControls
   Acu361 坐标：mm，+x 身体左侧，+y 向上，+z 前方，脚底 y=0
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 本地详情数据（361 经穴 + 奇穴） ---------- */
  const DETAIL = window.ACU_POINTS || [];
  const MERIDIANS = window.MERIDIANS || [];
  const WX = window.WUXING || {};
  const byCode = new Map(DETAIL.map(p => [p.c, p]));
  const byId = new Map(MERIDIANS.map(m => [m.id, m]));

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 运行状态 ---------- */
  let renderer, scene, camera, controls, clock;
  let markerGroup, flowGroup;
  let markers = [];
  const markersByCode = new Map();
  let acuPoints = [];
  let meridianData = null;
  let skinRoot = null;
  let skinReady = false;
  let skinMat = null;
  let skinGhostMat = null;
  let soleOverlay = null;

  let selectedCode = null;
  let activeMeridian = null;
  let camTween = null;
  let bootStarted = false;

  const flowItems = [];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const viewport = document.getElementById('viewport');
  const canvas = document.getElementById('c3d');
  const tooltip = document.getElementById('tooltip');
  const badge = document.getElementById('view-badge');
  const hint = document.getElementById('hint');
  const demoBadge = document.getElementById('demo-badge');
  const demoText = document.getElementById('demo-text');

  const BODY = { height: 1709.5, centerY: 850 };

  const HINT = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    ? '单指拖动旋转 · 双指捏合缩放 · 双指拖动平移 · 点击穴位查看详情'
    : '左键拖动旋转 · 滚轮以鼠标为中心缩放 · 右键平移 · 点击穴位查看详情';

  /* Body center y for clamping camera target */
  const BODY_CENTER = new THREE.Vector3(0, 850, 0);

  /* =========================================================
     启动
     ========================================================= */
  async function boot() {
    if (bootStarted) return;
    bootStarted = true;
    // 排查用：Capacitor 会把网页 console 转发到 logcat（adb logcat -s Capacitor/Console:*）
    console.log('[acu] boot', location.href);
    window.addEventListener('error', e => console.log('[acu] error', e.message, e.filename + ':' + e.lineno));
    window.addEventListener('unhandledrejection', e => console.log('[acu] rejection', String(e.reason)));
    setupRenderer();
    setupScene();
    buildGround();
    addLights();
    clock = new THREE.Clock();
    // 先绑定 UI 与尺寸，APP 内默认停在首页（外壳盖住 3D）时也能正常响应搜索 / 通知跳转
    buildUI();
    bindPointer();
    bindUI();
    window.addEventListener('resize', onResize);
    hint.textContent = '正在加载真实解剖人体…';
    loadSkin();                     // 异步

    try {
      await loadData();
      addExtraPoints();
      buildMarkers();
      hint.textContent = HINT;
    } catch (err) {
      console.error(err);
      badge.textContent = '数据加载失败';
      hint.textContent = '数据加载失败，请用本地服务器打开（npm start）';
    }

    window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(viewport);
    // 手机浏览器地址栏伸缩不会触发 resize，只在 visualViewport 上体现
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    onResize();
    animate();
  }

  /* =========================================================
     渲染器 / 场景
     ========================================================= */
  function setupRenderer() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  }

  function setupScene() {
    scene = new THREE.Scene();
    scene.environment = makeEnvironment();

    camera = new THREE.PerspectiveCamera(34, viewport.clientWidth / viewport.clientHeight, 1, 30000);
    camera.position.set(0, 980, 3150);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 850, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.panSpeed = 0.8;
    controls.enableZoom = false;   // 自定义"以鼠标为中心"缩放
    controls.minDistance = 260;
    controls.maxDistance = 6500;
    controls.update();

    window.__cam = () => ({
      p: camera.position.toArray().map(n => +n.toFixed(1)),
      t: controls.target.toArray().map(n => +n.toFixed(1))
    });
    window.__skinHit = (x, y) => {
      if (!skinRoot) return null;
      const rect = canvas.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(
        (x - rect.left) / rect.width * 2 - 1,
        -(y - rect.top) / rect.height * 2 + 1
      ), camera);
      return raycaster.intersectObject(skinRoot, true).map(hit => {
        const pos = hit.object.geometry.attributes.position;
        const normal = hit.object.geometry.attributes.normal;
        const vertex = i => ({
          p: [pos.getX(i), pos.getY(i), pos.getZ(i)],
          n: normal ? [normal.getX(i), normal.getY(i), normal.getZ(i)] : null
        });
        return {
          face: hit.faceIndex,
          point: hit.point.toArray(),
          vertices: [vertex(hit.face.a), vertex(hit.face.b), vertex(hit.face.c)]
        };
      });
    };
  }

  function makeEnvironment() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#0b1d33');
    grd.addColorStop(0.42, '#22456b');
    grd.addColorStop(0.5, '#6b8ca8');
    grd.addColorStop(0.62, '#2b4258');
    grd.addColorStop(1, '#050b14');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
    const rg = g.createRadialGradient(300, 150, 10, 300, 150, 240);
    rg.addColorStop(0, 'rgba(255,240,214,0.95)');
    rg.addColorStop(1, 'rgba(255,240,214,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 1024, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromEquirectangular(tex).texture;
    tex.dispose(); pmrem.dispose();
    return env;
  }

  function addLights() {
    scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x0a1420, 0.62));

    const key = new THREE.DirectionalLight(0xfff1dc, 1.35);
    key.position.set(-1200, 2200, 1800);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x8fc0ff, 0.75);
    fill.position.set(1600, 1000, -1200);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0x9fe8ff, 0.9);
    rim.position.set(600, 1700, -2000);
    scene.add(rim);
  }

  function buildGround() {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(760, 80),
      new THREE.MeshStandardMaterial({ color: 0x0a1828, metalness: 0.55, roughness: 0.6 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -6;
    scene.add(disc);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(470, 4, 12, 120),
      new THREE.MeshBasicMaterial({ color: 0x2f9fd8, transparent: true, opacity: 0.5 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -2;
    scene.add(ring);
  }

  /* =========================================================
     真实皮肤模型
     ========================================================= */
  function loadSkin() {
    const loader = new THREE.GLTFLoader();
    loader.load('data/acu361/skin.glb', gltf => {
      skinRoot = gltf.scene;

      const skinMatLocal = new THREE.MeshStandardMaterial({
        color: 0xc98f5f,
        roughness: 0.6,
        metalness: 0.12,
        envMapIntensity: 0.85,
        emissive: 0x140a04,
        emissiveIntensity: 0.16,
        side: THREE.DoubleSide
      });
      skinMat = skinMatLocal;
      skinGhostMat = new THREE.MeshBasicMaterial({
        color: 0xa8d4e0,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      skinRoot.traverse(o => {
        if (o.isMesh) {
          o.material = skinMatLocal;
          o.frustumCulled = false;
        }
      });

      scene.add(skinRoot);
      skinReady = true;
      collectSkinVerts();
      snapExtraPoints();
      if (window.__acu) window.__acu.skin = true;
      applyLayers();
      buildSoleOverlay();

      // 依据模型实际包围盒微调相机目标（理论上脚底 y=0、身高 1709.5）
      const box = new THREE.Box3().setFromObject(skinRoot);
      if (isFinite(box.min.y) && box.max.y > 1000) {
        BODY.height = box.max.y - box.min.y;
        BODY.centerY = (box.min.y + box.max.y) / 2;
        BODY_CENTER.set(0, BODY.centerY, 0);
      }
      hint.textContent = HINT;
    }, undefined, err => {
      console.error('skin load failed', err);
      hint.textContent = '人体模型加载失败：请用本地服务器打开（npm start）';
    });
  }

  /* =========================================================
     足底反射区覆盖层（养生模块）
     两张透明贴图贴在左右足底下 1mm 处；贴图由 js/reflex.js 用
     同一份器官 fx/fy 烘焙，再按 foot-L.png 的轮廓裁剪。
     平面范围 = 足底图片的整幅（含透明边），因此器官相对足底的
     位置与 2D 器官图完全一致；涌泉 KI1 金环约落在 WHO 坐标处。
     ========================================================= */
  const SOLE = {
    x0: 31.6248, x1: 159.8478,   // 左足图片框（右足取负）
    z0: -116.9214, z1: 153.7681, // z1 = 趾端侧
    y: -1.0
  };

  function soleQuad(x0, x1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      x0, SOLE.y, SOLE.z1,
      x1, SOLE.y, SOLE.z1,
      x1, SOLE.y, SOLE.z0,
      x0, SOLE.y, SOLE.z0
    ], 3));
    // v=1 是画布上缘（趾端），v=0 是足跟
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }

  function buildSoleOverlay() {
    if (soleOverlay || !scene) return;
    const RD = window.REFLEX_DATA;
    if (!RD || !RD.makeSoleTexture) return;

    soleOverlay = new THREE.Group();
    soleOverlay.name = 'soleOverlay';
    soleOverlay.visible = false;
    scene.add(soleOverlay);

    [['L', SOLE.x0, SOLE.x1], ['R', -SOLE.x1, -SOLE.x0]].forEach(([side, x0, x1]) => {
      const geo = soleQuad(x0, x1);
      RD.makeSoleTexture(side).then(cv => {
        if (!cv || !soleOverlay) return;
        const tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        }));
        mesh.name = 'soleReflex' + side;
        mesh.renderOrder = 5;
        mesh.frustumCulled = false;
        soleOverlay.add(mesh);
      });
    });
  }

  /* =========================================================
     解剖分层：骨骼 / 肌肉 / 脏腑（首次点击时懒加载）
     ========================================================= */
  const LAYER_SRC = {
    bone: 'data/acu361/bone.glb',
    muscle: 'data/acu361/muscle.glb',
    organ: 'data/acu361/organ.glb'
  };
  const LAYER_STYLE = {
    bone: { color: 0xcfc0a0, roughness: 0.9, metalness: 0.02, emissive: 0x120e06, emissiveIntensity: 0.08 },
    muscle: { color: 0x822b24, roughness: 0.92, metalness: 0.02, emissive: 0x100303, emissiveIntensity: 0.08 }
  };
  const LAYER = {};
  const layerOn = { skin: true, bone: false, muscle: false, organ: false, points: true };
  let layerNotice = 0;
  let xrayMode = false;

  /* 脏腑配色（按网格名规则匹配） */
  const ORGAN_RULES = [
    [/(heart|ventricle|atrium|leaflet|valve|coronary|pericard)/i, 0xb03227],
    [/(lung|bronch|trachea|pleura)/i, 0xd98b96],
    [/(liver)/i, 0x7d4028],
    [/(gallbladder|bile)/i, 0x5c7a32],
    [/(stomach)/i, 0xb06f42],
    [/(spleen)/i, 0x6f477f],
    [/(pancrea)/i, 0xbf9450],
    [/(kidney|ureter|urinary bladder|renal)/i, 0x654438],
    [/(duodenum|jejunum|ileum|colon|cecum|rectum|appendix)/i, 0xb37d5a],
    [/(thyroid|parathyroid|adrenal|pituitary|pineal|thymus)/i, 0x748f52],
    [/(aorta|artery|arterial)/i, 0x96322b],
    [/(vein|venous|vena)/i, 0x38548f],
    [/(node|lymph|duct)/i, 0x7d8794]
  ];

  function organColor(name) {
    for (let i = 0; i < ORGAN_RULES.length; i++) {
      if (ORGAN_RULES[i][0].test(name)) return ORGAN_RULES[i][1];
    }
    return 0xb98a72;
  }

  function layerBtn(name) {
    return document.querySelector(`#layer-group .tool[data-layer="${name}"]`);
  }

  function applyLayers() {
    if (skinRoot) skinRoot.visible = layerOn.skin;
    if (markerGroup) markerGroup.visible = layerOn.points;
    if (!layerOn.points && tooltip) tooltip.hidden = true;
    ['bone', 'muscle', 'organ'].forEach(n => {
      if (LAYER[n] && LAYER[n].root) LAYER[n].root.visible = layerOn[n];
    });

    // 内层可见或开启透视时，皮肤换成发亮的“皮肤影”材质
    if (skinMat && skinGhostMat) {
      const inner = layerOn.bone || layerOn.muscle || layerOn.organ;
      const ghost = layerOn.skin && (inner || xrayMode);
      skinGhostMat.opacity = xrayMode ? 0.4 : 0.10;
      skinGhostMat.color.setHex(xrayMode ? 0xb9dbea : 0xa8d4e0);
      if (skinRoot) {
        skinRoot.traverse(o => {
          if (o.isMesh) o.material = ghost ? skinGhostMat : skinMat;
        });
        skinRoot.renderOrder = ghost ? 6 : 0;
      }
    }

    document.querySelectorAll('#layer-group .tool[data-layer]').forEach(b => {
      b.classList.toggle('on', !!layerOn[b.dataset.layer]);
      b.setAttribute('aria-pressed', layerOn[b.dataset.layer] ? 'true' : 'false');
    });
    const xrayBtn = document.getElementById('btn-xray');
    if (xrayBtn) {
      xrayBtn.classList.toggle('on', xrayMode);
      xrayBtn.setAttribute('aria-pressed', xrayMode ? 'true' : 'false');
    }

    const legend = document.getElementById('organ-legend');
    if (legend) legend.hidden = !layerOn.organ;

    if (window.__acu) window.__acu.layers = layerOn;
  }

  function loadLayer(name, done) {
    if (LAYER[name] && (LAYER[name].loaded || LAYER[name].loading)) {
      if (LAYER[name].loaded && done) done();
      return;
    }
    const rec = LAYER[name] = { loaded: false, loading: true, root: null };
    const btn = layerBtn(name);
    const baseLabel = btn ? btn.dataset.label || btn.textContent : '';

    const loader = new THREE.GLTFLoader();
    loader.load(LAYER_SRC[name], gltf => {
      const root = gltf.scene;
      root.visible = false;

      if (name === 'organ') {
        root.traverse(o => {
          if (!o.isMesh) return;
          const nm = `${o.name} ${o.parent ? o.parent.name : ''}`;
          // 胃壁与胃黏膜是两层几乎重合的网格，同时不透明渲染会看成“两个胃”，仅保留胃壁
          if (/mucosa of stomach/i.test(nm)) { o.visible = false; return; }
          o.material = new THREE.MeshStandardMaterial({
            color: organColor(nm),
            roughness: 0.8,
            metalness: 0.0,
            emissive: 0x0a0403,
            emissiveIntensity: 0.06,
            envMapIntensity: 0.25
          });
          o.frustumCulled = false;
        });
      } else {
        const st = LAYER_STYLE[name];
        const mat = new THREE.MeshStandardMaterial({
          color: st.color,
          roughness: st.roughness,
          metalness: st.metalness,
          emissive: st.emissive,
          emissiveIntensity: st.emissiveIntensity,
          envMapIntensity: 0.45,
          side: THREE.DoubleSide
        });
        root.traverse(o => {
          if (o.isMesh) { o.material = mat; o.frustumCulled = false; }
        });
      }

      scene.add(root);
      rec.root = root;
      rec.loaded = true;
      rec.loading = false;
      if (window.__acu) window.__acu[name] = true;
      if (btn) btn.textContent = baseLabel;
      applyLayers();
      if (done) done();
    }, ev => {
      if (btn && ev && ev.total) {
        btn.textContent = `${baseLabel} ${Math.round(ev.loaded / ev.total * 100)}%`;
      }
    }, err => {
      console.error(name + ' layer load failed', err);
      rec.loading = false;
      if (btn) btn.textContent = baseLabel + ' ✗';
      flashHint(`${baseLabel} 模型加载失败，请确认 data/acu361/${name}.glb 存在`);
    });
  }

  function toggleLayer(name) {
    const btn = layerBtn(name);
    if (btn && !btn.dataset.label) btn.dataset.label = btn.textContent.trim();

    if (name === 'skin' || name === 'points') {
      layerOn[name] = !layerOn[name];
      applyLayers();
      return;
    }
    if (layerOn[name]) {
      layerOn[name] = false;
      applyLayers();
      return;
    }
    layerOn[name] = true;
    const rec = LAYER[name];
    if (rec && rec.loaded) { applyLayers(); return; }
    flashHint(name === 'bone' ? '正在加载骨骼模型…' : name === 'muscle' ? '正在加载肌肉模型…' : '正在加载脏腑模型…');
    loadLayer(name, applyLayers);
  }

  function flashHint(text) {
    if (!hint) return;
    hint.textContent = text;
    clearTimeout(layerNotice);
    layerNotice = setTimeout(() => {
      hint.textContent = HINT;
    }, 2600);
  }

  /* =========================================================
     数据
     ========================================================= */
  async function loadData() {
    const [pj, mj] = await Promise.all([
      fetch('data/acu361/points.json').then(r => r.json()),
      fetch('data/acu361/meridians.json').then(r => r.json())
    ]);
    acuPoints = pj.points;
    meridianData = mj.meridians;
  }

  /* 经外奇穴：印堂（两攒竹中点略上） */
  function addYintang() {
    const l = acuPoints.find(p => p.id === 'BL2_L');
    const r = acuPoints.find(p => p.id === 'BL2_R');
    if (l && r) {
      acuPoints.push({
        id: 'EX1_M', code: 'EX1', side: 'M', meridian: 'EX', index: 1,
        name_pinyin: 'Yintang', name_zh: '印堂',
        pos: [(l.pos[0] + r.pos[0]) / 2, (l.pos[1] + r.pos[1]) / 2 + 8, (l.pos[2] + r.pos[2]) / 2 + 4]
      });
    }
  }

  /* 经外奇穴：太阳（眉梢与目外眦之间向后约 1 寸凹陷处） */
  function addTaiyang() {
    const pair = code => {
      const l = acuPoints.find(p => p.code === code && p.side === 'L');
      const r = acuPoints.find(p => p.code === code && p.side === 'R');
      if (!l || !r) return null;
      return [(l.pos[0] - r.pos[0]) / 2, (l.pos[1] + r.pos[1]) / 2, (l.pos[2] + r.pos[2]) / 2];
    };
    const a = pair('TE23');   // 丝竹空（眉梢）
    const b = pair('GB1');    // 瞳子髎（目外眦）
    if (!a || !b) return;

    const y = (a[1] + b[1]) / 2;
    const z = (a[2] + b[2]) / 2 - 16;   // 向后约 1 寸（头部 1 寸 ≈ 16 mm）
    const x = Math.max(a[0], b[0]) + 2;
    [['EX2_L', 1], ['EX2_R', -1]].forEach(([id, s]) => {
      acuPoints.push({
        id, code: 'EX2', side: s > 0 ? 'L' : 'R', meridian: 'EX', index: 2,
        name_pinyin: 'Tàiyáng', name_zh: '太阳',
        pos: [s * x, y, z]
      });
    });
  }

  function addExtraPoints() {
    addYintang();
    addTaiyang();
  }

  /* ---------- 奇穴贴皮：把坐标吸附到最近的皮肤顶点 ---------- */
  // 皮肤约 2.6 万顶点：存成扁平 Float32Array（x,y,z 连续排列），
  // 取景遮挡检测每跳转一次要扫多遍，避免几万次对象解引用
  let skinPos = null;
  let skinNorm = null;
  let skinCount = 0;

  function collectSkinVerts() {
    if (skinPos || !skinRoot) return;
    const pos = [], norm = [];
    let hasNorm = true;
    skinRoot.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    skinRoot.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const pa = o.geometry.attributes.position;
      const na = o.geometry.attributes.normal;
      if (!na) hasNorm = false;
      const nm = na ? new THREE.Matrix3().getNormalMatrix(o.matrixWorld) : null;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
        pos.push(v.x, v.y, v.z);
        if (na) {
          n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
          norm.push(n.x, n.y, n.z);
        } else {
          norm.push(0, 0, 0);
        }
      }
    });
    skinPos = new Float32Array(pos);
    skinCount = pos.length / 3;
    skinNorm = hasNorm && norm.length === pos.length ? new Float32Array(norm) : null;
  }

  function nearestSkin(p) {
    if (!skinPos || !skinCount) return null;
    let bd = Infinity, bi = -1;
    const x = p[0], y = p[1], z = p[2];
    for (let i = 0, k = 0; i < skinCount; i++, k += 3) {
      const dx = skinPos[k] - x, dy = skinPos[k + 1] - y, dz = skinPos[k + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi < 0) return null;
    const k = bi * 3;
    return new THREE.Vector3(skinPos[k], skinPos[k + 1], skinPos[k + 2]);
  }

  /* 目标附近的皮肤外法线：决定镜头从哪一侧看过去才是「正对」这个点 */
  function nearestSkinNormal(target) {
    if (!skinPos || !skinCount || !skinNorm) return null;
    let bd = Infinity, bi = -1;
    const tx = target.x, ty = target.y, tz = target.z;
    for (let i = 0, k = 0; i < skinCount; i++, k += 3) {
      const dx = skinPos[k] - tx, dy = skinPos[k + 1] - ty, dz = skinPos[k + 2] - tz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi < 0) return null;
    const k = bi * 3;
    const nx = skinNorm[k], ny = skinNorm[k + 1], nz = skinNorm[k + 2];
    const n2 = nx * nx + ny * ny + nz * nz;
    // 没有法线的网格在 skinNorm 中留 0 向量，这里回退到按身体方位取景
    return n2 > 1e-8 ? new THREE.Vector3(nx / Math.sqrt(n2), ny / Math.sqrt(n2), nz / Math.sqrt(n2)) : null;
  }

  function snapExtraPoints() {
    if (!skinPos) return;
    acuPoints.forEach(ap => {
      if (ap.meridian !== 'EX') return;
      const v = nearestSkin(ap.pos);
      if (!v) return;
      ap.pos[0] = v.x; ap.pos[1] = v.y; ap.pos[2] = v.z;
      // EX2 左右两侧共用编号，只能移动当前这一侧的网格
      (markersByCode.get(ap.code) || []).forEach(m => {
        if (m.userData.ap === ap) m.position.set(v.x, v.y, v.z);
      });
    });
  }

  /* =========================================================
     穴位小球
     ========================================================= */
  const markerGeo = new THREE.SphereGeometry(4.2, 10, 8);

  function buildMarkers() {
    markerGroup = new THREE.Group();
    scene.add(markerGroup);

    acuPoints.forEach(ap => {
      const m = byId.get(ap.meridian) || { color: '#4fd1ff' };
      const mat = new THREE.MeshStandardMaterial({
        color: 0xeaf7ff,
        emissive: new THREE.Color(m.color),
        emissiveIntensity: 0.9,
        metalness: 0.15,
        roughness: 0.45
      });
      const mesh = new THREE.Mesh(markerGeo, mat);
      mesh.position.set(ap.pos[0], ap.pos[1], ap.pos[2]);
      mesh.userData.code = ap.code;
      mesh.userData.ap = ap;
      markerGroup.add(mesh);
      markers.push(mesh);
      if (!markersByCode.has(ap.code)) markersByCode.set(ap.code, []);
      markersByCode.get(ap.code).push(mesh);
    });

    flowGroup = new THREE.Group();
    scene.add(flowGroup);

    snapExtraPoints();

    window.__acu = Object.assign({}, window.__acu || {}, {
      points: acuPoints.length, markers: markers.length,
      skin: skinReady, layers: layerOn,
      xray: on => { xrayMode = !!on; applyLayers(); setMarkerStyle(); },
      view: key => applyView(key),
      // 诊断用：直接落到指定机位，便于按用户截图的角度逐处核对皮肤
      look: (pos, target) => {
        camTween = null;                 // 取消进行中的镜头过渡
        const damp = controls.enableDamping;
        controls.enableDamping = false;  // 避免阻尼把机位拉回旧值
        camera.position.fromArray(pos);
        controls.target.fromArray(target);
        controls.enabled = true;
        controls.update();
        controls.enableDamping = damp;
      },
      selectPoint: (code, opts) => selectPoint(code, opts || { focus: false }),
      focusPoint: jumpToPoint,
      showPulse,
      immersive: on => setImmersive(on),
      // 全屏经脉下拉（返回键 / Esc 逐层收起时用）
      immMenuOpen,
      closeImmMenu: () => setImmMenu(false),
      // 演示进行中（返回键 / 徽标「返回五行」用）
      demoActive: () => !!DEMO.mode,
      stopDemo,
      // 复位视角与详情（供首页外壳切回 3D 时调用）
      resetView: () => { const b = document.getElementById('btn-reset'); if (b) b.click(); },
      showMeridian: id => {
        const m = byId.get(id);
        if (!m) return;
        applyView(m.view === 'b' ? 'back' : 'front');
        activeMeridian = null;
        selectMeridian(id);
      },
      focusMeridian: jumpToMeridian
    });
    window.__screen = code => {
      const m = (markersByCode.get(code) || [])[0];
      if (!m) return null;
      const v = m.position.clone().project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * renderer.domElement.clientWidth,
        y: (-v.y * 0.5 + 0.5) * renderer.domElement.clientHeight
      };
    };
  }

  function setMarkerStyle() {
    markers.forEach(mesh => {
      const ap = mesh.userData.ap;
      const base = byId.get(ap.meridian) || { color: '#4fd1ff' };
      const dim = activeMeridian && ap.meridian !== activeMeridian;
      mesh.material.opacity = dim ? 0.12 : 1;
      mesh.material.transparent = dim;
      mesh.material.emissiveIntensity = dim ? 0.08 : 0.9;
      mesh.material.color.setHex(0xeaf7ff);
      mesh.material.emissive.setStyle(base.color || '#4fd1ff');
      mesh.material.depthTest = !xrayMode;
      mesh.material.depthWrite = !xrayMode;
      mesh.scale.setScalar(1);
      const sel = mesh.userData.code === selectedCode;
      if (sel) {
        // 选中只换颜色、不放大、不移动镜头，避免遮住邻近穴位
        mesh.material.color.setHex(0xff1f1f);
        mesh.material.emissive.setHex(0xff0000);
        mesh.material.emissiveIntensity = 1.5;
      }
    });
  }

  function clearAtlasReturnFor(action) {
    if (window.SHELL && window.SHELL.clearReturn) window.SHELL.clearReturn(action);
  }
  /* 知识页刚跳进来要保留返回入口的那条经脉（只对紧接着的一次 selectMeridian 生效） */
  let keepReturnFor = null;

  /* =========================================================
     选中
     ========================================================= */
  function selectPoint(code, opts) {
    if (!byCode.has(code) && !markersByCode.has(code)) return;
    clearPulse();
    if (activeMeridian) {
      const ap = markersByCode.get(code);
      const m = ap ? ap[0].userData.ap.meridian : null;
      if (m && m !== activeMeridian) clearMeridianHighlight();
    }
    // 全屏是 fixed 覆盖层：从详情里的穴位胶囊 / 配伍跳转时，先退出全屏，否则看不到详情
    const wasImm = document.querySelector('.app.immersive');
    if (wasImm) setImmersive(false);
    selectedCode = code;
    setMarkerStyle();
    showPointDetail(code);
    if (opts && opts.focus) focusCode(code);
    syncMeridianPicker();
    // 从全屏点穴位：页面会回到顶部，再滚到详情面板
    if (wasImm) scrollToDetailMobile();
  }

  function selectMeridian(id) {
    if (window.__dbg) window.__dbg('m-item click ' + id);
    if (activeMeridian === id) { clearMeridian(); return; }
    clearPulse();
    // 用户自己在下拉 / 列表里选经脉：之前的「‹ 返回…」已过时（从知识页跳进来的除外）
    if (id !== keepReturnFor) clearAtlasReturnFor('meridian');
    keepReturnFor = null;
    activeMeridian = id;
    selectedCode = null;
    setMarkerStyle();
    showMeridianFlow(id);
    showMeridianDetail(byId.get(id));
    document.querySelectorAll('.m-item').forEach(el =>
      el.classList.toggle('active', el.dataset.id === id));
    syncMeridianPicker();
    // 手机端：详情面板在人体下方，主动滚过去，否则点完看不到任何变化
    scrollToDetailMobile();
  }

  function scrollToDetailMobile() {
    if (window.innerWidth > 900) return;
    const panel = document.getElementById('detail');
    if (panel) setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  function clearMeridianHighlight() {
    activeMeridian = null;
    clearFlow();
    setMarkerStyle();
    document.querySelectorAll('.m-item.active').forEach(el => el.classList.remove('active'));
    syncMeridianPicker();
  }

  function clearMeridian() {
    clearMeridianHighlight();
    if (!selectedCode) showEmptyDetail();
  }

  /* 目标穴在身体背面 / 侧面时，镜头要绕到对应一侧；
     否则从正面点“背部穴位”的推荐，镜头仍停在正面，只能看到身体。 */
  function viewDirFor(target) {
    const out = new THREE.Vector3(target.x, 0, target.z);
    // 正中线（任脉 / 督脉 / 头顶）用 z 的正负判断前后
    if (out.lengthSq() < 400) out.set(0, 0, target.z < 0 ? -1 : 1);
    out.normalize();
    const cur = camera.position.clone().sub(controls.target).normalize();
    // 已经在同一侧时保留一点当前角度，避免每次跳转都像重置视角
    if (out.dot(cur) > 0.15) out.lerp(cur, 0.25);
    out.y = 0.14;
    return out.normalize();
  }

  /* 仅按身体方位取景时，手腕内侧 / 手心 / 腋下等点会被肢体本身挡住：
     沿目标周围试几条视线，选第一条不被皮肤遮挡、且最接近原方位的机位。 */
  function viewClear(target, dir, dist) {
    if (!skinPos || !skinCount) return true;
    // 用皮肤顶点做遮挡判断：比整张皮肤逐三角求交快一个数量级，
    // 顶点间距约 5–8mm，12mm 的横向容差足够挡住手臂/躯干。
    const cx = target.x + dir.x * dist, cy = target.y + dir.y * dist, cz = target.z + dir.z * dist;
    const ax = target.x - cx, ay = target.y - cy, az = target.z - cz;
    const len = Math.hypot(ax, ay, az) || 1;
    const ux = ax / len, uy = ay / len, uz = az / len;
    const tMin = dist * 0.08, tMax = dist * 0.92;
    const m2 = 12 * 12;
    for (let i = 0, k = 0; i < skinCount; i++, k += 3) {
      const dx = skinPos[k] - cx, dy = skinPos[k + 1] - cy, dz = skinPos[k + 2] - cz;
      const t = dx * ux + dy * uy + dz * uz;
      if (t < tMin || t > tMax) continue;
      const px = dx - ux * t, py = dy - uy * t, pz = dz - uz * t;
      if (px * px + py * py + pz * pz < m2) return false;
    }
    return true;
  }
  function visibleViewDir(target, dist) {
    // 优先正对穴位所在皮肤表面（外法线方向），避免只看到手腕/胳膊的侧缘
    const base = nearestSkinNormal(target) || viewDirFor(target);
    const baseAz = Math.atan2(base.x, base.z);
    const elev = Math.max(-0.8, Math.min(0.85, base.y));
    const elevs = [elev, Math.max(-0.8, Math.min(0.85, elev + 0.25))];
    const offsets = [0, 22, -22, 45, -45, 68, -68, 90, -90, 112, -112, 135, -135, 158, -158, 180];
    for (const el of elevs) {
      for (const off of offsets) {
        const a = baseAz + off * Math.PI / 180;
        const dir = new THREE.Vector3(Math.sin(a), el, Math.cos(a)).normalize();
        if (viewClear(target, dir, dist)) return dir;
      }
    }
    return base;
  }

  function focusCode(code) {
    const list = markersByCode.get(code);
    if (!list || !list.length) return;
    const target = list[0].position.clone();
    const dir = visibleViewDir(target, 430);
    const pos = target.clone().add(dir.multiplyScalar(430));
    flyTo([pos.x, pos.y, pos.z], [target.x, target.y, target.z], 780);
    badge.textContent = list[0].userData.ap.name_zh;
  }

  /* =========================================================
     跨面板“定位”跳转：关弹窗 → 清经络高亮 → 镜头飞到具体位置
     ========================================================= */
  let locateTimer = null;
  let suppressDetailScroll = false;

  function showLocate(text) {
    const el = document.getElementById('locate-toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    el.classList.add('on');
    clearTimeout(locateTimer);
    locateTimer = setTimeout(() => {
      el.classList.remove('on');
      el.hidden = true;
    }, 2800);
  }

  /* 飞近某个穴位（从弹窗、配伍、开穴等处跳转） */
  function jumpToPoint(code) {
    const list = markersByCode.get(code);
    if (!list || !list.length) return;
    const mobile = window.innerWidth <= 900;
    clearMeridianHighlight();
    suppressDetailScroll = true;
    selectPoint(code, { focus: false });
    suppressDetailScroll = false;
    const target = list[0].position.clone();
    const dir = visibleViewDir(target, 320);
    const pos = target.clone().add(dir.multiplyScalar(320));
    flyTo([pos.x, pos.y, pos.z], [target.x, target.y, target.z], 780);
    badge.textContent = list[0].userData.ap.name_zh;
    showLocate(`已定位：${list[0].userData.ap.name_zh}（${code}）`);
    if (mobile) {
      const stage = document.querySelector('.stage');
      if (stage) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  /* 飞近某条经脉：按该经穴位点云取景，而不是停在全身远景 */
  function jumpToMeridian(id) {
    const m = byId.get(id);
    if (!m) return;
    applyView(m.view === 'b' ? 'back' : 'front');
    activeMeridian = null;
    // 这是「从知识页 / 课程跳进来」的一次性定位，不能把刚设好的返回入口清掉
    keepReturnFor = id;
    selectMeridian(id);

    const pts = acuPoints
      .filter(p => p.meridian === id && p.pos)
      .map(p => new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]));
    if (!pts.length) return;
    const box = new THREE.Box3().setFromPoints(pts);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z);
    const dist = clamp(span * 1.35 + 260, 520, 2100);
    const dir = m.view === 'b' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 0, 1);
    const pos = center.clone().add(dir.multiplyScalar(dist));
    flyTo([pos.x, pos.y, pos.z], [center.x, center.y, center.z], 820);
    showLocate(`已定位：${m.name}`);
    if (window.innerWidth <= 900) {
      const stage = document.querySelector('.stage');
      if (stage) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  /* 寸口三部（寸 / 关 / 尺）标记：同一条桡动脉上的三段 */
  let pulseGroup = null;

  function clearPulse() {
    if (!pulseGroup) return;
    if (pulseGroup.parent) pulseGroup.parent.remove(pulseGroup);
    pulseGroup.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    pulseGroup = null;
  }

  function textSprite(text, color) {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 96;
    const g = c.getContext('2d');
    g.font = 'bold 74px "Microsoft YaHei", "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 12;
    g.strokeStyle = 'rgba(3,8,15,0.92)';
    g.strokeText(text, 96, 50);
    g.fillStyle = color;
    g.fillText(text, 96, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(28, 14, 1);
    sp.renderOrder = 21;
    return sp;
  }

  function ringSprite(color) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.beginPath();
    g.arc(64, 64, 52, 0, Math.PI * 2);
    g.lineWidth = 10;
    g.strokeStyle = color;
    g.globalAlpha = 0.95;
    g.stroke();
    g.beginPath();
    g.arc(64, 64, 66, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.globalAlpha = 0.45;
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(18, 18, 1);
    sp.renderOrder = 19;
    return sp;
  }

  function showPulse(side) {
    clearPulse();
    clearMeridianHighlight();
    selectedCode = null;
    setMarkerStyle();
    showEmptyDetail();
    syncMeridianPicker();
    // side: 'L' 左手（模型 +x），'R' 右手（模型 -x）
    const left = side !== 'R';
    const onSide = m => left ? m.position.x > 0 : m.position.x < 0;
    const pick = arr => (arr || []).find(onSide) || (arr || [])[0];
    const m9 = pick(markersByCode.get('LU9'));
    const m8 = pick(markersByCode.get('LU8'));
    if (!m9) return;

    const pCun = m9.position.clone();
    const pGuan = m8 ? m8.position.clone() : pCun.clone();
    let step = pGuan.clone().sub(pCun);
    if (step.lengthSq() < 1) step = new THREE.Vector3(0, 26, 0);
    const pChi = pGuan.clone().add(step);

    pulseGroup = new THREE.Group();

    /* 桡动脉寸口段：三点连线 */
    const lineGeo = new THREE.BufferGeometry().setFromPoints([pCun, pGuan, pChi]);
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({
      color: 0x9e2a22, transparent: true, opacity: 0.85, depthTest: false
    }));
    line.renderOrder = 19;
    pulseGroup.add(line);

    /* 深色标注：寸=深红、关=深黄、尺=深蓝；标签用同色系亮色，保证暗背景下可读 */
    [
      { p: pCun, t: '寸', c: '#b71c1c', label: '#ff8a80' },
      { p: pGuan, t: '关', c: '#c28a00', label: '#ffd54f' },
      { p: pChi, t: '尺', c: '#15489e', label: '#82b1ff' }
    ].forEach(o => {
      const ring = ringSprite(o.c);
      ring.position.copy(o.p);
      pulseGroup.add(ring);

      const s = new THREE.Mesh(
        new THREE.SphereGeometry(6, 16, 12),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(o.c),
          emissive: new THREE.Color(o.c),
          emissiveIntensity: 0.55,
          roughness: 0.4,
          metalness: 0.1,
          depthTest: false
        })
      );
      s.position.copy(o.p);
      s.renderOrder = 20;
      pulseGroup.add(s);

      const sp = textSprite(o.t, o.label);
      // 标签向身体外侧偏移，左右手腕都不会压到手臂
      sp.position.copy(o.p).add(new THREE.Vector3(left ? 24 : -24, 0, 0));
      pulseGroup.add(sp);
    });
    scene.add(pulseGroup);

    const center = pGuan.clone();
    const pos = center.clone().add(new THREE.Vector3(0, 60, 560));
    flyTo([pos.x, pos.y, pos.z], [center.x, center.y, center.z], 820);
    badge.textContent = `${left ? '左' : '右'}手寸口（寸 / 关 / 尺）`;
    showLocate(`${left ? '左' : '右'}手寸、关、尺是同一条桡动脉上的三段，不是三个穴位`);
  }

  /* =========================================================
     经络循行（来自 Acu361 meridians.json）
     ========================================================= */
  const flowDotGeo = new THREE.SphereGeometry(4.6, 10, 8);

  function clearFlow() {
    while (flowGroup.children.length) {
      const o = flowGroup.children.pop();
      if (o.geometry && o.geometry !== flowDotGeo) o.geometry.dispose();
      if (o.material) o.material.dispose();
      flowGroup.remove(o);
    }
    flowItems.length = 0;
  }

  function showMeridianFlow(id) {
    clearFlow();
    if (!meridianData || !meridianData[id]) return;
    const m = byId.get(id) || { color: '#4fd1ff' };
    const lines = meridianData[id].lines || {};

    Object.keys(lines).forEach(side => {
      const segs = lines[side];
      const arr = Array.isArray(segs) ? segs : [segs];
      arr.forEach(line => {
        if (!line || !line.points || line.points.length < 2) return;
        const vecs = line.points.map(p => new THREE.Vector3(p[0], p[1], p[2]));
        // 向心（centripetal）参数化：头部胆经「之」字折返处不会像 catmullrom 那样切角、鼓包，
        // 线能贴着穴位点走；半径收细到 1.7mm，避免耳周/颞部多条线糊成一团看不出对齐。
        const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);

        const tubeGeo = new THREE.TubeGeometry(curve, clamp(vecs.length, 40, 500), 1.7, 8, false);
        const lineMesh = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({
          color: m.color, transparent: true, opacity: 0.95
        }));
        flowGroup.add(lineMesh);

        const len = curve.getLength();
        const n = clamp(Math.round(len / 130), 3, 18);
        const dots = [];
        for (let k = 0; k < n; k++) {
          const d = new THREE.Mesh(flowDotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
          d.scale.setScalar(0.75);
          flowGroup.add(d);
          dots.push(d);
        }
        const head = new THREE.Mesh(flowDotGeo, new THREE.MeshBasicMaterial({ color: m.color }));
        head.scale.setScalar(1.3);
        flowGroup.add(head);

        flowItems.push({ curve, dots, head, t: Math.random() });
      });
    });
  }

  /* =========================================================
     相机：视角 / 部位 / 缩放
     ========================================================= */
  const VIEWS = {
    front: { pos: [0, 1000, 3150], target: [0, 850, 0], label: '正面' },
    back: { pos: [0, 1000, -3150], target: [0, 850, 0], label: '背面' },
    left: { pos: [-3150, 1000, 0], target: [0, 850, 0], label: '左侧面' },
    right: { pos: [3150, 1000, 0], target: [0, 850, 0], label: '右侧面' },
    top: { pos: [0, 2850, 380], target: [0, 1150, 0], label: '顶视' },
    bottom: { pos: [0, -320, 1250], target: [0, 300, 0], label: '底视' },
    sole: { pos: [0, -620, 220], target: [0, 70, 30], label: '足底' }
  };
  const REGIONS = {
    head: { pos: [0, 1640, 680], target: [0, 1600, 0], label: '头面' },
    chest: { pos: [0, 1380, 900], target: [0, 1330, 80], label: '胸腹' },
    back: { pos: [0, 1240, -900], target: [0, 1200, -80], label: '腰背' },
    arm: { pos: [650, 1150, 680], target: [300, 1150, 0], label: '上肢' },
    hand: { pos: [700, 830, 430], target: [320, 790, 40], label: '手部' },
    leg: { pos: [0, 470, 1000], target: [0, 450, 0], label: '下肢' },
    foot: { pos: [300, 220, 450], target: [0, 60, 80], label: '足部' }
  };

  function flyTo(pos, target, ms) {
    camTween = {
      p0: camera.position.clone(), p1: new THREE.Vector3().fromArray(pos),
      t0: controls.target.clone(), t1: new THREE.Vector3().fromArray(target),
      start: performance.now(), ms: ms || 850
    };
    controls.enabled = false;
  }

  function applyView(key) {
    const v = VIEWS[key];
    if (!v) return;
    flyTo(v.pos, v.target, 900);
    badge.textContent = v.label;
    document.querySelectorAll('#view-tabs .seg').forEach(b =>
      b.classList.toggle('active', b.dataset.view === key));
  }

  function applyRegion(key) {
    const r = REGIONS[key];
    if (!r) return;
    flyTo(r.pos, r.target, 900);
    badge.textContent = r.label;
  }

  function zoomBy(f) {
    const dir = camera.position.clone().sub(controls.target);
    const dist = clamp(dir.length() * f, controls.minDistance, controls.maxDistance);
    dir.setLength(dist);
    const pos = controls.target.clone().add(dir);
    flyTo([pos.x, pos.y, pos.z], controls.target.toArray(), 320);
  }

  /* 以屏幕某点为中心缩放（鼠标/双指共用） */
  function zoomAtScreen(clientX, clientY, factor) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    const normal = camera.getWorldDirection(new THREE.Vector3()).normalize();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, controls.target);
    const cursorPoint = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, cursorPoint) || !isFinite(cursorPoint.x)) {
      cursorPoint.copy(controls.target);
    }

    const oldDist = camera.position.distanceTo(controls.target);
    const newDist = clamp(oldDist * factor, controls.minDistance, controls.maxDistance);

    const off = cursorPoint.clone().sub(controls.target);
    const maxOff = oldDist * 0.4;
    if (off.length() > maxOff) off.setLength(maxOff);

    const k = clamp(1 - newDist / oldDist, 0, 0.5);
    const newTarget = controls.target.clone().add(off.multiplyScalar(k));

    const fromCenter = newTarget.clone().sub(BODY_CENTER);
    if (fromCenter.length() > 900) newTarget.copy(BODY_CENTER).add(fromCenter.setLength(900));

    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(newTarget).add(dir.multiplyScalar(newDist));
    controls.target.copy(newTarget);
    controls.update();
  }

  function onWheel(e) {
    e.preventDefault();
    const factor = Math.exp(clamp(e.deltaY, -140, 140) * 0.0012);
    zoomAtScreen(e.clientX, e.clientY, factor);
  }

  /* =========================================================
     指针
     ========================================================= */
  let downPos = null, movedFlag = false;

  function bindPointer() {
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    /* 双指捏合缩放 */
    let pinch = null;
    const twoDist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const twoMid = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

    // 双指捏合缩放。touchstart / touchmove 必须显式 passive:false，
    // 否则安卓 WebView 里 preventDefault 无效，双指缩放会把整个页面缩放掉。
    renderer.domElement.addEventListener('touchstart', e => {
      if (e.touches.length === 2) {
        e.preventDefault();
        controls.enabled = false;
        const m = twoMid(e.touches);
        pinch = { d: twoDist(e.touches), x: m.x, y: m.y };
      }
    }, { passive: false });

    renderer.domElement.addEventListener('touchmove', e => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        const d = twoDist(e.touches);
        if (d > 1 && pinch.d > 1) {
          const f = clamp(pinch.d / d, 0.6, 1.7);
          zoomAtScreen(pinch.x, pinch.y, f);
        }
        const m = twoMid(e.touches);
        pinch.d = d; pinch.x = m.x; pinch.y = m.y;
      }
    }, { passive: false });

    const endPinch = e => {
      if (pinch && e.touches.length < 2) {
        pinch = null;
        controls.enabled = true;
      }
    };
    renderer.domElement.addEventListener('touchend', endPinch);
    renderer.domElement.addEventListener('touchcancel', endPinch);

    renderer.domElement.addEventListener('pointerdown', e => {
      downPos = { x: e.clientX, y: e.clientY };
      movedFlag = false;
    });

    renderer.domElement.addEventListener('pointermove', e => {
      if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) movedFlag = true;
      // 触摸 / 拖动时不弹悬浮提示：手机上手指盖住穴位，提示会一直残留在画布上
      if (e.pointerType !== 'mouse' || e.buttons) { tooltip.hidden = true; return; }

      // 只在画布范围内显示（手指标签滑出画布时也不再残留）
      const cr = renderer.domElement.getBoundingClientRect();
      if (e.clientX < cr.left || e.clientX > cr.right || e.clientY < cr.top || e.clientY > cr.bottom) {
        tooltip.hidden = true;
        return;
      }
      const hit = pick(e);
      if (hit) {
        const code = hit.object.userData.code;
        const d = byCode.get(code);
        const ap = hit.object.userData.ap;
        const m = byId.get(ap.meridian) || {};
        tooltip.hidden = false;
        tooltip.querySelector('.tt-name').textContent =
          (d ? d.n : ap.name_zh) + '　' + (d ? d.p : ap.name_pinyin);
        tooltip.querySelector('.tt-meta').textContent = code + ' · ' + (m.name || '');
        const rr = viewport.getBoundingClientRect();
        tooltip.style.left = (e.clientX - rr.left) + 'px';
        tooltip.style.top = (e.clientY - rr.top) + 'px';
        renderer.domElement.style.cursor = 'pointer';
        return;
      }

      if (layerOn.organ && LAYER.organ && LAYER.organ.root && LAYER.organ.root.visible) {
        const oh = pickOrgan(e);
        if (oh) {
          const nm = (oh.object && oh.object.name) || '';
          tooltip.hidden = false;
          tooltip.querySelector('.tt-name').textContent = organZh(nm);
          tooltip.querySelector('.tt-meta').textContent = '脏腑';
          const rr = viewport.getBoundingClientRect();
          tooltip.style.left = (e.clientX - rr.left) + 'px';
          tooltip.style.top = (e.clientY - rr.top) + 'px';
          renderer.domElement.style.cursor = 'help';
          return;
        }
      }

      tooltip.hidden = true;
      renderer.domElement.style.cursor = '';
    });

    renderer.domElement.addEventListener('pointerup', e => {
      if (!downPos) return;
      const wasClick = !movedFlag;
      downPos = null;
      if (!wasClick) return;
      const hit = pick(e);
      if (hit) selectPoint(hit.object.userData.code, { focus: false });
      tooltip.hidden = true;
    });

    renderer.domElement.addEventListener('pointercancel', () => {
      tooltip.hidden = true;
      downPos = null;
    });

    renderer.domElement.addEventListener('pointerleave', () => {
      tooltip.hidden = true;
      downPos = null;
    });
  }

  function pick(e) {
    if (!layerOn.points) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(markers, false);
    if (!hits.length) return null;

    // 排除被身体遮挡的背面穴位
    if (skinReady && skinRoot && skinRoot.visible) {
      const skinHits = raycaster.intersectObject(skinRoot, true);
      if (skinHits.length && skinHits[0].distance < hits[0].distance - 2) return null;
    }
    return hits[0];
  }

  /* ---------- 脏腑悬停 ---------- */
  const ORGAN_ZH = [
    [/^right atrium/i, '右心房'], [/^left atrium/i, '左心房'],
    [/^right ventricle/i, '右心室'], [/^left ventricle/i, '左心室'],
    [/^superior lobe of right lung/i, '右肺上叶'],
    [/^middle lobe of right lung/i, '右肺中叶'],
    [/^inferior lobe of right lung/i, '右肺下叶'],
    [/^superior lobe of left lung/i, '左肺上叶'],
    [/^inferior lobe of left lung/i, '左肺下叶'],
    [/lung/i, '肺'], [/bronch/i, '支气管'], [/trachea/i, '气管'],
    [/liver/i, '肝'], [/gallbladder/i, '胆囊'], [/mucosa of stomach/i, '胃黏膜'], [/stomach/i, '胃'],
    [/spleen/i, '脾'], [/pancrea/i, '胰腺'], [/kidney/i, '肾'],
    [/ureter/i, '输尿管'], [/urinary bladder/i, '膀胱'],
    [/duodenum/i, '十二指肠'], [/jejunum/i, '空肠'], [/ileum/i, '回肠'],
    [/ascending colon/i, '升结肠'], [/transverse colon/i, '横结肠'],
    [/descending colon/i, '降结肠'], [/sigmoid colon/i, '乙状结肠'],
    [/cecum/i, '盲肠'], [/rectum/i, '直肠'], [/appendix/i, '阑尾'],
    [/oesophagus/i, '食管'], [/thyroid/i, '甲状腺'], [/parathyroid/i, '甲状旁腺'],
    [/thymus/i, '胸腺'], [/suprarenal|adrenal/i, '肾上腺'],
    [/greater omentum/i, '大网膜'], [/lesser omentum/i, '小网膜'],
    [/mesocolon/i, '结肠系膜'], [/mesenter/i, '肠系膜'],
    [/uvula/i, '悬雍垂'], [/tonsil/i, '扁桃体'], [/tongue/i, '舌'],
    [/parotid/i, '腮腺'], [/sublingual/i, '舌下腺'], [/submandibular/i, '下颌下腺'],
    [/prostate/i, '前列腺'], [/seminal/i, '精囊'], [/testis/i, '睾丸'],
    [/ovary/i, '卵巢'], [/uterus/i, '子宫'], [/pineal/i, '松果体'],
    [/pituitary/i, '垂体'], [/diaphragm/i, '膈'],
    [/atrioventricular valve/i, '房室瓣瓣叶'], [/semilunar leaflet/i, '肺动脉瓣瓣叶'],
    [/coronary leaflet/i, '主动脉瓣瓣叶'], [/leaflet/i, '瓣叶'], [/papillary muscle/i, '乳头肌'],
    [/gingiva/i, '牙龈'], [/epiglottis/i, '会厌'], [/soft palate/i, '软腭'],
    [/taenia/i, '结肠带'], [/bile duct/i, '胆总管'],
    [/renal pelvis/i, '肾盂'], [/urethra/i, '尿道'],
    [/epididymis/i, '附睾'], [/ductus deferens/i, '输精管'], [/ejaculatory duct/i, '射精管'],
    [/glans penis/i, '阴茎头'], [/corpus cavernosum/i, '阴茎海绵体'], [/corpus spongiosum/i, '尿道海绵体'],
    [/adenohypophysis/i, '腺垂体'], [/neurohypophysis/i, '神经垂体'], [/pleura/i, '胸膜'],
    [/oropharynx/i, '口咽'], [/nasopharynx/i, '鼻咽'], [/laryngopharynx/i, '喉咽'],
    [/mucosa of nasal cavity/i, '鼻黏膜'],
    [/node|lymph/i, '淋巴结'], [/heart/i, '心']
  ];

  function organZh(raw) {
    if (!raw) return '';
    let name = raw;
    let side = '';
    if (/\.l$/.test(name)) { side = '（左）'; name = name.slice(0, -2); }
    else if (/\.r$/.test(name)) { side = '（右）'; name = name.slice(0, -2); }
    const probe = name.replace(/_/g, ' ');
    for (let i = 0; i < ORGAN_ZH.length; i++) {
      if (ORGAN_ZH[i][0].test(probe)) return ORGAN_ZH[i][1] + side;
    }
    // 兜底：未收录的解剖名一律给中文通用名，避免界面出现英文原文
    if (/node|lymph/i.test(probe)) return '淋巴结' + side;
    if (/artery|arterial/i.test(probe)) return '动脉' + side;
    if (/vein|venous/i.test(probe)) return '静脉' + side;
    if (/duct/i.test(probe)) return '导管' + side;
    if (/gland/i.test(probe)) return '腺体' + side;
    if (/muscle/i.test(probe)) return '肌肉' + side;
    return '脏腑结构' + side;
  }

  let lastOrganAt = 0;
  function pickOrgan(e) {
    const now = performance.now();
    if (now - lastOrganAt < 40) return null;
    lastOrganAt = now;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(LAYER.organ.root, true);
    return hits.find(h => h.object.visible) || null;
  }

  /* =========================================================
     详情
     ========================================================= */

  /* ---------- 特定穴（教材通行分类；GB/T 12346 仅规定名称与定位，不含属性） ---------- */
  const SPECIAL = (function () {
    const map = {};
    const add = (codes, label, gloss) => codes.forEach(c => {
      (map[c] = map[c] || []).push({ label, gloss });
    });

    // 五输穴：井 / 荥 / 输 / 经 / 合
    const SHU = [
      ['LU', ['LU11', 'LU10', 'LU9', 'LU8', 'LU5']],
      ['LI', ['LI1', 'LI2', 'LI3', 'LI5', 'LI11']],
      ['ST', ['ST45', 'ST44', 'ST43', 'ST41', 'ST36']],
      ['SP', ['SP1', 'SP2', 'SP3', 'SP5', 'SP9']],
      ['HT', ['HT9', 'HT8', 'HT7', 'HT4', 'HT3']],
      ['SI', ['SI1', 'SI2', 'SI3', 'SI5', 'SI8']],
      ['BL', ['BL67', 'BL66', 'BL65', 'BL60', 'BL40']],
      ['KI', ['KI1', 'KI2', 'KI3', 'KI7', 'KI10']],
      ['PC', ['PC9', 'PC8', 'PC7', 'PC5', 'PC3']],
      ['TE', ['TE1', 'TE2', 'TE3', 'TE6', 'TE10']],
      ['GB', ['GB44', 'GB43', 'GB41', 'GB38', 'GB34']],
      ['LR', ['LR1', 'LR2', 'LR3', 'LR4', 'LR8']]
    ];
    const STAGE = [
      ['井穴', '经气所出，多在指（趾）末端，常用于急救、发热与神志病'],
      ['荥穴', '经气所溜，多用于本经的热证'],
      ['输穴', '经气所注，多用于关节酸痛、体重节痛'],
      ['经穴', '经气所行，多用于咳嗽气喘、寒热往来'],
      ['合穴', '经气所入，多用于六腑病证']
    ];
    SHU.forEach(([, codes]) => codes.forEach((c, i) => add([c], `五输穴 · ${STAGE[i][0]}`, STAGE[i][1])));

    add(['LU9', 'LI4', 'ST42', 'SP3', 'HT7', 'SI4', 'BL64', 'KI3', 'PC7', 'TE4', 'GB40', 'LR3'],
      '原穴', '脏腑原气留止之处，本脏腑虚实病证皆可取');

    add(['LU7', 'LI6', 'ST40', 'SP4', 'HT5', 'SI7', 'BL58', 'KI4', 'PC6', 'TE5', 'GB37', 'LR5', 'CV15', 'GV1', 'SP21'],
      '络穴', '络脉由本经分出之处，可兼治表里两经病证');

    add(['LU6', 'LI7', 'ST34', 'SP8', 'HT6', 'SI6', 'BL63', 'KI5', 'PC4', 'TE7', 'GB36', 'LR6', 'KI9', 'GB35', 'KI8', 'BL59'],
      '郄穴', '经气深聚之处，多用于本经的急性痛证与出血证');

    add(['LU1', 'ST25', 'CV12', 'LR13', 'CV14', 'CV4', 'CV3', 'GB25', 'CV17', 'CV5', 'GB24', 'LR14'],
      '募穴', '脏腑之气汇聚于胸腹，多治相应脏腑病');

    add(['BL13', 'BL14', 'BL15', 'BL18', 'BL19', 'BL20', 'BL21', 'BL22', 'BL23', 'BL25', 'BL27', 'BL28'],
      '背俞穴', '脏腑之气输注于背腰，多治相应脏腑及其相关的五官、肢体病');

    add(['LR13', 'CV12', 'CV17', 'BL17', 'GB34', 'LU9', 'BL11', 'GB39'],
      '八会穴', '脏、腑、气、血、筋、脉、骨、髓八者精气所会之处');

    add(['SP4', 'PC6', 'TE5', 'GB41', 'SI3', 'BL62', 'LU7', 'KI6'],
      '八脉交会穴', '通于奇经八脉，主治所通奇经及相应部位病证');

    add(['ST36', 'ST37', 'ST39', 'BL40', 'BL39', 'GB34'],
      '下合穴', '六腑之气下合于足三阳经，善治六腑病证');

    // 附加：八会穴/八脉交会穴的具体归属，补充说明更清楚
    const EXTRA = {
      // 八会穴
      LR13: ['脏会', '脾之募穴'], CV12: ['腑会', '胃之募穴'], CV17: ['气会', '心包之募穴'],
      BL17: ['血会'], GB34: ['筋会', '胆之下合穴'], LU9: ['脉会'],
      BL11: ['骨会'], GB39: ['髓会（悬钟）'],
      // 八脉交会穴
      SP4: ['通冲脉'], PC6: ['通阴维脉'], TE5: ['通阳维脉'], GB41: ['通带脉'],
      SI3: ['通督脉'], BL62: ['通阳跷脉'], LU7: ['通任脉'], KI6: ['通阴跷脉'],
      // 募穴
      LU1: ['肺之募穴'], ST25: ['大肠之募穴'], CV14: ['心之募穴'], CV4: ['小肠之募穴'],
      CV3: ['膀胱之募穴'], GB25: ['肾之募穴'], CV5: ['三焦之募穴'], GB24: ['胆之募穴'],
      LR14: ['肝之募穴'],
      // 下合穴
      ST36: ['胃之下合穴'], ST37: ['大肠之下合穴'], ST39: ['小肠之下合穴'],
      BL40: ['膀胱之下合穴'], BL39: ['三焦之下合穴'],
      // 背俞穴
      BL13: ['肺之背俞'], BL14: ['心包之背俞'], BL15: ['心之背俞'],
      BL18: ['肝之背俞'], BL19: ['胆之背俞'], BL20: ['脾之背俞'], BL21: ['胃之背俞'],
      BL22: ['三焦之背俞'], BL23: ['肾之背俞'], BL25: ['大肠之背俞'],
      BL27: ['小肠之背俞'], BL28: ['膀胱之背俞']
    };
    const extraCat = v => {
      if (/^[脏腑气血筋脉骨髓]会/.test(v)) return /八会穴/;
      if (/^通/.test(v)) return /八脉交会穴/;
      if (/募穴$/.test(v)) return /募穴/;
      if (/下合穴$/.test(v)) return /下合穴/;
      if (/背俞$/.test(v)) return /背俞穴/;
      return null;
    };
    Object.keys(EXTRA).forEach(c => {
      const list = map[c];
      if (!list) return;
      EXTRA[c].forEach(v => {
        const cat = extraCat(v);
        const hit = cat ? list.find(x => cat.test(x.label)) : null;
        if (hit) hit.label += ' · ' + v;
        else list.push({ label: v, gloss: '' });
      });
    });

    return map;
  })();

  function specialHTML(code) {
    const list = SPECIAL[code];
    const mid = code.replace(/\d+$/, '');
    if (!list || !list.length) {
      return '<span class="sp-empty">该穴不属于通行的特定穴分类（五输 / 原 / 络 / 郄 / 募 / 背俞 / 八会 / 八脉交会 / 下合穴）。</span>';
    }
    const STAGE_IDX = { '井穴': 0, '荥穴': 1, '输穴': 2, '经穴': 3, '合穴': 4 };
    return '<div class="sp-list">' + list.map(x => {
      let label = x.label;
      if (/^五输穴/.test(label) && WX.shuElement) {
        const stage = (label.split('·')[1] || '').trim();
        const el = WX.shuElement(mid, STAGE_IDX[stage]);
        if (el) label += `（${el}）`;
      }
      return `<div class="sp-item"><span class="sp-tag">${label}</span>${x.gloss || ''}</div>`;
    }).join('') + '</div>';
  }

  /* ---------- 骨性参照：Acu361 最近骨 + 距离 ---------- */
  const ORD = { First: 1, Second: 2, Third: 3, Fourth: 4, Fifth: 5, Sixth: 6, Seventh: 7, Eighth: 8, Ninth: 9, Tenth: 10, Eleventh: 11, Twelfth: 12 };
  const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  const FINGER = { 1: '拇指', 2: '食指', 3: '中指', 4: '无名指', 5: '小指' };
  const SEG = { Distal: '远节', Middle: '中节', Proximal: '近节' };
  const BONE_ZH = {
    'Frontal bone': '额骨', 'Parietal bone': '顶骨', 'Temporal bone': '颞骨',
    'Occipital bone': '枕骨', 'Mandible': '下颌骨', 'Maxilla': '上颌骨',
    'Zygomatic bone': '颧骨', 'Nasal bone': '鼻骨', 'Hyoid bone': '舌骨',
    'Hip bone': '髋骨', 'Scapula': '肩胛骨', 'Femur': '股骨', 'Sacrum': '骶骨',
    'Tibia': '胫骨', 'Humerus': '肱骨', 'Radius': '桡骨', 'Ulna': '尺骨',
    'Fibula': '腓骨', 'Clavicle': '锁骨', 'Calcaneus': '跟骨', 'Talus': '距骨',
    'Navicular bone': '足舟骨', 'Pisiform bone': '豌豆骨', 'Lunate bone': '月骨',
    'Trapezium bone': '大多角骨', 'Coccyx': '尾骨', 'Patella': '髌骨',
    'Xiphoid process': '胸骨剑突', 'Body of sternum': '胸骨体',
    'Manubrium of sternum': '胸骨柄', 'Upper medial incisor': '上颌中切牙',
    'Upper first premolar': '上颌第一前磨牙'
  };

  function boneZh(raw) {
    if (!raw) return '';
    let name = String(raw).trim();
    let side = '';
    if (/\.l$/.test(name)) { side = '（左）'; name = name.slice(0, -2); }
    else if (/\.r$/.test(name)) { side = '（右）'; name = name.slice(0, -2); }

    let m;
    if ((m = name.match(/^(\w+) rib$/)) && ORD[m[1]]) {
      return `第${CN[ORD[m[1]]]}肋${side}`;
    }
    if ((m = name.match(/^Vertebra ([CTL])(\d+)$/))) {
      const seg = { C: '颈椎', T: '胸椎', L: '腰椎' }[m[1]];
      return `第${m[2]}${seg}${side}`;
    }
    if (/^Atlas \(C1\)$/.test(name)) return `寰椎（C1）${side}`;
    if ((m = name.match(/^(\w+) (meta)(carpal|tarsal) bone$/)) && ORD[m[1]]) {
      const n = ORD[m[1]];
      return `第${n}${m[3] === 'carpal' ? '掌' : '跖'}骨${side}`;
    }
    if ((m = name.match(/^(Distal|Middle|Proximal) phalanx of (\w+) finger of (hand|foot)$/)) && ORD[m[2]]) {
      const n = ORD[m[2]];
      const seg = SEG[m[1]];
      return m[3] === 'hand'
        ? `${FINGER[n]}${seg}指骨${side}`
        : `足第${n}趾${seg}趾骨${side}`;
    }
    if (BONE_ZH[name]) return BONE_ZH[name] + side;
    return name + side;
  }

  function anatomyHTML(apData) {
    if (!apData || !apData.nearest_bone) {
      return '<span class="sp-empty">该穴为经外奇穴，暂无官方骨性距离数据。</span>';
    }
    const dist = apData.bone_distance_mm;
    const dTxt = (typeof dist === 'number' && isFinite(dist))
      ? `<span class="bone-mm">${dist.toFixed(1)} mm</span>` : '—';
    return `<span class="bone-row">最近骨性标志：<b>${boneZh(apData.nearest_bone)}</b><br/>`
      + `皮肤至该骨面直线距离：${dTxt}</span>`
      + '<span class="bone-note">数据为 Acu361 专家标注点与 Z-Anatomy 骨骼模型的最近距离，'
      + '反映该处体表到骨的厚度；<b>不等于</b>针刺深度，临床进针仍须按解剖层次与安全深度操作。</span>';
  }

  /* =========================================================
     五行 · 运气 面板
     ========================================================= */
  let wxYear = new Date().getFullYear();
  const WX_TIP = '以上为中医基础理论的配属与推算模型，仅供学习、对照与自我观察，不构成诊断或治疗建议。';

  const elChip = el => {
    if (!el) return '';
    const c = (WX.ELEMENT_COLOR && WX.ELEMENT_COLOR[el]) || '#dfe6ee';
    return `<span class="wx-el" style="color:${c};background:${c}22;border:1px solid ${c}55">${el}</span>`;
  };

  const pad2 = n => (n < 10 ? '0' + n : '' + n);

  function rangeText(s) {
    return `${pad2(s.from)}:00–${pad2(s.to)}:00`;
  }

  function renderShichen() {
    const box = document.getElementById('wx-shichen');
    if (!box) return;
    const sc = WX.shichen(new Date());
    const el = WX.elementOf(sc.meridian);

    const rows = WX.SHICHEN.map((s, i) => {
      const e = WX.elementOf(s.meridian);
      return `<tr data-meridian="${s.meridian}" class="${i === sc.index ? 'now' : ''}">
        <td><b>${s.zhi}时</b> <span class="dim">${rangeText(s)}</span></td>
        <td>${s.name}</td>
        <td>${elChip(e)}</td>
        <td class="dim">${s.tip}</td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div class="wx-now">
        <div>
          <div class="lbl">当前时辰</div>
          <div class="big">${sc.zhi}时</div>
        </div>
        <div>
          <div class="lbl">当令经脉</div>
          <div class="val">${sc.name} ${elChip(el)}</div>
        </div>
        <div>
          <div class="lbl">时间段</div>
          <div class="val">${rangeText(sc)}</div>
        </div>
        <div class="clock" id="wx-clock"></div>
      </div>
      <table class="wx-table wx-table-cards">
        <thead><tr><th>时辰</th><th>当令经脉</th><th>五行</th><th>理论提示</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="wx-note">
        子午流注认为十二经气血按时辰依次盛衰：<b>肺寅大卯胃辰宫，脾巳心午小未中，申膀酉肾心包戌，亥焦子胆丑肝通</b>。
        点击任意一行，可在图谱中查看该经循行。${WX_TIP}
      </div>`;

    box.querySelectorAll('tr[data-meridian]').forEach(tr => {
      tr.addEventListener('click', () => {
        if (window.SHELL && window.SHELL.setReturn) {
          window.SHELL.setReturn(wxReturnCtx(wxTabCurrent));
        }
        closeWuxing();
        keepReturnFor = tr.dataset.meridian;
        selectMeridian(tr.dataset.meridian);
      });
    });
    tickClock();
  }

  /* ---------- 今日开穴（纳子法：虚补母、实泻子） ---------- */
  function acuChip(code) {
    const d = byCode.get(code);
    const name = d ? d.n : code;
    return `<button class="op-chip" data-code="${code}" title="在 3D 中选中${name}">${name}<i>${code}</i></button>`;
  }

  function renderKaixue() {
    const box = document.getElementById('wx-kaixue');
    if (!box || !WX.naZi) return;
    const now = WX.naZi(new Date());
    const sc = now.shichen;
    const mname = (byId.get(now.meridian) || {}).name || now.meridian;

    const rows = WX.SHICHEN.map(s => {
      const bx = WX.buXie(s.meridian);
      const on = s.zhi === sc.zhi;
      return `<tr class="${on ? 'now' : ''}">
        <td><b>${s.zhi}时</b> <span class="dim">${rangeText(s)}</span></td>
        <td>${s.name} ${elChip(bx.element)}</td>
        <td>${acuChip(bx.bu)} <span class="dim">${bx.buStage}·${bx.mother}</span></td>
        <td>${acuChip(bx.xie)} <span class="dim">${bx.xieStage}·${bx.child}</span></td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div class="wx-now">
        <div>
          <div class="lbl">当前时辰</div>
          <div class="big">${sc.zhi}时</div>
        </div>
        <div>
          <div class="lbl">当令经脉</div>
          <div class="val">${sc.name} ${elChip(now.element)}</div>
        </div>
        <div>
          <div class="lbl">时间段</div>
          <div class="val">${rangeText(sc)}</div>
        </div>
        <div class="clock" id="wx-clock2"></div>
      </div>

      <div class="kx-pair">
        <div class="kx-card bu">
          <div class="kx-tag">虚证 · 补其母</div>
          <div class="kx-acu">${acuChip(now.bu)}</div>
          <div class="kx-sub">${mname}属${now.element}，母行${now.mother} → 取${now.buStage}穴</div>
        </div>
        <div class="kx-card xie">
          <div class="kx-tag">实证 · 泻其子</div>
          <div class="kx-acu">${acuChip(now.xie)}</div>
          <div class="kx-sub">${mname}属${now.element}，子行${now.child} → 取${now.xieStage}穴</div>
        </div>
      </div>

      <div class="wx-table-title" style="margin-top:16px">十二时辰 · 纳子法开穴</div>
      <table class="wx-table wx-table-cards">
        <thead><tr><th>时辰</th><th>当令经脉</th><th>补母穴（虚）</th><th>泻子穴（实）</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>

      <div class="wx-note">
        纳子法以十二时辰配十二经，当令时辰取该经的<b>补母穴</b>（虚证）或<b>泻子穴</b>（实证），
        依据《难经·六十九难》“虚则补其母，实则泻其子”。另有<b>纳甲法</b>按日干值日开穴，体系不同，此处未采用。<br/>
        时间针法属传统理论，疗效证据有限，仅供学习对照；针刺须由执业医师操作。${WX_TIP}
      </div>`;

    box.querySelectorAll('.op-chip').forEach(b => {
      b.addEventListener('click', e => {
        e.stopPropagation();
        if (window.SHELL && window.SHELL.setReturn) {
          window.SHELL.setReturn(wxReturnCtx(wxTabCurrent));
        }
        closeWuxing();
        jumpToPoint(b.dataset.code);
      });
    });
    tickClock();
  }

  function tickClock() {
    const d = new Date();
    const t = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    ['wx-clock', 'wx-clock2'].forEach(id => {
      const c = document.getElementById(id);
      if (c) c.textContent = t;
    });
  }

  function renderWuxing() {
    const box = document.getElementById('wx-wuxing');
    if (!box) return;
    const rows = WX.WUXING_TABLE.map(r => {
      const mid = (MERIDIANS.find(m => r.meridian.includes(m.name)) || {}).id || '';
      return `
      <tr${mid ? ` data-meridian="${mid}"` : ''}>
        <td>${elChip(r.el)}</td>
        <td>${r.zang}</td>
        <td>${r.fu}</td>
        <td class="dim">${r.meridian}</td>
        <td>${r.season}</td>
        <td>${r.climate}</td>
        <td>${r.taste}</td>
        <td>${r.color}</td>
        <td>${r.emotion}</td>
        <td>${r.body}</td>
        <td>${r.orifice}</td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <table class="wx-table">
        <thead><tr>
          <th>五行</th><th>五脏</th><th>六腑</th><th>对应经脉</th>
          <th>季</th><th>气候</th><th>五味</th><th>五色</th><th>五志</th><th>五体</th><th>官窍</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="wx-note">
        <b>相生</b>：木生火 → 火生土 → 土生金 → 金生水 → 水生木。<br/>
        <b>相克</b>：木克土 → 土克水 → 水克火 → 火克金 → 金克木。<br/>
        <b>五输穴五行</b>：阴经井木、荥火、输土、经金、合水；阳经井金、荥水、输木、经火、合土。
        穴位详情里的「五输穴」标签已标出各自的五行。${WX_TIP}
      </div>`;
    // 五行总览：点「对应经脉」跳到 3D 该经，同样带返回入口
    box.querySelectorAll('tr[data-meridian]').forEach(tr => {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', () => {
        if (window.SHELL && window.SHELL.setReturn) {
          window.SHELL.setReturn(wxReturnCtx(wxTabCurrent));
        }
        closeWuxing();
        keepReturnFor = tr.dataset.meridian;
        selectMeridian(tr.dataset.meridian);
      });
    });
  }

  function renderYunqi() {
    const box = document.getElementById('wx-yunqi');
    if (!box) return;
    const nowYear = new Date().getFullYear();
    const isNow = wxYear === nowYear;
    const q = WX.yunqi(new Date(wxYear, 6, 1));
    const qNow = isNow ? WX.yunqi(new Date()) : null;
    const curQi = qNow ? qNow.curQi : 0;
    const curYun = qNow ? qNow.curYun : 0;

    const QI_STEP_NAME = ['初之气', '二之气', '三之气', '四之气', '五之气', '终之气'];

    const qiRows = q.mainQi.map((m, i) => {
      const k = q.keQi[i];
      const step = i + 1;
      return `<tr class="${step === curQi ? 'now' : ''}">
        <td>${QI_STEP_NAME[i]}${step === curQi ? ' <span class="dim">（当前）</span>' : ''}</td>
        <td>${m.qi} ${elChip(m.el)}</td>
        <td>${k.qi} ${elChip(k.el)}</td>
      </tr>`;
    }).join('');

    const yunRows = q.mainYun.map((m, i) => {
      const k = q.keYun[i];
      const step = i + 1;
      return `<tr class="${step === curYun ? 'now' : ''}">
        <td>${m.name}${step === curYun ? ' <span class="dim">（当前）</span>' : ''}</td>
        <td>${m.tone} ${elChip(m.el)}</td>
        <td>${k.tone} ${elChip(k.el)} <span class="dim">${k.state}</span></td>
      </tr>`;
    }).join('');

    const gridCells = `
      <div class="wx-cell">
        <div class="lbl">岁运</div>
        <div class="val">${elChip(q.yunEl)} ${q.yunState}</div>
        <div class="sub">${q.ganzhi.gan}年化${q.yunEl}</div>
      </div>
      <div class="wx-cell">
        <div class="lbl">司天</div>
        <div class="val">${q.sitian} ${elChip(q.sitianEl)}</div>
        <div class="sub">三之气 · 上半年主气</div>
      </div>
      <div class="wx-cell">
        <div class="lbl">在泉</div>
        <div class="val">${q.zaquan} ${elChip(q.zaquanEl)}</div>
        <div class="sub">终之气 · 下半年主气</div>
      </div>
      ${isNow ? `
      <div class="wx-cell">
        <div class="lbl">当前主气</div>
        <div class="val">${qNow.mainQi[curQi - 1].qi}</div>
        <div class="sub">第 ${curQi} 步 · ${QI_STEP_NAME[curQi - 1]}</div>
      </div>
      <div class="wx-cell">
        <div class="lbl">当前客运</div>
        <div class="val">${qNow.keYun[curYun - 1].tone} · ${qNow.keYun[curYun - 1].el}</div>
        <div class="sub">${qNow.keYun[curYun - 1].state} · 第 ${curYun} 运</div>
      </div>` : `
      <div class="wx-cell">
        <div class="lbl">运气年起点</div>
        <div class="val">大寒（1/20 前后）</div>
        <div class="sub">日期为近似值，以节气交接为准</div>
      </div>`}`;

    box.innerHTML = `
      <div class="wx-year-nav">
        <button class="tool" id="wx-prev" title="上一年">‹</button>
        <input id="wx-year" type="number" min="1900" max="2200" value="${wxYear}" />
        <button class="tool" id="wx-next" title="下一年">›</button>
        <span class="dim" style="font-size:12px;color:var(--txt-faint)">${q.ganzhi.name}年</span>
      </div>
      <div class="wx-grid">${gridCells}</div>

      <div class="wx-table-title">六气六步（主气固定 / 客气随司天）</div>
      <table class="wx-table">
        <thead><tr><th>步</th><th>主气</th><th>客气</th></tr></thead>
        <tbody>${qiRows}</tbody>
      </table>

      <div class="wx-table-title" style="margin-top:16px">五运五步（主运固定 / 客运随岁运）</div>
      <table class="wx-table">
        <thead><tr><th>步</th><th>主运</th><th>客运</th></tr></thead>
        <tbody>${yunRows}</tbody>
      </table>

      <div class="wx-note">
        推算口径：天干化五运（甲己土、乙庚金、丙辛水、丁壬木、戊癸火），阳干为太过、阴干为不及；
        地支定司天（子午少阴、丑未太阴、寅申少阳、卯酉阳明、辰戌太阳、巳亥厥阴），司天对宫为在泉。
        运气年以大寒为界，页面日期按每年 1 月 20 日近似，实际以节气交接为准。${WX_TIP}
      </div>`;

    const input = document.getElementById('wx-year');
    const setYear = y => {
      wxYear = clamp(y, 1900, 2200);
      renderYunqi();
    };
    document.getElementById('wx-prev').addEventListener('click', () => setYear(wxYear - 1));
    document.getElementById('wx-next').addEventListener('click', () => setYear(wxYear + 1));
    if (input) {
      input.addEventListener('change', () => {
        const v = parseInt(input.value, 10);
        if (isFinite(v)) setYear(v);
      });
    }
  }

  const WX_TAB_NAMES = {
    shichen: '子午流注', kaixue: '今日开穴', wuxing: '五行总览',
    yunqi: '五运六气', demo: '运行演示'
  };
  /* 跳 3D 时记下的来源（「‹ 返回…」按钮文案用），定义在文件顶部，前面的跳转逻辑也要用 */
  const wxReturnCtx = tab => ({ kind: 'wuxing', tab, label: '五行 · ' + (WX_TAB_NAMES[tab] || '') });
  let wxTabCurrent = 'shichen';

  function switchWxTab(tab) {
    wxTabCurrent = tab;
    document.querySelectorAll('#wx-tabs .wx-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.wxTab === tab);
    });
    const tabBar = document.getElementById('wx-tabs');
    const activeTab = document.querySelector('#wx-tabs .wx-tab.active');
    if (tabBar && activeTab) {
      tabBar.scrollLeft = Math.max(0, activeTab.offsetLeft - (tabBar.clientWidth - activeTab.offsetWidth) / 2);
    }
    ['shichen', 'kaixue', 'wuxing', 'yunqi', 'demo'].forEach(k => {
      const pane = document.getElementById('wx-' + k);
      if (pane) pane.hidden = k !== tab;
    });
    if (tab === 'shichen') renderShichen();
    else if (tab === 'kaixue') renderKaixue();
    else if (tab === 'wuxing') renderWuxing();
    else if (tab === 'yunqi') renderYunqi();
    const crumb = document.querySelector('#wx-modal .kn-current');
    if (crumb) crumb.textContent = WX_TAB_NAMES[tab] || tab;
  }

  let wxClockTimer = null;

  function openWuxing(tab) {
    const modal = document.getElementById('wx-modal');
    if (!modal) return;
    if (!WX.yunqi) return;
    // 打开五行面板 = 离开 3D 演示：收起轨迹与徽标，避免弹层后面还在放动画
    stopDemo();
    modal.hidden = false;
    switchWxTab(tab || 'shichen');
    const body = modal.querySelector('.wx-body');
    if (body) body.scrollTop = 0;
    clearInterval(wxClockTimer);
    wxClockTimer = setInterval(() => {
      if (document.getElementById('wx-clock')) tickClock();
    }, 1000);
  }

  function closeWuxing() {
    const modal = document.getElementById('wx-modal');
    if (modal) modal.hidden = true;
    clearInterval(wxClockTimer);
    wxClockTimer = null;
    stopDemo();
  }

  function resetWuxing() {
    switchWxTab('shichen');
    const body = document.querySelector('#wx-modal .wx-body');
    if (body) body.scrollTop = 0;
  }

  /* =========================================================
     呼吸 / 小周天 演示动画
     ========================================================= */
  const DEMO = { mode: null, t: 0, built: false, group: null, breath: null, orbit: null };
  let demoLabel = '';

  function setDemoText(t) {
    if (t === demoLabel) return;
    demoLabel = t;
    if (demoText) demoText.textContent = t;
  }

  function midPointOf(code) {
    const m = acuPoints.find(p => p.code === code && p.side === 'M');
    return m ? m.pos : null;
  }

  function buildDemo() {
    if (DEMO.built) return;
    DEMO.built = true;
    DEMO.group = new THREE.Group();
    DEMO.group.visible = false;
    scene.add(DEMO.group);

    /* ---------- 腹式呼吸 ---------- */
    const navel = midPointOf('CV8') || [0, 1010, 95];
    const belly = new THREE.Vector3(0, navel[1] + 34, navel[2] - 28);
    const b = new THREE.Group();

    const sphereGeo = new THREE.SphereGeometry(95, 28, 20);
    const shell = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({
      color: 0x5ee0c0, transparent: true, opacity: 0.16,
      depthWrite: false, depthTest: false, side: THREE.DoubleSide
    }));
    shell.position.copy(belly);
    shell.scale.set(0.9, 0.78, 0.5);
    shell.renderOrder = 12;
    b.add(shell);

    const wire = new THREE.Mesh(new THREE.SphereGeometry(96, 18, 12), new THREE.MeshBasicMaterial({
      color: 0x8ff0d8, wireframe: true, transparent: true,
      opacity: 0.32, depthWrite: false, depthTest: false
    }));
    wire.position.copy(belly);
    wire.scale.copy(shell.scale);
    wire.renderOrder = 13;
    b.add(wire);

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(9, 26, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffc15e, transparent: true, opacity: 0.9,
        depthWrite: false, depthTest: false
      })
    );
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, belly.y, navel[2] + 62);
    arrow.renderOrder = 14;
    b.add(arrow);

    const dia = new THREE.Mesh(
      new THREE.TorusGeometry(72, 3, 8, 44),
      new THREE.MeshBasicMaterial({
        color: 0x5ee0c0, transparent: true, opacity: 0.5,
        depthWrite: false, depthTest: false
      })
    );
    dia.rotation.x = Math.PI / 2;
    dia.position.set(0, 1230, 8);
    dia.renderOrder = 12;
    b.add(dia);

    b.visible = false;
    DEMO.group.add(b);
    DEMO.breath = { group: b, shell, wire, arrow, dia, baseY: belly.y, baseZ: belly.z, arrowZ: navel[2] + 62 };

    /* ---------- 小周天（任督循环） ---------- */
    const gvAll = acuPoints.filter(p => p.code.startsWith('GV') && p.side === 'M');
    // 后升只取 GV1…GV20（会阴/长强 → 脊背 → 百会）。
    // 必须按穴位序号排，不能按 pos[1] 排：GV21–GV28（前顶…龈交）在 y 上与
    // GV15–GV19 交错，按高度排会让光点在脑后与面部之间反复横跳；且百会是
    // 全头最高点，按高度排会被排到所有面部穴之后。
    const gvNo = p => parseInt(p.code.slice(2), 10) || 0;
    const gvUp = gvAll
      .filter(p => gvNo(p) <= 20)
      .sort((a, c) => gvNo(a) - gvNo(c))
      .map(p => p.pos);
    const cvAll = acuPoints.filter(p => p.code.startsWith('CV') && p.side === 'M')
      .sort((a, c) => c.pos[1] - a.pos[1]);          // 承浆 → 会阴
    const perineum = midPointOf('CV1') || cvAll[cvAll.length - 1].pos;
    const cvDown = cvAll.slice(0, -1).map(p => p.pos); // 承浆 → 会阴之前

    const o = new THREE.Group();
    const pv = arr => arr.map(p => new THREE.Vector3(p[0], p[1], p[2]));

    // 后升：会阴 → 长强 → 沿督脉 → 百会
    const backPts = pv([perineum, ...gvUp]);
    // 前降：百会 → 前顶 → 囟会 → 上星 → 神庭 → 印堂 → 承浆 → 沿任脉 → 会阴
    const headRoute = ['GV20', 'GV21', 'GV22', 'GV23', 'GV24', 'EX1'].map(midPointOf).filter(Boolean);
    const frontPts = pv([...headRoute, ...cvDown, perineum]);

    const backCurve = new THREE.CatmullRomCurve3(backPts, false, 'centripetal', 0.5);
    const frontCurve = new THREE.CatmullRomCurve3(frontPts, false, 'centripetal', 0.5);

    const tubeBack = new THREE.Mesh(
      new THREE.TubeGeometry(backCurve, 240, 4, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0xffb45e, transparent: true, opacity: 0.62,
        depthWrite: false, depthTest: false
      })
    );
    tubeBack.renderOrder = 11;
    const tubeFront = new THREE.Mesh(
      new THREE.TubeGeometry(frontCurve, 240, 4, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0x5ee0c0, transparent: true, opacity: 0.62,
        depthWrite: false, depthTest: false
      })
    );
    tubeFront.renderOrder = 11;
    o.add(tubeBack, tubeFront);

    /* 方向箭头：后段朝上、前段朝下 */
    const addArrows = (curve, color, us) => {
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.95,
        depthWrite: false, depthTest: false
      });
      us.forEach(u => {
        const p = curve.getPointAt(u);
        const t = curve.getTangentAt(u).normalize();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 12), mat);
        cone.position.copy(p);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t);
        cone.renderOrder = 13;
        o.add(cone);
      });
    };
    addArrows(backCurve, 0xffb45e, [0.32, 0.58, 0.82]);
    addArrows(frontCurve, 0x5ee0c0, [0.22, 0.5, 0.78]);

    const dotMat = () => new THREE.MeshBasicMaterial({
      color: 0xffe6a6, transparent: true, opacity: 1,
      depthWrite: false, depthTest: false
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), dotMat());
    dot.renderOrder = 15;
    o.add(dot);
    const trail = [];
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.SphereGeometry(7 - i, 12, 10), dotMat());
      t.material.opacity = 0.5 - i * 0.08;
      t.renderOrder = 15;
      o.add(t);
      trail.push(t);
    }

    o.visible = false;
    DEMO.group.add(o);
    DEMO.orbit = {
      group: o, back: backCurve, front: frontCurve, dot, trail,
      u: 0, uBack: backCurve.getLength(), uFront: frontCurve.getLength()
    };
    window.__demo = DEMO;
  }

  function startDemo(mode) {
    buildDemo();
    closeWuxing();
    // 演示会关掉五行弹层：记下来源，3D 左上角出现「‹ 返回五行 · 运行演示」，演示徽标里也有「↩ 返回五行」
    if (window.SHELL && window.SHELL.setReturn) {
      window.SHELL.setReturn(wxReturnCtx('demo'));
    }
    DEMO.mode = mode;
    DEMO.t = 0;
    DEMO.group.visible = true;
    DEMO.breath.group.visible = mode === 'breath';
    DEMO.orbit.group.visible = mode === 'orbit';
    if (mode === 'orbit') DEMO.orbit.u = 0;
    demoLabel = '';
    demoBadge.hidden = false;
    document.querySelectorAll('#region-group .tool').forEach(x => x.classList.remove('on'));

    if (mode === 'breath') {
      setDemoText('腹式呼吸：准备');
      flyTo([2050, 1180, 620], [0, 1120, 40], 900);
    } else {
      setDemoText('小周天：督脉升、任脉降');
      flyTo([2100, 1250, 280], [0, 1170, 0], 900);
    }
  }

  function stopDemo() {
    if (!DEMO.built) return;
    DEMO.mode = null;
    DEMO.group.visible = false;
    if (demoBadge) demoBadge.hidden = true;
    demoLabel = '';
    // 注意：这里不要清「‹ 返回五行」——startDemo 在 closeWuxing() 之后才设它，
    // 子午流注 / 开穴 / 五行总览的行点击也是先设返回再关面板，清了就再也回不去。
  }

  function updateDemo(dt) {
    if (!DEMO.mode) return;
    DEMO.t += dt;

    if (DEMO.mode === 'breath') {
      const b = DEMO.breath;
      const k = (Math.sin(DEMO.t * Math.PI * 2 / 8 - Math.PI / 2) + 1) / 2; // 0→1→0
      const dy = 6 * k, dz = 12 * k;
      b.shell.scale.set(0.9 + 0.06 * k, 0.78 + 0.04 * k, 0.5 + 0.2 * k);
      b.wire.scale.copy(b.shell.scale);
      b.shell.position.set(0, b.baseY + dy, b.baseZ + dz);
      b.wire.position.copy(b.shell.position);
      b.arrow.position.set(0, b.baseY + dy, b.arrowZ + dz);
      b.arrow.scale.setScalar(0.65 + 0.7 * k);
      b.arrow.material.opacity = 0.2 + 0.75 * k;
      b.dia.position.y = 1230 - 15 * k;
      const inhale = Math.cos(DEMO.t * Math.PI * 2 / 8 - Math.PI / 2) > 0;
      setDemoText(inhale ? '吸气：膈肌下降 · 腹壁向前隆起' : '呼气：膈肌回升 · 腹壁回落');
      return;
    }

    const o = DEMO.orbit;
    o.u = (o.u + dt * 0.085) % 1;
    const frac = o.uBack / (o.uBack + o.uFront);
    let p = null;
    if (o.u < frac) {
      p = o.back.getPointAt(o.u / frac);
      setDemoText('督脉 · 沿脊背自下而上（后 → 上）');
    } else {
      p = o.front.getPointAt((o.u - frac) / (1 - frac));
      setDemoText('任脉 · 沿胸腹自上而下（前 → 下）');
    }
    o.dot.position.copy(p);
    for (let i = 0; i < o.trail.length; i++) {
      const uu = (o.u - (i + 1) * 0.011 + 1) % 1;
      const q = uu < frac ? o.back.getPointAt(uu / frac) : o.front.getPointAt((uu - frac) / (1 - frac));
      o.trail[i].position.copy(q);
    }
  }

  /* 常用配伍（教材通行配伍，见 js/peiwu.js） */
  function peiwuHTML(code) {
    const PEI = window.PEIWU;
    if (!PEI) return '—';
    const list = PEI.forCode(code);
    if (!list.length) {
      return '<span class="pw-empty">本穴暂无收录的常用配伍。可按本经、表里经、同名经、上下、前后、左右等原则配穴。</span>';
    }
    const items = list.map(p => `
      <div class="pw-item">
        <div class="pw-head"><span class="pw-type">${p.type}</span><b>${p.title}</b></div>
        <div class="pw-chips">${p.pts.map(pt =>
          `<button class="pw-chip${pt.c === code ? ' self' : ''}" data-code="${pt.c}" title="在 3D 中选中${pt.n}">${pt.n}<i>${pt.c}</i></button>`
        ).join('<span class="pw-plus">+</span>')}</div>
        <div class="pw-use">${p.use}</div>
      </div>`).join('');
    return items + '<div class="pw-note">配伍属《针灸学》教材通行分类与传统对穴，<b>不属于</b> GB/T 12346-2021（该标准只规定名称与定位）；点穴位名可在 3D 中选中该穴。</div>';
  }

  function showPointDetail(code) {
    const d = byCode.get(code);
    const ap = (markersByCode.get(code) || [])[0];
    const apData = ap ? ap.userData.ap : null;
    if (!d && !apData) return;

    document.getElementById('detail-empty').hidden = true;
    document.getElementById('detail-meridian').hidden = true;
    document.getElementById('detail-body').hidden = false;

    const name = d ? d.n : apData.name_zh;
    const pinyin = d ? d.p : apData.name_pinyin;
    const mid = d ? d.m : (apData ? apData.meridian : '');
    const m = byId.get(mid) || {};

    setText('d-code', code);
    setText('d-name', name);
    setText('d-pinyin', pinyin || '');
    setText('d-loc', d ? d.loc : '（该穴详情待补充）');
    const spEl = document.getElementById('d-special');
    if (spEl) spEl.innerHTML = specialHTML(code);
    setText('d-find', d ? makeFind(d) : '');
    const anEl = document.getElementById('d-anatomy');
    if (anEl) anEl.innerHTML = anatomyHTML(apData);
    setText('d-eff', d ? d.eff : '—');
    setText('d-ind', d ? d.ind : '—');
    const pwEl = document.getElementById('d-peiwu');
    if (pwEl) {
      pwEl.innerHTML = peiwuHTML(code);
      pwEl.querySelectorAll('.pw-chip[data-code]').forEach(b => {
        b.addEventListener('click', () => jumpToPoint(b.dataset.code));
      });
    }
    setText('d-pain', d ? painInfo(d) : '—');
    setText('d-ops', d ? genOps(d) : '');
    setText('d-mname', (m.name || '') + (WX.elementOf && WX.elementOf(mid) ? ` · ${WX.elementOf(mid)}` : ''));

    const dot = document.getElementById('d-mdot');
    dot.style.background = m.color || '#4fd1ff';
    dot.style.boxShadow = `0 0 9px ${m.color || '#4fd1ff'}`;
    document.getElementById('d-meridian').dataset.id = mid;
    document.getElementById('d-flow').dataset.id = mid;

    // 手机端：点穴后自动滑到详情面板（跨面板“定位”跳转时不抢镜头，先看 3D）
    if (window.innerWidth <= 900) {
      if (suppressDetailScroll) {
        suppressDetailScroll = false;
      } else {
        const panel = document.getElementById('detail');
        if (panel) setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      }
    }
  }

  function showMeridianDetail(m) {
    if (!m) return;
    document.getElementById('detail-empty').hidden = true;
    document.getElementById('detail-body').hidden = true;
    document.getElementById('detail-meridian').hidden = false;

    const isEx = m.id === 'EX';
    setText('dm-code', m.code);
    setText('dm-name', m.name);
    setText('dm-sub', isEx
      ? `共 ${m.count} 穴 · 不在十四经循行之内`
      : `${m.view === 'b' ? '背侧' : '前侧'} · 共 ${m.count} 穴${WX.elementOf && WX.elementOf(m.id) ? ` · 五行属${WX.elementOf(m.id)}` : ''}`);
    setText('dm-desc', m.desc || '');
    setText('dm-count', m.count);

    const codeEl = document.getElementById('dm-code');
    codeEl.style.color = m.color;
    codeEl.style.borderColor = m.color + '88';
    codeEl.style.background = m.color + '22';

    const pts = DETAIL.filter(p => p.m === m.id).sort((a, b) => a.i - b.i);
    const wrap = document.getElementById('dm-points');
    wrap.innerHTML = pts.map(p =>
      `<button class="dm-chip" data-code="${p.c}">${p.n}<i>${p.c}</i></button>`).join('');
    wrap.querySelectorAll('.dm-chip').forEach(el => {
      el.addEventListener('click', () => selectPoint(el.dataset.code, { focus: false }));
    });
    // 经外奇穴没有循行可播
    const play = document.getElementById('dm-play');
    play.dataset.id = isEx ? '' : m.id;
    play.hidden = isEx;
  }

  function showEmptyDetail() {
    document.getElementById('detail-body').hidden = true;
    document.getElementById('detail-meridian').hidden = true;
    document.getElementById('detail-empty').hidden = false;
  }

  function setText(id, t) { const el = document.getElementById(id); if (el) el.textContent = t; }

  /* 全屏经脉下拉：直接浮在工具条「经脉」按钮下方，复用侧栏下拉的紧凑行样式 */
  function positionImmMenu() {
    const btn = document.getElementById('btn-imm-meridian');
    const menu = document.getElementById('imm-menu');
    if (!btn || !menu) return;
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.min(300, vw - 16);
    const left = Math.max(8, Math.min(r.left, vw - w - 8));
    const top = Math.round(r.bottom + 6);
    menu.style.width = w + 'px';
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    menu.style.maxHeight = Math.max(140, Math.min(352, vh - top - 12)) + 'px';
  }
  /* 侧栏经脉下拉的收起逻辑：aria / 触发器状态一起复位，避免只藏面板留下「已展开」样式 */
  function closeSideMenu() {
    const pm = document.getElementById('m-menu');
    if (!pm) return;
    pm.hidden = true;
    const pt = document.getElementById('m-trigger');
    const pp = document.getElementById('m-picker');
    if (pt) pt.setAttribute('aria-expanded', 'false');
    if (pp) pp.classList.remove('open');
  }
  function setImmMenu(open) {
    const menu = document.getElementById('imm-menu');
    const btn = document.getElementById('btn-imm-meridian');
    const app = document.querySelector('.app');
    const on = !!open && !!(app && app.classList.contains('immersive'));
    if (!menu) return;
    if (on) {
      closeSideMenu();                   // 侧栏下拉与全屏下拉不同时出现
      positionImmMenu();
      menu.hidden = false;
      syncMeridianPicker();
      const act = menu.querySelector('.m-opt.active');
      if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    } else {
      menu.hidden = true;
    }
    if (btn) {
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      btn.classList.toggle('on', on);
    }
  }
  function immMenuOpen() {
    const menu = document.getElementById('imm-menu');
    return !!(menu && !menu.hidden);
  }

  /* 3D 全屏：手机竖屏时隐藏侧栏与详情，只保留人体与工具条 */
  function setImmersive(on) {
    const app = document.querySelector('.app');
    if (!app) return;
    if (on) window.scrollTo(0, 0);   // 全屏是 fixed 层：先回到顶部，避免页面停留在详情区
    app.classList.toggle('immersive', on);
    document.body.classList.toggle('immersive-lock', on);
    // 进出全屏都把侧栏下拉收起，避免退出后弹层还挂在半空
    closeSideMenu();
    if (!on) setImmMenu(false);
    else {
      const tb = document.querySelector('.stage-toolbar');
      if (tb) tb.scrollLeft = 0;     // 「经脉」入口在工具条最左侧，进入全屏先归位
    }
    const btn = document.getElementById('btn-immersive');
    if (btn) {
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.title = on ? '退出全屏（Esc）' : '全屏查看人体';
      const label = btn.querySelector('.imm-label');
      if (label) label.textContent = on ? '退出' : '全屏';
    }
    if (typeof syncTabBarHeight === 'function') syncTabBarHeight();
    setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 320);
  }

  /* 底部 Tab 实测高度：3D 页面（含全屏）在手机上要在底部给它让位。
     只写 --tab-h，供 .app / .shell-scroll 的底部留白使用。
     注意：千万别把 --app-bottom 也写成 Tab 高度——原生按 --app-bottom 给 Tab 自己加
     padding-bottom，写进去就成了「测高度→抬高自己→再测更高」的自反馈，每点一次底栏
     就多出 65px 空白（曾导致手机上界面一路往上跑）。--app-bottom 只由原生安全区负责。 */
  function syncTabBarHeight() {
    const nav = document.getElementById('shell-nav');
    const h = (nav && window.innerWidth <= 900) ? Math.round(nav.getBoundingClientRect().height) : 0;
    const st = document.documentElement.style;
    if (st.getPropertyValue('--tab-h') !== h + 'px') st.setProperty('--tab-h', h + 'px');
  }

  /* 手机浏览器地址栏伸缩 / 安卓键盘：用真实 innerHeight 更新页面高度变量 */
  function syncViewportHeight() {
    const st = document.documentElement.style;
    const h = Math.round(window.innerHeight);
    st.setProperty('--app-h', h + 'px');
    if (window.innerWidth > 900) st.setProperty('--narrow-h', h + 'px');
  }

  const FIND_CURATED = {
    'LI4': '简便取穴：将拇指与食指自然并拢，虎口处肌肉隆起的最高点即是合谷，按压有明显酸胀感。',
    'ST36': '简便取穴：屈膝，用同侧手掌心盖住膝盖骨，中指尖所指处旁开一横指即是；或犊鼻下3寸、胫骨外侧一横指。',
    'PC6': '简便取穴：握拳屈腕，掌侧两条肌腱之间、腕横纹上2寸，按压可有酸麻感向手指放射。',
    'SP6': '简便取穴：内踝尖直上4横指（3寸），胫骨内侧缘后方凹陷处；孕妇慎用。',
    'LR3': '简便取穴：沿足背第1、2趾缝向上推，至两骨结合部前方凹陷处，按之酸胀即是。',
    'GV20': '简便取穴：两耳尖连线与头部正中线的交点，按之微凹处。',
    'KI1': '简便取穴：卷足时，足底前部凹陷最深处（足底人字纹交点）。',
    'LI20': '简便取穴：鼻翼外缘中点旁、鼻唇沟中；沿鼻翼向外可摸到凹陷。',
    'BL1': '简便取穴：闭眼，目内眦角稍上方凹陷处；此穴操作宜轻柔。',
    'GB20': '简便取穴：后脑勺下方、两条大筋外侧的凹陷处，大致与耳垂平齐。',
    'BL40': '简便取穴：屈膝，腘窝横纹中点，两筋之间。',
    'CV17': '简便取穴：两乳头连线的中点，平第4肋间隙。',
    'CV8': '即肚脐中央（神阙）。',
    'GV26': '即人中沟上1/3与下2/3的交点处。',
    'LU7': '简便取穴：两手虎口交叉，一手食指压在另一手桡骨茎突上，食指尖端到达的凹陷处。',
    'SI3': '简便取穴：握拳，小指侧掌横纹尽头、赤白肉际处。',
    'TE5': '简便取穴：腕背横纹上2寸，尺桡骨之间，与内关前后相对。',
    'GB21': '简便取穴：大椎与肩峰连线的中点，肩部最高处。',
    'GB30': '简便取穴：侧卧屈髋，股骨大转子最高点与骶管裂孔连线的外1/3处。',
    'SP10': '简便取穴：屈膝，用掌心按住膝盖骨，拇指所指处即是血海。',
    'HT7': '简便取穴：握拳屈腕，腕横纹尺侧端、尺侧腕屈肌腱桡侧凹陷处。',
    'KI3': '简便取穴：内踝尖与跟腱之间的凹陷处，可触及胫后动脉搏动。'
  };

  function makeFind(p) {
    if (FIND_CURATED[p.c]) {
      return FIND_CURATED[p.c] + '取穴时体位放松、充分暴露，左右两侧对照更易确认。';
    }
    const loc = p.loc || '';
    const tips = [];
    if (/指甲角|趾甲角/.test(loc)) tips.push('沿指（趾）甲角外缘旁开约 1 分（0.1 寸）取穴，可用指甲轻掐定位。');
    if (/两筋|肌腱之间|肌腱.{0,4}之间/.test(loc)) tips.push('屈伸关节使肌腱凸显，于两筋之间的凹陷处取穴，按之酸胀。');
    if (/横纹/.test(loc)) tips.push('活动关节找到横纹，在横纹中 / 上 / 下按定位描述取穴。');
    if (/凹陷/.test(loc)) tips.push('在所述骨缝、肌间隙中触摸凹陷，按压有明显酸胀感处即穴。');
    if (/旁开|寸/.test(loc)) tips.push('“寸”为同身寸：本人拇指指间关节宽为 1 寸，四指并拢为 3 寸。');
    if (/乳头|脐|胸骨|锁骨|髂|棘突|肋间隙|内踝|外踝|跟腱|腓骨|胫骨|肱骨|尺骨|桡骨|肩峰|耳屏|乳突|下颌角|眉|目|鼻|瞳孔/.test(loc)) {
      tips.push('先摸清上述骨性 / 体表标志，再按方位与距离确定位置，比单纯目测更准。');
    }
    if (!tips.length) tips.push('先找到定位描述中的骨性标志或肌腱，再用指腹循按，遇凹陷、条索或明显酸胀点即为穴位。');
    tips.push('取穴时体位放松、充分暴露，左右对照可帮助确认。');
    return tips.join('');
  }

  function genOps(p) {
    const isHead = p.part === 'head' || /头|面|耳|目|鼻|口|颊/.test(p.loc || '');
    const isHandFoot = /指甲角|趾甲角|掌|足底|足心/.test(p.loc || '');
    let base;
    if (isHead) base = '以食指或中指指腹轻柔按揉 1～2 分钟，力度适中；头面部不宜重压。';
    else if (isHandFoot) base = '以拇指指甲或指腹点按 1～2 分钟，力度由轻到重，以酸胀为度。';
    else base = '以拇指指腹垂直按压或按揉 1～3 分钟，以局部酸胀为度；可配合艾灸 5～10 分钟。';
    return base + '（保健参考，具体诊疗请遵医嘱。）';
  }

  /* ---------- 按之疼痛可能提示 ---------- */
  const PAIN_CURATED = {
    'LI4': '合谷压痛常见于头面部问题（牙痛、头痛、鼻炎、咽喉痛）、外感初起，或手部劳损；孕妇不宜强刺激。',
    'ST36': '足三里压痛多与脾胃虚弱、消化不良、腹胀腹泻、下肢疲劳有关；久病体虚者也常见酸软。',
    'PC6': '内关压痛常提示心神不宁、胸闷心悸、胃气上逆（恶心、晕车、反酸）。',
    'SP6': '三阴交压痛常见于妇科/泌尿问题、脾虚湿盛、失眠；孕妇禁用。',
    'LR3': '太冲压痛多与肝气郁结、情绪紧张、头痛眩晕、月经不调有关。',
    'GV20': '百会压痛或胀痛常与头痛、失眠、血压波动、阳气不足有关。',
    'KI1': '涌泉压痛常见于肾气不足、失眠、足底疲劳。',
    'BL23': '肾俞压痛常提示腰肌劳损或肾气不足（腰膝酸软、夜尿多）。',
    'BL13': '肺俞压痛常与咳嗽、外感、呼吸系统不适有关。',
    'CV17': '膻中压痛常与胸闷、气滞、情绪抑郁、心悸有关。',
    'GB20': '风池压痛常与颈项劳损、外感头痛、血压波动有关。',
    'LI11': '曲池压痛常与热证、皮肤问题（湿疹/痤疮）、上肢劳损有关。',
    'ST25': '天枢压痛常与肠道功能紊乱（便秘或腹泻）、腹胀有关。',
    'SP10': '血海压痛常与血瘀、月经不调、皮肤瘙痒有关。',
    'GB21': '肩井压痛常与肩颈劳损、情绪紧张、久坐低头有关。',
    'BL40': '委中压痛常与腰背痛、下肢劳损、久坐有关。',
    'LU7': '列缺压痛常与头项强痛、外感咳嗽、腕部劳损有关。',
    'HT7': '神门压痛常与失眠、心悸、焦虑有关。',
    'KI3': '太溪压痛常与肾虚、腰痛、耳鸣、失眠有关。',
    'ST44': '内庭压痛常与胃火（口臭、齿痛、便秘）有关。'
  };

  const CHANNEL_HINT = {
    LU: '肺与呼吸系统', LI: '大肠与头面', ST: '胃与消化', SP: '脾与运化水湿',
    HT: '心与神志', SI: '小肠与肩颈', BL: '膀胱、腰背与脏腑背俞',
    KI: '肾与生殖泌尿', PC: '心包与心胸', TE: '三焦与水液代谢',
    GB: '胆与偏头、筋', LR: '肝与情志', CV: '任脉（妇科/下焦/元气）',
    GV: '督脉（脊柱/脑）', EX: '局部'
  };

  const BEISHU_CODES = new Set(['BL13', 'BL14', 'BL15', 'BL18', 'BL19', 'BL20', 'BL21', 'BL22', 'BL23', 'BL25', 'BL27', 'BL28']);

  function painInfo(p) {
    if (PAIN_CURATED[p.c]) {
      return PAIN_CURATED[p.c] + '（压痛仅为参考，不能单凭它诊断。）';
    }
    if (BEISHU_CODES.has(p.c)) {
      const organ = p.n.replace(/俞$/, '');
      return `背俞穴是脏腑之气输注于背部的部位，${p.n}压痛常提示「${organ}」功能失调，或背部经筋劳损、受寒。压痛仅为参考，不能单凭它诊断。`;
    }
    const hint = CHANNEL_HINT[p.m] || '相应经脉';
    let local = '';
    if (/腕|掌|指|手背|肘|臂/.test(p.loc || '')) local = '，也常见于上肢/手腕劳损（久用鼠标、手机）';
    else if (/踝|足|趾|跟|小腿|膝/.test(p.loc || '')) local = '，也常见于下肢/足踝劳损或受寒';
    else if (/颈|项|肩|背|腰/.test(p.loc || '')) local = '，也常见于久坐、低头导致的颈肩腰劳损';
    return `按压${p.n}出现明显疼痛或酸胀，常与「${hint}」相关的不适有关${local}；也可能只是按压力度过大。压痛仅为参考，不能单凭它诊断。`;
  }

  /* =========================================================
     UI
     ========================================================= */
  function buildUI() {
    const wrap = document.getElementById('meridian-list');
    wrap.innerHTML = MERIDIANS.map(m => `
      <div class="m-item" data-id="${m.id}" style="--mc:${m.color}">
        <span class="m-swatch"></span>
        <div class="m-info">
          <span class="m-name">${m.name}</span>
          <span class="m-sub">${m.code} · ${m.view === 'b' ? '背侧' : '前侧'}</span>
        </div>
        <span class="m-count">${m.count}</span>
      </div>`).join('');
    wrap.querySelectorAll('.m-item').forEach(el => {
      el.addEventListener('click', () => {
        selectMeridian(el.dataset.id);
        setImmMenu(false);   // 全屏下拉打开时，选完经脉就收起，马上能看到人体
      });
    });
    buildMeridianSelect();
    setText('meridian-count', '14 经 + 2 奇穴');
    setText('stat-points', DETAIL.length);
  }

  /* 十四经脉下拉：按前侧 / 背侧 / 任督分组，选中即与点列表等价地高亮整条经脉。
     用自绘面板替代原生 <select>：安卓 WebView 的原生弹层是白底大字距，无法跟随深色主题。 */
  function buildMeridianSelect() {
    const menu = document.getElementById('m-menu');
    const trigger = document.getElementById('m-trigger');
    const picker = document.getElementById('m-picker');
    if (!menu || !trigger) return;
    const groups = [
      ['前侧（阴经）', MERIDIANS.filter(m => m.view !== 'b' && m.id !== 'CV' && m.id !== 'GV' && m.id !== 'EX')],
      ['背侧（阳经）', MERIDIANS.filter(m => m.view === 'b' && m.id !== 'CV' && m.id !== 'GV' && m.id !== 'EX')],
      ['任督二脉', MERIDIANS.filter(m => m.id === 'CV' || m.id === 'GV')],
      ['经外奇穴', MERIDIANS.filter(m => m.id === 'EX')]
    ];
    let html = `<button type="button" class="m-opt m-opt-all" role="option" data-id="" aria-selected="false">
      <span class="mo-dot" style="--c:var(--accent)"></span>
      <span class="mo-name">全部经脉</span><span class="mo-count">361 经穴</span></button>`;
    groups.forEach(([label, list]) => {
      if (!list.length) return;
      html += `<div class="m-group" role="presentation">${label}</div>`;
      list.forEach(m => {
        html += `<button type="button" class="m-opt" role="option" data-id="${m.id}" style="--c:${m.color}" aria-selected="false">
          <span class="mo-dot"></span><span class="mo-name">${m.name}</span><span class="mo-count">${m.count} 穴</span></button>`;
      });
    });
    menu.innerHTML = html;
    const immMenu = document.getElementById('imm-menu');
    if (immMenu) immMenu.innerHTML = html;

    const isOpen = () => !menu.hidden;
    function openMenu() {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      if (picker) picker.classList.add('open');
      syncMeridianPicker();
      const act = menu.querySelector('.m-opt.active');
      if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    }
    function closeMenu() {
      if (menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (picker) picker.classList.remove('open');
    }
    trigger.addEventListener('click', e => {
      e.stopPropagation();
      if (isOpen()) closeMenu(); else openMenu();
    });
    const pick = e => {
      const btn = e.target.closest('.m-opt');
      if (!btn) return;
      e.stopPropagation();
      closeMenu();
      setImmMenu(false);
      const id = btn.dataset.id;
      if (!id) { clearMeridian(); return; }
      // 「经外奇穴」直接走 selectMeridian('EX')：EX 本来就是经脉表里的一项
      selectMeridian(id);
    };
    menu.addEventListener('click', pick);
    if (immMenu) immMenu.addEventListener('click', pick);
    // 点面板外 / Esc 关闭；滚动侧栏时也收起，避免面板悬在半空
    document.addEventListener('click', e => {
      if (isOpen() && !e.target.closest('#m-picker')) closeMenu();
      if (immMenuOpen() && !e.target.closest('#imm-menu') && !e.target.closest('#btn-imm-meridian')) setImmMenu(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (isOpen()) { closeMenu(); trigger.focus(); }
      // 全屏下拉打开时，Esc 只收面板；阻止后面的 Esc 处理顺带退出全屏
      if (immMenuOpen()) { setImmMenu(false); e.stopImmediatePropagation(); }
    });
    const list = document.getElementById('meridian-list');
    if (list) list.addEventListener('scroll', closeMenu, { passive: true });
    const tb = document.querySelector('.stage-toolbar');
    if (tb) tb.addEventListener('scroll', () => setImmMenu(false), { passive: true });
    window.addEventListener('resize', () => { if (immMenuOpen()) positionImmMenu(); });

    const clr = document.getElementById('m-picker-clear');
    if (clr) clr.addEventListener('click', e => { e.stopPropagation(); closeMenu(); clearMeridian(); });
  }

  /* 下拉框与 3D 状态双向同步：点穴位 / 点列表 / 返回图谱 / 复位 都走这里 */
  function syncMeridianPicker() {
    const triggerText = document.getElementById('m-trigger-text');
    const picker = document.getElementById('m-picker');
    const menu = document.getElementById('m-menu');
    if (!triggerText) return;
    const m = byId.get(activeMeridian);
    // 选中了某穴：下拉显示该穴所属经脉（纯展示，不代表整条经脉高亮）
    const selMarker = selectedCode ? (markersByCode.get(selectedCode) || [])[0] : null;
    const owner = !m && selMarker ? byId.get(selMarker.userData.ap.meridian) : null;
    triggerText.textContent = m ? `${m.name} · ${m.count} 穴`
      : owner ? `${owner.name} · 该穴所属`
      : '全部经脉 · 显示 361 经穴';
    if (picker) {
      picker.classList.toggle('has-active', !!m);
      if (m) picker.style.setProperty('--mc', m.color);
      else picker.style.removeProperty('--mc');
    }
    if (menu) {
      [menu, document.getElementById('imm-menu')].forEach(mm => {
        if (!mm) return;
        mm.querySelectorAll('.m-opt').forEach(b => {
          const on = m ? b.dataset.id === m.id : b.dataset.id === '';
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      });
    }
    const clr = document.getElementById('m-picker-clear');
    if (clr) clr.hidden = !m;
  }

  function bindUI() {
    document.querySelectorAll('#view-tabs .seg').forEach(b => {
      b.addEventListener('click', () => applyView(b.dataset.view));
    });
    document.querySelectorAll('#region-group .tool').forEach(b => {
      b.addEventListener('click', () => {
        applyRegion(b.dataset.region);
        document.querySelectorAll('#region-group .tool').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
      });
    });

    document.querySelectorAll('#layer-group .tool[data-layer]').forEach(b => {
      if (!b.dataset.label) b.dataset.label = b.textContent.trim();
      b.addEventListener('click', () => toggleLayer(b.dataset.layer));
    });

    // 「图层」入口：点一下展开竖排 6 个结构，再点收起；点面板外 / Esc 也收起
    const layerToggle = document.getElementById('btn-layers');
    const layerRail = document.getElementById('layer-group');
    const setLayerOpen = open => {
      if (!layerRail || !layerToggle) return;
      layerRail.classList.toggle('open', open);
      layerToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    if (layerToggle && layerRail) {
      layerToggle.addEventListener('click', e => {
        e.stopPropagation();
        setLayerOpen(!layerRail.classList.contains('open'));
      });
      document.addEventListener('click', e => {
        if (!layerRail.classList.contains('open')) return;
        if (e.target.closest('#layer-group') || e.target.closest('#btn-layers')) return;
        setLayerOpen(false);
      });
      document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (immMenuOpen()) { setImmMenu(false); return; }
        setLayerOpen(false);
      });
    }

    const xrayBtn = document.getElementById('btn-xray');
    if (xrayBtn) {
      xrayBtn.addEventListener('click', () => {
        xrayMode = !xrayMode;
        applyLayers();
        setMarkerStyle();
        showLocate(xrayMode
          ? '透视开启：皮肤变淡，穴位穿透显示（可看手臂内侧、背部等被遮挡处）'
          : '透视关闭');
      });
    }

    document.getElementById('zoom-in').addEventListener('click', () => zoomBy(0.72));    document.getElementById('zoom-out').addEventListener('click', () => zoomBy(1.4));
    const immBtn = document.getElementById('btn-immersive');
    if (immBtn) {
      immBtn.addEventListener('click', () => {
        const app = document.querySelector('.app');
        setImmersive(app ? !app.classList.contains('immersive') : true);
      });
    }
    // 全屏工具条上的「经脉」：在按钮下方展开与侧栏一致的下拉面板；点外部 / 选项收起
    const immSideBtn = document.getElementById('btn-imm-meridian');
    if (immSideBtn) {
      immSideBtn.addEventListener('click', () => setImmMenu(!immMenuOpen()));
    }
    document.getElementById('btn-reset').addEventListener('click', () => {
      applyView('front');
      document.querySelectorAll('#region-group .tool').forEach(x => x.classList.remove('on'));
      clearPulse();
      if (activeMeridian) clearMeridian(true);
      selectedCode = null;
      setMarkerStyle();
      showEmptyDetail();
      syncMeridianPicker();
    });

    // 旧顶栏按钮已并入知识板块入口卡（#kn-row），保留兼容（存在时才绑定）
    const wxBtn = document.getElementById('btn-wuxing');
    if (wxBtn) wxBtn.addEventListener('click', () => openWuxing('shichen'));
    document.getElementById('wx-close').addEventListener('click', closeWuxing);
    window.WUXING_UI = { open: openWuxing, close: closeWuxing, reset: resetWuxing };
    document.getElementById('wx-modal').addEventListener('click', e => {
      if (e.target.id === 'wx-modal') closeWuxing();
    });
    document.querySelectorAll('#wx-tabs .wx-tab').forEach(b => {
      b.addEventListener('click', () => switchWxTab(b.dataset.wxTab));
    });
    document.querySelectorAll('[data-demo]').forEach(b => {
      b.addEventListener('click', () => startDemo(b.dataset.demo));
    });
    const demoStop = document.getElementById('demo-stop');
    if (demoStop) demoStop.addEventListener('click', stopDemo);
    const demoBack = document.getElementById('demo-back');
    if (demoBack) demoBack.addEventListener('click', () => {
      stopDemo();
      if (window.SHELL && window.SHELL.backTo) window.SHELL.backTo('wuxing', 'demo');
      else openWuxing('demo');
    });

    document.getElementById('d-close').addEventListener('click', () => {
      selectedCode = null;
      setMarkerStyle();
      if (activeMeridian) showMeridianDetail(byId.get(activeMeridian));
      else showEmptyDetail();
      syncMeridianPicker();
    });
    document.getElementById('d-meridian').addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (id) selectMeridian(id);
    });
    document.getElementById('d-flow').addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (id) { activeMeridian = null; selectMeridian(id); }
    });
    document.getElementById('d-focus').addEventListener('click', () => {
      if (selectedCode) focusCode(selectedCode);
    });
    document.getElementById('dm-close').addEventListener('click', () => clearMeridian());
    document.getElementById('dm-play').addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (id) showMeridianFlow(id);
      // 经外奇穴没有循行：按钮置灰
      e.currentTarget.hidden = !id;
    });

    const search = document.getElementById('search');
    let timer = null;
    search.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => doSearch(search.value), 120);
    });
    search.addEventListener('focus', () => { if (search.value.trim()) doSearch(search.value); });
    document.addEventListener('click', e => {
      if (!e.target.closest('.search-wrap')) document.getElementById('search-results').hidden = true;
    });
    document.addEventListener('keydown', e => {
      if (e.key === '/' && document.activeElement !== search) { e.preventDefault(); search.focus(); }
      else if (e.key === 'Escape') {
        document.getElementById('search-results').hidden = true;
        search.blur();
        closeWuxing();
        if (document.querySelector('.app.immersive')) setImmersive(false);
      }
    });
  }

  function doSearch(q) {
    const box = document.getElementById('search-results');
    q = q.trim();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    const lower = q.toLowerCase();
    const res = DETAIL.filter(p =>
      p.n.includes(q) ||
      String(p.c).toLowerCase().includes(lower) ||
      (p.p || '').toLowerCase().includes(lower)
    ).slice(0, 60);

    if (!res.length) {
      box.innerHTML = `<div class="sr-empty">未找到“${q}”相关穴位</div>`;
      box.hidden = false; return;
    }
    box.innerHTML = res.map(p => {
      const m = byId.get(p.m) || {};
      return `<div class="sr-item" data-code="${p.c}">
        <span class="sr-dot" style="background:${m.color || '#4fd1ff'}"></span>
        <div>
          <div class="sr-name">${p.n}</div>
          <div class="sr-pinyin">${p.p || ''}</div>
        </div>
        <span class="sr-mname">${m.name || ''}</span>
        <span class="sr-code">${p.c}</span>
      </div>`;
    }).join('');
    box.hidden = false;
    box.querySelectorAll('.sr-item').forEach(el => {
      el.addEventListener('click', () => {
        box.hidden = true;
        document.getElementById('search').value = '';
        selectPoint(el.dataset.code, { focus: false });
      });
    });
  }

  /* =========================================================
     循环
     ========================================================= */
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const now = performance.now();

    if (camTween) {
      const k = Math.min(1, (now - camTween.start) / camTween.ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(camTween.p0, camTween.p1, e);
      controls.target.lerpVectors(camTween.t0, camTween.t1, e);
      camera.lookAt(controls.target);
      if (k >= 1) { camTween = null; controls.enabled = true; controls.update(); }
    } else {
      controls.update();
    }

    flowItems.forEach(it => {
      it.t = (it.t + dt * 0.14) % 1;
      const n = it.dots.length;
      for (let k = 0; k < n; k++) {
        const u = (it.t + k / n) % 1;
        it.dots[k].position.copy(it.curve.getPointAt(u));
      }
      it.head.position.copy(it.curve.getPointAt(it.t));
    });

    updateDemo(dt);

    // 足底覆盖层只在相机低于脚底时显示，正面/背面视角不会看到一条贴地亮线
    if (soleOverlay) {
      const want = !!layerOn.skin && camera.position.y < 20 && soleOverlay.children.length > 0;
      if (soleOverlay.visible !== want) {
        soleOverlay.visible = want;
        const note = document.getElementById('sole-note');
        if (note) note.hidden = !want;
      }
    }

    renderer.render(scene, camera);
  }

  function onResize() {
    syncViewportHeight();
    syncTabBarHeight();
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /* 首次启动先征得隐私同意：未同意时由 app-shell 弹窗，3D 不初始化、不申请权限 */
  window.__acuStart = boot;   // 同意后由 app-shell 调用，避免整页 reload 丢失原生安全区变量
  function startIfConsented() {
    let ok = false;
    try { ok = localStorage.getItem('xwb_privacy_consent_v1') === '1'; } catch (e) { /* 隐私模式 */ }
    if (ok) window.__acuStart();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startIfConsented);
  } else {
    startIfConsented();
  }
})();