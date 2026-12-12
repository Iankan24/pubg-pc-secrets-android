(() => {
  'use strict';

  const DATA = window.PUBG_DATA;
  if (!DATA || !Array.isArray(DATA.maps)) return;

  const KIND_META = {
    secret_room: { label: 'Sala Secreta', short: 'Secreta', color: '#f59e0b', icon: '🔑' },
    security_room: { label: 'Seguridad', short: 'Seguridad', color: '#38bdf8', icon: '🪪' },
    bear_cave: { label: 'Cueva de Oso', short: 'Oso', color: '#fb7185', icon: '🐻' },
    tunnel_entrance: { label: 'Túnel / Búnker', short: 'Túnel', color: '#4ade80', icon: '🕳️' },
    supply_cache: { label: 'Caja Pillar', short: 'Pillar', color: '#c084fc', icon: '📦' },
  };

  const STORAGE_MAP = 'pubg_pc_last_map_v1';
  const STORAGE_VISITED = 'pubg_pc_visited_v1';
  const STORAGE_GRID = 'pubg_pc_grid_v1';

  const state = {
    mapId: localStorage.getItem(STORAGE_MAP) || 'erangel',
    tab: 'map',
    filter: 'all',
    showGrid: localStorage.getItem(STORAGE_GRID) !== '0',
    keepAwake: false,
    selectedPinId: null,
    search: '',
    visited: loadVisited(),
    view: { baseSize: 360, scale: 1, tx: 0, ty: 0 },
  };

  if (!DATA.maps.some(m => m.id === state.mapId)) state.mapId = DATA.maps[0].id;

  const $ = id => document.getElementById(id);
  const el = {
    topMapName: $('topMapName'),
    topMapSub: $('topMapSub'),
    mapDot: $('mapDot'),
    btnMapPicker: $('btnMapPicker'),
    btnGrid: $('btnGrid'),
    btnWake: $('btnWake'),
    btnGuide: $('btnGuide'),
    filterBar: $('filterBar'),
    listFilterBar: $('listFilterBar'),
    mapViewport: $('mapViewport'),
    mapStage: $('mapStage'),
    mapImage: $('mapImage'),
    gridLayer: $('gridLayer'),
    pinsLayer: $('pinsLayer'),
    zoomBadge: $('zoomBadge'),
    btnZoomIn: $('btnZoomIn'),
    btnZoomOut: $('btnZoomOut'),
    btnZoomReset: $('btnZoomReset'),
    matchStats: $('matchStats'),
    btnResetMatch: $('btnResetMatch'),
    searchInput: $('searchInput'),
    btnClearSearch: $('btnClearSearch'),
    listContainer: $('listContainer'),
    mapsGrid: $('mapsGrid'),
    pinBackdrop: $('pinBackdrop'),
    pinSheet: $('pinSheet'),
    sheetNum: $('sheetNum'),
    sheetKind: $('sheetKind'),
    sheetGrid: $('sheetGrid'),
    sheetTitle: $('sheetTitle'),
    sheetMeta: $('sheetMeta'),
    sheetKey: $('sheetKey'),
    sheetLoot: $('sheetLoot'),
    btnCloseSheet: $('btnCloseSheet'),
    btnSheetZoom: $('btnSheetZoom'),
    btnSheetCheck: $('btnSheetCheck'),
    guideModal: $('guideModal'),
    guideTitle: $('guideTitle'),
    guideBody: $('guideBody'),
    btnCloseGuide: $('btnCloseGuide'),
    toast: $('toast'),
  };

  function loadVisited() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_VISITED) || '{}') || {};
    } catch {
      return {};
    }
  }

  function saveVisited() {
    try {
      localStorage.setItem(STORAGE_VISITED, JSON.stringify(state.visited));
    } catch {}
  }

  function currentMap() {
    return DATA.maps.find(m => m.id === state.mapId) || DATA.maps[0];
  }

  function normalizeText(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function haptic() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.vibrateLight === 'function') {
        window.AndroidBridge.vibrateLight();
      }
    } catch {}
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2000);
  }

  function isVisited(pointId) {
    return Boolean(state.visited[pointId]);
  }

  function toggleVisited(pointId) {
    if (state.visited[pointId]) delete state.visited[pointId];
    else state.visited[pointId] = true;
    saveVisited();
    haptic();
    renderPins();
    renderMatchStats();
    if (state.tab === 'list') renderList();
    if (state.selectedPinId === pointId) updateSheetCheckBtn();
  }

  function filteredPoints(map) {
    return map.points.filter(pt => {
      if (state.filter === 'pending') return !isVisited(pt.id);
      if (state.filter === 'visited') return isVisited(pt.id);
      if (state.filter !== 'all') return pt.kind === state.filter;
      return true;
    });
  }

  /* -------- Viewport & Transform -------- */
  function measureStage() {
    const rect = el.mapViewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const size = Math.min(rect.width, rect.height);
    const changed = Math.abs(size - state.view.baseSize) > 0.5;
    state.view.baseSize = size;
    el.mapStage.style.width = `${size}px`;
    el.mapStage.style.height = `${size}px`;
    return changed;
  }

  function clampTransform() {
    const rect = el.mapViewport.getBoundingClientRect();
    const scaled = state.view.baseSize * state.view.scale;
    const padX = Math.max(80, rect.width * 0.25);
    const padY = Math.max(80, rect.height * 0.25);
    if (scaled <= rect.width) {
      state.view.tx = (rect.width - scaled) / 2;
    } else {
      const minX = rect.width - scaled - 40;
      const maxX = 40;
      state.view.tx = Math.min(maxX, Math.max(minX, state.view.tx));
    }
    if (scaled <= rect.height) {
      state.view.ty = (rect.height - scaled) / 2;
    } else {
      const minY = rect.height - scaled - 40;
      const maxY = 40;
      state.view.ty = Math.min(maxY, Math.max(minY, state.view.ty));
    }
    void padX; void padY;
  }

  function applyTransform() {
    clampTransform();
    const { tx, ty, scale } = state.view;
    el.mapStage.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    // Keep pins sharp and proportional at high zoom without blowing up
    const inv = 1 / Math.pow(scale, 0.92);
    document.documentElement.style.setProperty('--inv-scale', inv.toFixed(4));
    el.zoomBadge.textContent = `${scale.toFixed(1)}×`;
  }

  function resetView() {
    measureStage();
    const rect = el.mapViewport.getBoundingClientRect();
    const size = state.view.baseSize;
    state.view.scale = 1;
    state.view.tx = (rect.width - size) / 2;
    state.view.ty = (rect.height - size) / 2;
    applyTransform();
  }

  function zoomAround(newScale, cx, cy) {
    const clamped = Math.min(9, Math.max(1, newScale));
    const oldScale = state.view.scale;
    if (Math.abs(clamped - oldScale) < 0.001) return;
    const ratio = clamped / oldScale;
    state.view.tx = cx - (cx - state.view.tx) * ratio;
    state.view.ty = cy - (cy - state.view.ty) * ratio;
    state.view.scale = clamped;
    applyTransform();
  }

  function focusPoint(pt, targetScale = 4.2) {
    measureStage();
    const rect = el.mapViewport.getBoundingClientRect();
    const s = Math.min(9, Math.max(1, targetScale));
    const px = pt.x * state.view.baseSize * s;
    const py = pt.y * state.view.baseSize * s;
    state.view.scale = s;
    state.view.tx = rect.width / 2 - px;
    state.view.ty = (rect.height * 0.36) - py;
    applyTransform();
  }

  /* -------- Touch / Pointer Gestures -------- */
  const pointers = new Map();
  let lastPinchDist = 0;
  let lastPinchMid = null;
  let dragStart = null;
  let didDrag = false;
  let lastTapTime = 0;
  let lastTapPos = null;

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function mid(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  el.mapViewport.addEventListener('pointerdown', e => {
    if (e.target.closest('.pin')) return;
    el.mapViewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, tx: state.view.tx, ty: state.view.ty };
      didDrag = false;
    } else if (pointers.size === 2) {
      const [p1, p2] = Array.from(pointers.values());
      lastPinchDist = dist(p1, p2);
      lastPinchMid = mid(p1, p2);
      didDrag = true;
    }
  });

  el.mapViewport.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1 && dragStart) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 5) didDrag = true;
      state.view.tx = dragStart.tx + dx;
      state.view.ty = dragStart.ty + dy;
      applyTransform();
    } else if (pointers.size === 2) {
      const [p1, p2] = Array.from(pointers.values());
      const d = dist(p1, p2);
      const m = mid(p1, p2);
      const rect = el.mapViewport.getBoundingClientRect();
      if (lastPinchDist > 10) {
        const factor = d / lastPinchDist;
        const cx = m.x - rect.left;
        const cy = m.y - rect.top;
        if (lastPinchMid) {
          state.view.tx += m.x - lastPinchMid.x;
          state.view.ty += m.y - lastPinchMid.y;
        }
        zoomAround(state.view.scale * factor, cx, cy);
      }
      lastPinchDist = d;
      lastPinchMid = m;
    }
  });

  function onPointerEnd(e) {
    const wasOne = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const rem = Array.from(pointers.values())[0];
      dragStart = { x: rem.x, y: rem.y, tx: state.view.tx, ty: state.view.ty };
      lastPinchDist = 0;
      lastPinchMid = null;
    } else if (pointers.size === 0) {
      if (wasOne && !didDrag && e.type === 'pointerup') {
        const now = Date.now();
        const rect = el.mapViewport.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        if (lastTapTime && now - lastTapTime < 280 && lastTapPos && dist(lastTapPos, { x: e.clientX, y: e.clientY }) < 36) {
          if (state.view.scale > 2.2) resetView();
          else zoomAround(3.0, cx, cy);
          lastTapTime = 0;
        } else {
          lastTapTime = now;
          lastTapPos = { x: e.clientX, y: e.clientY };
        }
      }
      dragStart = null;
      lastPinchDist = 0;
      lastPinchMid = null;
    }
  }

  el.mapViewport.addEventListener('pointerup', onPointerEnd);
  el.mapViewport.addEventListener('pointercancel', onPointerEnd);

  el.mapViewport.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = el.mapViewport.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.22 : 0.82;
    zoomAround(state.view.scale * factor, e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });

  /* -------- Renderers -------- */
  function renderTopBar() {
    const map = currentMap();
    el.topMapName.textContent = map.name;
    el.mapDot.style.background = map.accent;
    el.mapDot.style.boxShadow = `0 0 10px ${map.accent}`;
    el.topMapSub.textContent = `${map.totalCount} ubicaciones · ${map.size} · ${map.keySummary}`;
  }

  function renderFilterBars() {
    const map = currentMap();
    const counts = {};
    for (const pt of map.points) {
      counts[pt.kind] = (counts[pt.kind] || 0) + 1;
    }
    const chips = [
      { id: 'all', label: `Todas (${map.points.length})`, color: null },
      ...Object.keys(counts).map(k => ({
        id: k,
        label: `${KIND_META[k]?.short || k} (${counts[k]})`,
        color: KIND_META[k]?.color || '#f59e0b',
      })),
      { id: 'pending', label: 'Pendientes', color: '#94a3b8' },
    ];

    const buildChips = container => {
      container.innerHTML = '';
      for (const ch of chips) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip${state.filter === ch.id ? ' active' : ''}`;
        if (ch.color) {
          const dot = document.createElement('span');
          dot.className = 'dot';
          dot.style.background = ch.color;
          btn.appendChild(dot);
        }
        btn.appendChild(document.createTextNode(ch.label));
        btn.addEventListener('click', () => {
          state.filter = ch.id;
          haptic();
          renderFilterBars();
          renderPins();
          if (state.tab === 'list') renderList();
        });
        container.appendChild(btn);
      }
    };

    buildChips(el.filterBar);
    buildChips(el.listFilterBar);
  }

  function renderGrid() {
    const map = currentMap();
    el.btnGrid.classList.toggle('active', state.showGrid);
    if (!state.showGrid || !map.hasGrid) {
      el.gridLayer.innerHTML = '';
      return;
    }
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 8; i++) {
      const pct = (i / 8) * 100;
      if (i > 0) {
        const v = document.createElement('div');
        v.className = 'grid-line-v';
        v.style.left = `${pct}%`;
        frag.appendChild(v);

        const h = document.createElement('div');
        h.className = 'grid-line-h';
        h.style.top = `${pct}%`;
        frag.appendChild(h);
      }
      const lc = document.createElement('span');
      lc.className = 'grid-label';
      lc.style.left = `${pct + 5.8}%`;
      lc.style.top = '4px';
      lc.textContent = cols[i];
      frag.appendChild(lc);

      const lr = document.createElement('span');
      lr.className = 'grid-label';
      lr.style.left = '5px';
      lr.style.top = `${pct + 5.5}%`;
      lr.textContent = String(i + 1);
      frag.appendChild(lr);
    }
    el.gridLayer.innerHTML = '';
    el.gridLayer.appendChild(frag);
  }

  function renderPins() {
    const map = currentMap();
    const pts = filteredPoints(map);
    const frag = document.createDocumentFragment();
    for (const pt of pts) {
      const km = KIND_META[pt.kind] || KIND_META.secret_room;
      const pin = document.createElement('div');
      pin.className = 'pin';
      if (isVisited(pt.id)) pin.classList.add('visited');
      if (state.selectedPinId === pt.id) pin.classList.add('selected');
      pin.style.left = `${pt.x * 100}%`;
      pin.style.top = `${pt.y * 100}%`;
      pin.style.setProperty('--pin-color', km.color);

      const inner = document.createElement('div');
      inner.className = 'pin-inner';

      const badge = document.createElement('div');
      badge.className = 'pin-badge';
      badge.textContent = isVisited(pt.id) ? `✓ ${pt.num}` : `${km.icon} ${pt.num}`;

      const dot = document.createElement('div');
      dot.className = 'pin-dot';

      inner.appendChild(badge);
      inner.appendChild(dot);
      pin.appendChild(inner);

      pin.addEventListener('click', ev => {
        ev.stopPropagation();
        selectPin(pt);
      });

      frag.appendChild(pin);
    }
    el.pinsLayer.innerHTML = '';
    el.pinsLayer.appendChild(frag);
  }

  function renderMatchStats() {
    const map = currentMap();
    const done = map.points.filter(p => isVisited(p.id)).length;
    el.matchStats.textContent = `${done}/${map.points.length} looteadas`;
  }

  function updateSheetCheckBtn() {
    if (!state.selectedPinId) return;
    const done = isVisited(state.selectedPinId);
    el.btnSheetCheck.textContent = done ? '✓ Looteada (Desmarcar)' : 'Marcar looteada';
    el.btnSheetCheck.classList.toggle('done', done);
  }

  function selectPin(pt) {
    haptic();
    state.selectedPinId = pt.id;
    renderPins();
    const km = KIND_META[pt.kind] || KIND_META.secret_room;
    el.sheetNum.textContent = `#${String(pt.num).padStart(2, '0')}`;
    el.sheetNum.style.background = km.color;
    el.sheetKind.textContent = `${km.icon} ${pt.kindLabel}`;
    if (pt.grid) {
      el.sheetGrid.textContent = `Cuadrícula ${pt.grid}`;
      el.sheetGrid.classList.remove('hidden');
    } else {
      el.sheetGrid.classList.add('hidden');
    }
    el.sheetTitle.textContent = pt.landmark;
    el.sheetMeta.textContent = `Sector ${pt.sector} · Coords ${(pt.x * 100).toFixed(1)}%, ${(pt.y * 100).toFixed(1)}%`;
    el.sheetKey.textContent = pt.keyInfo;
    el.sheetLoot.textContent = pt.lootInfo;
    updateSheetCheckBtn();

    el.pinBackdrop.classList.remove('hidden');
    el.pinSheet.classList.remove('hidden');
  }

  function closePinSheet() {
    state.selectedPinId = null;
    el.pinBackdrop.classList.add('hidden');
    el.pinSheet.classList.add('hidden');
    renderPins();
  }

  function renderList() {
    const map = currentMap();
    const q = normalizeText(state.search.trim());
    const pts = filteredPoints(map).filter(pt => {
      if (!q) return true;
      const hay = normalizeText(`${pt.num} ${pt.landmark} ${pt.sector} ${pt.grid || ''} ${pt.kindLabel}`);
      return hay.includes(q);
    });

    el.listContainer.innerHTML = '';
    if (!pts.length) {
      el.listContainer.innerHTML = `<div class="guide-block"><h4>Sin resultados</h4><p>Probá buscar otra ciudad, sector o cambiá el filtro.</p></div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const pt of pts) {
      const km = KIND_META[pt.kind] || KIND_META.secret_room;
      const done = isVisited(pt.id);
      const card = document.createElement('div');
      card.className = `loc-card${done ? ' visited' : ''}`;
      card.style.setProperty('--pin-color', km.color);

      const num = document.createElement('div');
      num.className = 'loc-num';
      num.textContent = pt.num;

      const body = document.createElement('div');
      body.className = 'loc-body';
      body.innerHTML = `
        <div class="loc-title">${pt.landmark}</div>
        <div class="loc-sub">
          <span class="tag">${km.icon} ${km.short}</span>
          ${pt.grid ? `<span class="tag">${pt.grid}</span>` : ''}
          <span>${pt.sector}</span>
        </div>
      `;

      const chk = document.createElement('button');
      chk.type = 'button';
      chk.className = `loc-check-btn${done ? ' done' : ''}`;
      chk.textContent = done ? '✓' : '○';
      chk.title = 'Marcar looteada';
      chk.addEventListener('click', ev => {
        ev.stopPropagation();
        toggleVisited(pt.id);
      });

      card.appendChild(num);
      card.appendChild(body);
      card.appendChild(chk);

      card.addEventListener('click', () => {
        switchTab('map');
        setTimeout(() => {
          focusPoint(pt, 4.5);
          selectPin(pt);
        }, 40);
      });

      frag.appendChild(card);
    }
    el.listContainer.appendChild(frag);
  }

  function renderMapsGrid() {
    const frag = document.createDocumentFragment();
    for (const m of DATA.maps) {
      const card = document.createElement('div');
      card.className = `map-card${m.id === state.mapId ? ' active' : ''}`;
      card.innerHTML = `
        <img class="map-card-thumb" src="maps/${m.id}.jpg" alt="${m.name}" loading="lazy" />
        <div class="map-card-info">
          <div class="map-card-top">
            <strong>${m.name}</strong>
            <span class="map-card-count">${m.totalCount}</span>
          </div>
          <div class="map-card-sub">${m.size} · ${m.keySummary}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        selectMap(m.id);
        switchTab('map');
      });
      frag.appendChild(card);
    }
    el.mapsGrid.innerHTML = '';
    el.mapsGrid.appendChild(frag);
  }

  function openGuideModal() {
    const map = currentMap();
    el.guideTitle.textContent = `Guía Táctica · ${map.name}`;
    el.guideBody.innerHTML = `
      <div class="guide-block">
        <h4>${map.mechanicTitle}</h4>
        <p>${map.mechanicDesc}</p>
      </div>
      <div class="guide-block">
        <h4>Llave / Acceso necesario</h4>
        <p>${map.keySummary}</p>
      </div>
      <div class="guide-block">
        <h4>Botín habitual</h4>
        <p>${map.loot}</p>
      </div>
      <div class="guide-block">
        <h4>¿Y Sanhok?</h4>
        <p>Sanhok no tiene salas secretas con llave, pero cuenta con la <strong>Cueva Subterránea</strong> (entrás lanzándote por arriba en paracaídas o desde el agua al oeste) y los <strong>Loot Trucks</strong> blindados que sueltan botín al recibir daño o explotar.</p>
      </div>
      <div class="guide-block">
        <h4>Consejos rápidos en partida</h4>
        <p>• Tocá el ícono de sol arriba para mantener la pantalla encendida junto a tu teclado.<br>• Tocá cualquier pin para marcarlo como looteado y llevar registro en tu escuadra.<br>• Mapas oficiales: PUBG / KRAFTON · Coordenadas comunitarias verificadas (MIT / LootLizard).</p>
      </div>
    `;
    el.guideModal.classList.remove('hidden');
  }

  function selectMap(id) {
    if (!DATA.maps.some(m => m.id === id)) return;
    state.mapId = id;
    state.filter = 'all';
    state.selectedPinId = null;
    localStorage.setItem(STORAGE_MAP, id);
    closePinSheet();
    haptic();
    const map = currentMap();
    el.mapImage.src = `maps/${map.id}.jpg`;
    renderTopBar();
    renderFilterBars();
    renderGrid();
    renderPins();
    renderMatchStats();
    renderMapsGrid();
    resetView();
  }

  function switchTab(tab) {
    state.tab = tab;
    closePinSheet();
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    $('viewMap').classList.toggle('active', tab === 'map');
    $('viewList').classList.toggle('active', tab === 'list');
    $('viewMaps').classList.toggle('active', tab === 'maps');
    if (tab === 'map') {
      requestAnimationFrame(() => {
        if (measureStage()) applyTransform();
        else applyTransform();
      });
    } else if (tab === 'list') {
      renderList();
    } else if (tab === 'maps') {
      renderMapsGrid();
    }
  }

  /* -------- Event Listeners -------- */
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      haptic();
      switchTab(btn.dataset.tab);
    });
  });

  el.btnMapPicker.addEventListener('click', () => {
    haptic();
    switchTab(state.tab === 'maps' ? 'map' : 'maps');
  });

  el.btnGrid.addEventListener('click', () => {
    state.showGrid = !state.showGrid;
    localStorage.setItem(STORAGE_GRID, state.showGrid ? '1' : '0');
    haptic();
    renderGrid();
    showToast(state.showGrid ? 'Cuadrícula activada' : 'Cuadrícula oculta');
  });

  el.btnWake.addEventListener('click', () => {
    state.keepAwake = !state.keepAwake;
    el.btnWake.classList.toggle('active', state.keepAwake);
    haptic();
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.setKeepScreenOn === 'function') {
        window.AndroidBridge.setKeepScreenOn(state.keepAwake);
      }
    } catch {}
    showToast(state.keepAwake ? 'Pantalla siempre encendida: ON' : 'Pantalla siempre encendida: OFF');
  });

  el.btnGuide.addEventListener('click', () => {
    haptic();
    openGuideModal();
  });

  el.btnCloseGuide.addEventListener('click', () => el.guideModal.classList.add('hidden'));
  el.guideModal.addEventListener('click', e => {
    if (e.target === el.guideModal) el.guideModal.classList.add('hidden');
  });

  el.btnZoomIn.addEventListener('click', () => {
    const rect = el.mapViewport.getBoundingClientRect();
    zoomAround(state.view.scale * 1.5, rect.width / 2, rect.height / 2);
  });

  el.btnZoomOut.addEventListener('click', () => {
    const rect = el.mapViewport.getBoundingClientRect();
    zoomAround(state.view.scale / 1.5, rect.width / 2, rect.height / 2);
  });

  el.btnZoomReset.addEventListener('click', () => {
    haptic();
    resetView();
  });

  el.btnResetMatch.addEventListener('click', () => {
    const map = currentMap();
    for (const pt of map.points) delete state.visited[pt.id];
    saveVisited();
    haptic();
    renderPins();
    renderMatchStats();
    showToast(`Checklist de ${map.name} reiniciado`);
  });

  el.btnCloseSheet.addEventListener('click', closePinSheet);
  el.pinBackdrop.addEventListener('click', closePinSheet);

  el.btnSheetZoom.addEventListener('click', () => {
    const map = currentMap();
    const pt = map.points.find(p => p.id === state.selectedPinId);
    if (pt) {
      haptic();
      focusPoint(pt, 4.8);
    }
  });

  el.btnSheetCheck.addEventListener('click', () => {
    if (state.selectedPinId) toggleVisited(state.selectedPinId);
  });

  el.searchInput.addEventListener('input', () => {
    state.search = el.searchInput.value;
    el.btnClearSearch.classList.toggle('hidden', !state.search);
    renderList();
  });

  el.btnClearSearch.addEventListener('click', () => {
    state.search = '';
    el.searchInput.value = '';
    el.btnClearSearch.classList.add('hidden');
    renderList();
  });

  window.addEventListener('resize', () => {
    if (state.tab === 'map') {
      measureStage();
      applyTransform();
    }
  });

  window.handleAndroidBack = () => {
    if (!el.guideModal.classList.contains('hidden')) {
      el.guideModal.classList.add('hidden');
      return true;
    }
    if (!el.pinSheet.classList.contains('hidden')) {
      closePinSheet();
      return true;
    }
    if (state.tab !== 'map') {
      switchTab('map');
      return true;
    }
    return false;
  };

  window.setAndroidSafeArea = (topPx, bottomPx) => {
    document.documentElement.style.setProperty('--safe-top', `${topPx}px`);
    document.documentElement.style.setProperty('--safe-bottom', `${bottomPx}px`);
    requestAnimationFrame(() => {
      measureStage();
      applyTransform();
    });
  };

  /* -------- Init -------- */
  selectMap(state.mapId);
})();
