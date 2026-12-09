/* =========================================================
   人体经络穴位交互图谱 — 主逻辑
   ========================================================= */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const POINTS = window.ACU_POINTS || [];
  const MERIDIANS = window.MERIDIANS || [];

  const byCode = new Map();
  const byId = new Map(MERIDIANS.map(m => [m.id, m]));
  POINTS.forEach((p, idx) => {
    const num = parseInt(String(p.c).replace(/\D/g, ''), 10);
    p.i = isNaN(num) ? idx : num;
    if (!p.v) p.v = (byId.get(p.m) || {}).view || 'f';
    byCode.set(p.c, p);
  });

  const $ = s => document.querySelector(s);
  const svgEl = { f: document.getElementById('svg-f'), b: document.getElementById('svg-b') };
  const viewport = $('#viewport');
  const zoomLayer = $('#zoom-layer');
  const flip3d = $('#flip3d');
  const tooltip = $('#tooltip');

  const state = {
    view: 'f',
    scale: 1, tx: 0, ty: 0,
    selected: null,
    meridian: null,
    showLabels: false,
    onlyMeridian: false,
    minScale: 0.55,
    maxScale: 7
  };

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function hexA(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  /* ---------------- Catmull-Rom 平滑曲线 ---------------- */
  function smoothPath(pts) {
    if (pts.length < 2) return '';
    const P = i => pts[clamp(i, 0, pts.length - 1)];
    let d = `M ${P(0).x} ${P(0).y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x} ${p2.y}`;
    }
    return d;
  }

  /* ================= 初始化 ================= */
  function init() {
    ['f', 'b'].forEach(v => {
      svgEl[v].innerHTML =
        window.buildBodyMarkup(v) +
        `<g class="layer-meridian" data-view="${v}"></g>` +
        `<g class="layer-acu" data-view="${v}"></g>`;
      renderPoints(v);
      bindSvgEvents(v);
    });
    renderMeridianList();
    bindEvents();
    applyTransform(false);
  }

  /* ================= 渲染穴位 ================= */
  function renderPoints(v) {
    const layer = svgEl[v].querySelector('.layer-acu');
    const frag = document.createDocumentFragment();
    POINTS.filter(p => p.v === v).forEach(p => {
      const m = byId.get(p.m) || { color: '#4fd1ff' };
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'acu');
      g.setAttribute('data-code', p.c);
      g.setAttribute('transform', `translate(${p.x},${p.y})`);
      g.innerHTML =
        `<circle class="hit" r="15"></circle>` +
        `<circle class="halo" r="10.5" fill="${hexA(m.color, 0.20)}" stroke="${hexA(m.color, 0.35)}" stroke-width="1"></circle>` +
        `<circle class="dot" r="4.6"></circle>` +
        `<text class="label" x="12" y="4.5">${p.n}</text>`;
      frag.appendChild(g);
    });
    layer.appendChild(frag);
  }

  /* ================= 经脉列表 ================= */
  function renderMeridianList() {
    const wrap = $('#meridian-list');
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
      el.addEventListener('click', () => selectMeridian(el.dataset.id));
    });
    $('#meridian-count').textContent = '14 经 + 1 奇穴';
    $('#stat-points').textContent = POINTS.length;
  }

  /* ================= 选中穴位 ================= */
  function selectPoint(code, opts = {}) {
    const p = byCode.get(code);
    if (!p) return;

    // 若当前有经络高亮，先退出聚焦（保留该经络态可选）
    if (state.meridian && state.meridian !== p.m) clearMeridianHighlight();

    state.selected = code;

    if (p.v !== state.view) setView(p.v, true);

    document.querySelectorAll('.acu.active').forEach(el => el.classList.remove('active'));
    const g = svgEl[p.v].querySelector(`.acu[data-code="${code}"]`);
    if (g) g.classList.add('active');

    showPointDetail(p);
    if (opts.center) focusPoint(p);
  }

  /* ================= 选中经脉 ================= */
  function selectMeridian(id, opts = {}) {
    if (state.meridian === id && !opts.force) { clearMeridian(); return; }
    const m = byId.get(id);
    if (!m) return;

    state.meridian = id;
    state.selected = null;
    document.querySelectorAll('.acu.active').forEach(el => el.classList.remove('active'));

    document.querySelectorAll('.m-item').forEach(el =>
      el.classList.toggle('active', el.dataset.id === id));

    if (m.view !== state.view) setView(m.view, true);

    dimOthers(id);
    drawMeridianPaths(id);
    startFlow();
    showMeridianDetail(m);
  }

  function dimOthers(id) {
    ['f', 'b'].forEach(v => {
      svgEl[v].querySelectorAll('.acu').forEach(el => {
        const p = byCode.get(el.dataset.code);
        if (!p) return;
        el.classList.toggle('dim', p.m !== id);
      });
    });
  }

  function clearMeridianHighlight() {
    stopFlow();
    state.meridian = null;
    ['f', 'b'].forEach(v =>
      svgEl[v].querySelectorAll('.acu.dim').forEach(el => el.classList.remove('dim')));
    document.querySelectorAll('.m-item.active').forEach(el => el.classList.remove('active'));
  }

  function clearMeridian() {
    clearMeridianHighlight();
    if (!state.selected) showEmptyDetail();
  }

  /* ================= 绘制经络路径 + 流动光点 ================= */
  let flowItems = [];
  let rafId = null;
  let lastTs = 0;

  function drawMeridianPaths(id) {
    stopFlow();
    const m = byId.get(id);
    const pts = POINTS.filter(p => p.m === id);
    const segs = m.segments || [[1, 99999]];

    ['f', 'b'].forEach(v => {
      const layer = svgEl[v].querySelector('.layer-meridian');
      layer.innerHTML = '';
      segs.forEach(([a, b]) => {
        const sp = pts.filter(p => p.i >= a && p.i <= b && p.v === v)
                      .sort((x, y) => x.i - y.i);
        if (sp.length < 2) return;
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', smoothPath(sp));
        path.setAttribute('class', 'meridian-path on');
        path.setAttribute('stroke', m.color);
        path.style.color = m.color;
        layer.appendChild(path);
        addFlowDots(path, m.color);
      });
    });
  }

  function addFlowDots(path, color) {
    const len = path.getTotalLength();
    if (!len) return;
    const n = clamp(Math.round(len / 85), 3, 16);
    const layer = path.parentNode;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'flow-group');
    const dots = [];
    for (let k = 0; k < n; k++) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', 'flow-dot');
      c.setAttribute('r', '3.8');
      c.setAttribute('fill', '#eafcff');
      c.setAttribute('opacity', '0.8');
      g.appendChild(c);
      dots.push(c);
    }
    const head = document.createElementNS(NS, 'circle');
    head.setAttribute('class', 'flow-head');
    head.setAttribute('r', '6.2');
    head.setAttribute('fill', color);
    g.appendChild(head);
    layer.appendChild(g);
    flowItems.push({ path, len, dots, head, t: Math.random(), speed: 0.00018 });
  }

  function startFlow() {
    if (rafId) return;
    if (!flowItems.length) return;
    lastTs = performance.now();
    const step = ts => {
      const dt = Math.min(64, ts - lastTs);
      lastTs = ts;
      for (const it of flowItems) {
        it.t = (it.t + it.speed * dt) % 1;
        const cnt = it.dots.length;
        for (let k = 0; k < cnt; k++) {
          const tt = (it.t + k / cnt) % 1;
          const pt = it.path.getPointAtLength(tt * it.len);
          it.dots[k].setAttribute('cx', pt.x.toFixed(1));
          it.dots[k].setAttribute('cy', pt.y.toFixed(1));
          it.dots[k].setAttribute('opacity', (0.35 + 0.6 * Math.sin(Math.PI * tt)).toFixed(2));
        }
        const hp = it.path.getPointAtLength(it.t * it.len);
        it.head.setAttribute('cx', hp.x.toFixed(1));
        it.head.setAttribute('cy', hp.y.toFixed(1));
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  function stopFlow() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    flowItems = [];
    ['f', 'b'].forEach(v => {
      const layer = svgEl[v].querySelector('.layer-meridian');
      if (layer) layer.innerHTML = '';
    });
  }

  /* ================= 视图翻转 ================= */
  function setView(v, animate) {
    state.view = v;
    flip3d.classList.toggle('flipped', v === 'b');
    document.querySelectorAll('#view-tabs .seg').forEach(b =>
      b.classList.toggle('active', b.dataset.view === v));
  }

  /* ================= 缩放 / 平移 ================= */
  function applyTransform(animate) {
    if (animate === false) {
      zoomLayer.classList.add('no-anim');
      requestAnimationFrame(() => zoomLayer.classList.remove('no-anim'));
    }
    zoomLayer.style.transform =
      `translate(${state.tx}px, ${state.ty}px) scale(${state.scale})`;
    $('#zoom-val').textContent = Math.round(state.scale * 100) + '%';
  }

  function zoomAt(mx, my, factor) {
    const ns = clamp(state.scale * factor, state.minScale, state.maxScale);
    const k = ns / state.scale;
    state.tx = mx - (mx - state.tx) * k;
    state.ty = my - (my - state.ty) * k;
    state.scale = ns;
    applyTransform(true);
  }

    /* 与 SVG viewBox 保持一致：x 250 y 10 w 500 h 1800 */
  const VBX = 250, VBY = 10, VBW = 500, VBH = 1800;

  function focusPoint(p) {
    const vw = viewport.clientWidth, vh = viewport.clientHeight;
    const s = Math.min(vw / VBW, vh / VBH);
    const ox = (vw - VBW * s) / 2, oy = (vh - VBH * s) / 2;
    const px = ox + (p.x - VBX) * s, py = oy + (p.y - VBY) * s;
    state.scale = Math.max(state.scale, 2.6);
    state.tx = vw / 2 - px * state.scale;
    state.ty = vh / 2 - py * state.scale;
    applyTransform(true);
  }

  function resetView() {
    state.scale = 1; state.tx = 0; state.ty = 0;
    applyTransform(true);
  }

  /* ================= 详情面板 ================= */
  function showPointDetail(p) {
    const m = byId.get(p.m) || {};
    $('#detail-empty').hidden = true;
    $('#detail-meridian').hidden = true;
    $('#detail-body').hidden = false;

    $('#d-code').textContent = p.c;
    $('#d-name').textContent = p.n;
    $('#d-pinyin').textContent = p.p || '';
    $('#d-loc').textContent = p.loc || '—';
    $('#d-eff').textContent = p.eff || '—';
    $('#d-ind').textContent = p.ind || '—';
    $('#d-ops').textContent = genOps(p, m);
    $('#d-mname').textContent = m.name || '';
    $('#d-mdot').style.background = m.color || '#4fd1ff';
    $('#d-mdot').style.boxShadow = `0 0 9px ${m.color || '#4fd1ff'}`;
    $('#d-meridian').dataset.id = p.m;
    $('#d-flow').dataset.id = p.m;
  }

  function genOps(p, m) {
    const isHead = ['头','面','耳','目','鼻','口','颊','项'].some(k => (p.loc || '').includes(k));
    const base = isHead
      ? '以食指或中指指腹轻柔按揉 1～2 分钟，力度适中；面部腧穴不宜重压。'
      : '以拇指指腹垂直按压或按揉 1～3 分钟，以局部酸胀为度；可配合艾灸 5～10 分钟。';
    return base + '（保健参考，具体诊疗请遵医嘱。）';
  }

  function showMeridianDetail(m) {
    $('#detail-empty').hidden = true;
    $('#detail-body').hidden = true;
    $('#detail-meridian').hidden = false;

    $('#dm-code').textContent = m.code;
    $('#dm-name').textContent = m.name;
    $('#dm-sub').textContent = `${m.view === 'b' ? '背侧' : '前侧'} · 共 ${m.count} 穴`;
    $('#dm-desc').textContent = m.desc || '';
    $('#dm-count').textContent = m.count;
    $('#dm-code').style.color = m.color;
    $('#dm-code').style.borderColor = hexA(m.color, 0.5);
    $('#dm-code').style.background = hexA(m.color, 0.14);

    const pts = POINTS.filter(p => p.m === m.id).sort((a, b) => a.i - b.i);
    $('#dm-points').innerHTML = pts.map(p =>
      `<button class="dm-chip" data-code="${p.c}">${p.n}<i>${p.c}</i></button>`).join('');
    $('#dm-points').querySelectorAll('.dm-chip').forEach(el => {
      el.addEventListener('click', () => selectPoint(el.dataset.code, { center: true }));
    });
    $('#dm-play').dataset.id = m.id;
  }

  function showEmptyDetail() {
    $('#detail-body').hidden = true;
    $('#detail-meridian').hidden = true;
    $('#detail-empty').hidden = false;
  }

  /* ================= 搜索 ================= */
  function doSearch(q) {
    const box = $('#search-results');
    q = q.trim();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    const lower = q.toLowerCase();
    const res = POINTS.filter(p =>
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
        $('#search').value = '';
        selectPoint(el.dataset.code, { center: true });
      });
    });
  }

  /* ================= 事件绑定 ================= */
  let justDragged = false;
  let dragActive = false;
  let dragging = false;
  let dragStart = { x: 0, y: 0, tx: 0, ty: 0, id: null };

  function bindSvgEvents(v) {
    const svg = svgEl[v];

    svg.addEventListener('click', e => {
      if (justDragged) return;
      const g = e.target.closest('.acu');
      if (!g) return;
      selectPoint(g.dataset.code);
    });

    svg.addEventListener('mousemove', e => {
      const g = e.target.closest('.acu');
      if (!g) { tooltip.hidden = true; return; }
      const p = byCode.get(g.dataset.code);
      const m = byId.get(p.m) || {};
      tooltip.hidden = false;
      tooltip.querySelector('.tt-name').textContent = `${p.n}　${p.p || ''}`;
      tooltip.querySelector('.tt-meta').textContent = `${p.c} · ${m.name || ''}`;
      const rect = viewport.getBoundingClientRect();
      tooltip.style.left = (e.clientX - rect.left) + 'px';
      tooltip.style.top = (e.clientY - rect.top) + 'px';
    });
    svg.addEventListener('mouseleave', () => { tooltip.hidden = true; });
  }

  function bindEvents() {
    // 滚轮缩放
    viewport.addEventListener('wheel', e => {
      e.preventDefault();
      const rect = viewport.getBoundingClientRect();
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });

    // 拖拽平移：按住不立即捕获指针，移动超过阈值才进入拖拽，
    // 否则 setPointerCapture 会把 click 事件重定向到画布，导致穴位点无法响应点击。
    viewport.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      justDragged = false;
      dragActive = true;
      dragging = false;
      dragStart = { x: e.clientX, y: e.clientY, tx: state.tx, ty: state.ty, id: e.pointerId };
    });

    window.addEventListener('pointermove', e => {
      if (!dragActive) return;
      const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
      if (!dragging && Math.hypot(dx, dy) > 5) {
        dragging = true;
        justDragged = true;
        zoomLayer.classList.add('no-anim');
        viewport.classList.add('panning');
        try { viewport.setPointerCapture(dragStart.id); } catch (_) {}
      }
      if (!dragging) return;
      state.tx = dragStart.tx + dx;
      state.ty = dragStart.ty + dy;
      zoomLayer.style.transform =
        `translate(${state.tx}px, ${state.ty}px) scale(${state.scale})`;
    });

    const endDrag = () => {
      if (!dragActive) return;
      dragActive = false;
      dragging = false;
      viewport.classList.remove('panning');
      requestAnimationFrame(() => zoomLayer.classList.remove('no-anim'));
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // 视图 tab
    document.querySelectorAll('#view-tabs .seg').forEach(b => {
      b.addEventListener('click', () => setView(b.dataset.view, true));
    });

    // 翻转 / 复位
    $('#btn-flip').addEventListener('click', () => setView(state.view === 'f' ? 'b' : 'f', true));
    $('#btn-reset').addEventListener('click', resetView);

    // 缩放按钮
    $('#zoom-in').addEventListener('click', () => {
      const vw = viewport.clientWidth, vh = viewport.clientHeight;
      zoomAt(vw / 2, vh / 2, 1.25);
    });
    $('#zoom-out').addEventListener('click', () => {
      const vw = viewport.clientWidth, vh = viewport.clientHeight;
      zoomAt(vw / 2, vh / 2, 0.8);
    });

    // 标签开关
    $('#btn-labels').addEventListener('click', () => {
      state.showLabels = !state.showLabels;
      $('#btn-labels').classList.toggle('on', state.showLabels);
      ['f', 'b'].forEach(v => svgEl[v].classList.toggle('show-labels', state.showLabels));
    });

    // 聚焦开关
    $('#btn-only').addEventListener('click', () => {
      state.onlyMeridian = !state.onlyMeridian;
      $('#btn-only').classList.toggle('on', state.onlyMeridian);
      if (state.meridian) dimOthers(state.meridian);
      ['f', 'b'].forEach(v => svgEl[v].classList.toggle('only-mode', state.onlyMeridian));
    });

    // 详情面板按钮
    $('#d-close').addEventListener('click', () => {
      document.querySelectorAll('.acu.active').forEach(el => el.classList.remove('active'));
      state.selected = null;
      if (state.meridian) showMeridianDetail(byId.get(state.meridian));
      else showEmptyDetail();
    });
    $('#d-meridian').addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (id) selectMeridian(id, { force: true });
    });
    $('#d-flow').addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (id) selectMeridian(id, { force: true });
    });
    $('#d-focus').addEventListener('click', () => {
      if (state.selected && byCode.get(state.selected)) focusPoint(byCode.get(state.selected));
    });
    $('#dm-close').addEventListener('click', () => clearMeridian());
    $('#dm-play').addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      drawMeridianPaths(id); startFlow();
    });

    // 搜索
    const search = $('#search');
    let searchTimer = null;
    search.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => doSearch(search.value), 120);
    });
    search.addEventListener('focus', () => { if (search.value.trim()) doSearch(search.value); });
    document.addEventListener('click', e => {
      if (!e.target.closest('.search-wrap')) $('#search-results').hidden = true;
    });
    // 快捷键 /
    document.addEventListener('keydown', e => {
      if (e.key === '/' && document.activeElement !== search) {
        e.preventDefault(); search.focus();
      } else if (e.key === 'Escape') {
        $('#search-results').hidden = true;
        search.blur();
      }
    });

    // 窗口尺寸变化后重绘
    window.addEventListener('resize', () => applyTransform(false));
  }

  /* ================= 启动 ================= */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();