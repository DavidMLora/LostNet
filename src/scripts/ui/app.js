/**
 * LostNet · tablero (mapa, lista, publicación, detalle y acciones del propietario).
 * Interfaz portada de LostNetWEB y conectada a los módulos propios de LostNet:
 * sesión (session.js), API (api.js), formulario (report-form.js),
 * propiedad (my-reports.js) y recuperación HU-03 (recovery.js).
 */
import L from 'leaflet';
import { api, ENDPOINTS } from '../api.js';
import { getUser, clearSession } from '../session.js';
import { buildReportFormData } from '../report-form.js';
import { belongsToUser } from '../my-reports.js';
import { marcarRecuperadoLocal, ocultarRecuperadosLocales } from '../recuperados-locales.js';
import { RADIO_KM, distanciaKm, filtrarCercanos } from '../cercania.js';
import { debeMostrarAviso, aceptarAviso } from '../aviso-privacidad.js';
import { createReportCommunity } from './report-community-view.js';
import { initDashboardUI } from './dashboard-ui.js';
import { initReportForm } from './report-form-view.js';
import { createReportDetailView } from './report-detail-view.js';
import { escapeHtml } from './reports-utils.js';
import { createReportCard } from './report-cards.js';
import { createReportPopup } from './report-popup.js';
import {
  icon, getReportTitle, getReportType, getReportCoordinates, getReportCategory,
  getReportImage, getReportKey, maskPublicEmail, uniqueReports,
} from './reports-utils.js';

import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

const MAP = { CENTER: [21.88, -102.29], ZOOM: 13, GPS_ZOOM: 16 };
const CATEGORIES = ['Electrónica', 'Ropa', 'Documentos', 'Otros'];
const DEFAULT_COLORS = { propio: '#2563EB', ajeno: '#EF4444', seguro: '#10B981' };

const $ = (id) => document.getElementById(id);

let toastTimer;
const showToast = (message, type = 'info') => {
  const toast = $('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden', 'bg-gray-900', 'bg-green-600', 'bg-red-600', 'bg-yellow-500');
  toast.classList.add({ success: 'bg-green-600', error: 'bg-red-600', warning: 'bg-yellow-500' }[type] || 'bg-gray-900');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3000);
};

const normalizeCategory = (category) => (CATEGORIES.includes(category) ? category : 'Otros');

// ---------- MAPA ----------
class MapController {
  constructor(elementId) {
    this.elementId = elementId;
    this.map = null;
    this.markers = L.layerGroup();
    this.records = new Map();
    this.syncKeys = null;
    this.userLocation = null;
    this.colors = { ...DEFAULT_COLORS };
  }

  init() {
    if (this.map || !$(this.elementId)) return;
    this.map = L.map(this.elementId, { zoomControl: false }).setView(MAP.CENTER, MAP.ZOOM);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · LostNet',
    }).addTo(this.map);
    this.markers.addTo(this.map);
  }

  setColors(serverColors) {
    if (!serverColors) return;
    this.colors = {
      propio: serverColors.pin_propio || this.colors.propio,
      ajeno: serverColors.pin_ajeno || this.colors.ajeno,
      seguro: serverColors.pin_seguro || this.colors.seguro,
    };
  }

  updateUserLocation(lat, lon) {
    this.userLocation = { lat, lon };
    this.userMarker?.remove();
    this.userAccuracy?.remove();
    this.userAccuracy = L.circle([lat, lon], { radius: 20, color: '#3B82F6', fillOpacity: 0.2 }).addTo(this.map);
    this.userMarker = L.circleMarker([lat, lon], { radius: 6, color: '#3B82F6', fillOpacity: 1, stroke: false }).addTo(this.map);
  }

  setNearbyCircle(active) {
    this.nearbyCircle?.remove();
    this.nearbyCircle = null;
    if (!active || !this.userLocation || !this.map) return;
    this.nearbyCircle = L.circle([this.userLocation.lat, this.userLocation.lon], {
      radius: RADIO_KM * 1000, color: '#2563EB', weight: 1.5, fillOpacity: 0.06, dashArray: '6 6',
    }).addTo(this.map);
  }

  flyTo(lat, lon) {
    this.map?.flyTo([lat, lon], MAP.GPS_ZOOM, { animate: true, duration: 1 });
  }

  beginSync() { this.syncKeys = new Set(); }

  endSync() {
    if (!this.syncKeys) return;
    for (const [key, record] of this.records) {
      if (this.syncKeys.has(key)) continue;
      this.markers.removeLayer(record.marker);
      record.marker.off();
      this.records.delete(key);
    }
    this.syncKeys = null;
  }

  getMarker(report, kind = 'report') {
    return this.records.get((kind === 'safe' ? 'SAFE:' : 'REPORT:') + getReportKey(report))?.marker;
  }

  addMarker(data, { safe = false, isOwner = false, imageUrl = '', onDetails, onDelete, onSelect } = {}) {
    const coordinates = getReportCoordinates(data);
    if (!coordinates) return;
    const { lat, lon } = coordinates;
    const key = (safe ? 'SAFE:' : 'REPORT:') + getReportKey(data);
    this.syncKeys?.add(key);
    const color = safe ? this.colors.seguro : isOwner ? this.colors.propio : this.colors.ajeno;
    const shape = document.createElement('div');
    Object.assign(shape.style, {
      width: safe ? '18px' : '16px', height: safe ? '18px' : '16px', backgroundColor: color,
      borderRadius: safe ? '4px' : '50%', border: '2px solid white', boxShadow: '0 1px 6px #16344c40',
    });
    if (safe) shape.style.transform = 'rotate(45deg)';
    const className = safe ? 'safe-point-marker' : 'custom-marker';
    const stamp = `${color}:${className}`;
    let record = this.records.get(key);
    if (!record) {
      const marker = L.marker([lat, lon], { icon: L.divIcon({ className, html: shape.outerHTML }) });
      record = { marker, stamp };
      this.records.set(key, record);
      marker.addTo(this.markers);
      marker.on('popupopen', () => { if (!safe) record.onSelect?.(record.data); });
    } else {
      record.marker.setLatLng([lat, lon]);
      if (record.stamp !== stamp) record.marker.setIcon(L.divIcon({ className, html: shape.outerHTML }));
      record.stamp = stamp;
    }
    record.data = data;
    record.onSelect = onSelect;
    const { marker } = record;
    marker.getElement()?.setAttribute('aria-label', safe
      ? `Punto seguro: ${data.nombre || 'Sin nombre'}`
      : `${getReportType(data).label}${isOwner ? ', tu reporte: ' : ': '}${getReportTitle(data)}`);
    const popup = createReportPopup(data, {
      safe, isOwner, imageUrl,
      onDetails: () => onDetails?.(record.data),
      onDelete: () => onDelete?.(record.data.id),
    });
    if (marker.getPopup()) marker.setPopupContent(popup);
    else marker.bindPopup(popup, { className: 'lostnet-popup', minWidth: 210, maxWidth: 280 });
  }
}

// ---------- APLICACIÓN ----------
const initApp = async () => {
  const currentUser = getUser();
  if (!currentUser) {
    window.location.replace('/');
    return;
  }

  const mapController = new MapController('map');
  const dashboardUI = initDashboardUI(currentUser);
  const state = { reports: [], safePoints: [], alerts: [], filterText: '', categories: new Set(), mine: false, nearby: false };
  let selecting = false;
  let loading = false;
  let reportsLoaded = false;
  let safeLoaded = false;
  let reportsError = false;
  let safeError = false;
  let selectedKey = null;
  let generation = 0;

  const ui = {
    list: $('reports-list'),
    refresh: $('btn-refresh'),
    gps: $('btn-gps'),
    add: $('btn-add-report'),
    search: $('search-input'),
    status: $('status-indicator'),
    reportModal: $('report-modal'),
  };

  const owns = (report) => belongsToUser(report, currentUser);
  const findReport = (id) => state.reports.find((item) => String(item.id) === String(id));

  const community = createReportCommunity({ getUser, notify: showToast });
  const detail = createReportDetailView({ getUser, notify: showToast, community });

  const setSelected = (report) => {
    selectedKey = getReportKey(report);
    ui.list?.querySelectorAll('.rpt-card').forEach((card) => {
      const selected = card.dataset.reportKey === selectedKey;
      card.classList.toggle('is-selected', selected);
      card.classList.toggle('rpt-card--selected', selected);
      card.dataset.selected = String(selected);
      card.querySelector('.rpt-card-open')?.setAttribute('aria-pressed', String(selected));
    });
  };

  const openDetail = (report, kind = 'report') => {
    if (kind !== 'safe') setSelected(report);
    detail.open(report, { kind });
  };

  const locate = (report, _coords, { kind = 'report' } = {}) => {
    const coords = getReportCoordinates(report);
    if (!coords) { openDetail(report, kind); return; }
    if (kind !== 'safe') setSelected(report);
    if (window.innerWidth < 768) dashboardUI.collapsePanel();
    mapController.flyTo(coords.lat, coords.lon);
    mapController.getMarker(report, kind)?.openPopup();
  };

  const showListState = (kind) => {
    if (!ui.list) return;
    if (kind === 'loading') {
      ui.list.innerHTML = Array.from({ length: 3 }, () =>
        '<div class="rpt-skeleton" aria-hidden="true"><span class="rpt-skeleton-photo"></span><span class="rpt-skeleton-copy"><span class="rpt-skeleton-line"></span><span class="rpt-skeleton-line"></span></span></div>').join('');
      return;
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'rpt-list-state';
    wrapper.innerHTML = icon(kind === 'error' ? 'refresh' : 'search', 28);
    const title = document.createElement('strong');
    title.textContent = kind === 'error' ? 'No pudimos cargar los reportes' : 'No hay reportes para mostrar';
    const message = document.createElement('p');
    message.textContent = kind === 'error' ? 'Revisa tu conexión y vuelve a intentarlo.' : 'Prueba otra búsqueda o cambia los filtros.';
    wrapper.append(title, message);
    if (kind === 'error') {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Volver a intentar';
      retry.addEventListener('click', () => loadData());
      wrapper.append(retry);
    }
    ui.list.replaceChildren(wrapper);
  };

  // ----- ELIMINAR (CU-10) -----
  const deleteReport = async (reportId) => {
    const report = findReport(reportId);
    if (!report || !owns(report)) {
      showToast('No tienes permiso para eliminar este reporte.', 'warning');
      return false;
    }
    if (!window.confirm('¿Seguro que quieres eliminar este reporte?\n\nEsta acción no se puede deshacer.')) return false;
    try {
      await api.delete(`${ENDPOINTS.REPORTES}/${encodeURIComponent(reportId)}`, { user_id: currentUser.sub });
      state.reports = state.reports.filter((item) => String(item.id) !== String(reportId));
      render();
      showToast('Reporte eliminado correctamente.', 'success');
      return true;
    } catch {
      showToast('No pudimos eliminar el reporte. Inténtalo de nuevo.', 'error');
      return false;
    }
  };

  // ----- EDITAR (CU-10) -----
  const updateReport = async (report, changes) => {
    if (!owns(report)) throw new Error('Solo puedes editar tus propios reportes.');
    await api.put(`${ENDPOINTS.REPORTES}/${encodeURIComponent(report.id)}`, {
      user_id: currentUser.sub,
      email: currentUser.email,
      ...changes,
      type: changes.status,
    });
    const updated = { ...report, ...changes, title: changes.description };
    state.reports = state.reports.map((item) => (item === report ? updated : item));
    render();
    showToast('Cambios guardados.', 'success');
    return updated;
  };

  // ----- LO RECUPERÉ (HU-03) -----
  // El servidor aún no acepta RECUPERADO (B2): la recuperación se guarda en este navegador.
  const markRecovered = async (report) => {
    if (!owns(report)) return false;
    if (!window.confirm('¿Confirmas que ya recuperaste este objeto?\n\nEl reporte dejará de mostrarse en el mapa.')) return false;
    marcarRecuperadoLocal(currentUser, report.id);
    render();
    showToast('¡Qué bien! El reporte se marcó como recuperado.', 'success');
    return true;
  };

  detail.init(api, { locate, deleteReport, updateReport, markRecovered });

  // ----- RENDER -----
  const render = () => {
    mapController.beginSync();
    const term = state.filterText.trim().toLowerCase();
    let visible = ocultarRecuperadosLocales(state.reports, currentUser).filter((report) => {
      if (term && !getReportTitle(report).toLowerCase().includes(term)) return false;
      if (state.categories.size && !state.categories.has(normalizeCategory(getReportCategory(report)))) return false;
      if (state.mine && !owns(report)) return false;
      return true;
    });
    // HU-04: solo los reportes a 2.5 km (sin ubicación, filtrarCercanos devuelve todos).
    if (state.nearby && mapController.userLocation) {
      const conCoordenadas = visible.map((report) => ({ report, ...getReportCoordinates(report) })).filter((item) => item.lat != null);
      visible = filtrarCercanos(conCoordenadas, mapController.userLocation).map((item) => item.report);
    }

    ui.list?.replaceChildren();
    if (!reportsLoaded && loading) showListState('loading');
    else if (!visible.length) showListState(reportsError ? 'error' : 'empty');

    visible.forEach((report) => {
      const isOwner = owns(report);
      mapController.addMarker(report, {
        isOwner,
        imageUrl: getReportImage(report, api),
        onDetails: (item) => openDetail(item),
        onDelete: deleteReport,
        onSelect: setSelected,
      });
      ui.list?.append(createReportCard(report, {
        api,
        isOwner,
        selected: selectedKey === getReportKey(report),
        onLocate: locate,
        onDetails: (item) => openDetail(item),
        onDelete: deleteReport,
      }));
    });
    state.safePoints.forEach((point) => mapController.addMarker(point, {
      safe: true,
      imageUrl: getReportImage(point, api),
      onDetails: (item) => openDetail(item, 'safe'),
    }));
    mapController.endSync();

    if ($('stat-reportes')) $('stat-reportes').textContent = reportsLoaded ? visible.length : '—';
    if ($('stat-seguros')) $('stat-seguros').textContent = safeLoaded ? state.safePoints.length : '—';
    const feedback = $('reports-feedback');
    if (feedback) {
      feedback.textContent = loading ? 'Actualizando reportes…'
        : reportsError ? (reportsLoaded ? 'No pudimos actualizar. Se muestran los últimos datos cargados.' : 'No pudimos obtener los reportes.')
          : safeError ? 'Reportes actualizados. No pudimos actualizar los puntos seguros.'
            : visible.length ? 'Selecciona un reporte para localizarlo o ver su detalle.' : 'Sin resultados con los filtros actuales.';
    }
    ui.list?.setAttribute('aria-busy', String(loading));
    if ($('profile-report-count')) {
      $('profile-report-count').textContent = ocultarRecuperadosLocales(state.reports, currentUser).filter(owns).length;
    }
  };

  const setStatus = (label) => {
    if (ui.status) ui.status.innerHTML = `<span class="status-dot"></span>${label}`;
  };

  // ----- CARGA DE DATOS -----
  const loadData = async () => {
    const current = ++generation;
    if (!mapController.map) return;
    loading = true;
    setStatus('Actualizando…');
    dashboardUI.setConnection('loading');
    ui.refresh?.setAttribute('aria-busy', 'true');
    render();
    const [reportsRes, safeRes, configRes, alertsRes] = await Promise.allSettled([
      api.get(ENDPOINTS.REPORTES),
      api.get(ENDPOINTS.PUNTOS_SEGUROS),
      api.get(ENDPOINTS.CONFIG),
      api.get(ENDPOINTS.ALERTAS, { email: currentUser.email }),
    ]);
    if (current !== generation) return;

    reportsError = reportsRes.status !== 'fulfilled' || !Array.isArray(reportsRes.value);
    safeError = safeRes.status !== 'fulfilled' || !Array.isArray(safeRes.value);
    if (configRes.status === 'fulfilled') mapController.setColors(configRes.value?.colores_mapa);
    if (alertsRes.status === 'fulfilled' && Array.isArray(alertsRes.value)) state.alerts = alertsRes.value;
    if (!reportsError) {
      state.reports = uniqueReports(reportsRes.value).map((raw) => ({
        ...raw,
        raw_email: raw.email,
        email: maskPublicEmail(raw.email),
        security_answer: undefined,
        // La propiedad se calcula con el correo original antes de enmascararlo.
        user_id: raw.user_id ?? (belongsToUser(raw, currentUser) ? currentUser.sub : raw.user_id),
      }));
      reportsLoaded = true;
    }
    if (!safeError) {
      state.safePoints = uniqueReports(safeRes.value);
      safeLoaded = true;
    }
    loading = false;
    const offline = reportsError || safeError;
    dashboardUI.setConnection(offline ? 'offline' : 'online');
    setStatus(!offline ? 'En línea' : reportsError && safeError ? 'Sin conexión' : 'Conexión parcial');
    ui.refresh?.setAttribute('aria-busy', 'false');
    render();
    refreshBadge();
  };

  // ----- PUBLICAR (CU-03 / CU-07) -----
  mapController.init();
  const setSelection = (active) => {
    selecting = active;
    dashboardUI.setSelectionMode(active);
    if ($('map')) $('map').style.cursor = active ? 'crosshair' : '';
    if (active) dashboardUI.collapsePanel();
  };

  const reportForm = initReportForm({
    getUser,
    publish: ({ user, fields, photo }) => {
      const description = String(fields.get('description') ?? '').trim();
      const formData = buildReportFormData({
        user,
        status: fields.get('status'),
        title: description,
        description,
        category: String(fields.get('category') ?? 'Otros'),
        photo,
        latitude: fields.get('lat'),
        longitude: fields.get('lon'),
        phone: fields.get('phone') ?? '',
        securityQuestion: fields.get('security_question') ?? '',
        securityAnswer: fields.get('security_answer') ?? '',
      });
      // HU-10: recompensa opcional solo en objetos perdidos.
      const reward = Number(fields.get('reward'));
      if (formData.get('status') === 'LOST' && Number.isFinite(reward) && reward > 0) formData.set('reward', String(Math.round(reward)));
      return api.post(ENDPOINTS.REPORTAR, formData);
    },
    onPublished: () => setTimeout(loadData, 1500),
    onChangeLocation: () => {
      setSelection(true);
      showToast('Elige la ubicación del reporte en el mapa.', 'info');
    },
    notify: showToast,
  });

  mapController.map?.on('click', (event) => {
    if (!selecting) return;
    setSelection(false);
    $('toast')?.classList.add('hidden');
    reportForm.open(event.latlng.lat, event.latlng.lng);
  });

  ui.add?.addEventListener('click', () => {
    if (reportForm.isSubmitting()) {
      showToast('Tu reporte sigue publicándose. Espera a que termine.', 'info');
      return;
    }
    setSelection(!selecting);
    if (selecting) showToast('Haz clic en el mapa donde quieras colocar el reporte.', 'info');
  });

  // ----- CONTROLES -----
  ui.refresh?.addEventListener('click', () => loadData());
  $('btn-zoom-in')?.addEventListener('click', () => mapController.map?.zoomIn());
  $('btn-zoom-out')?.addEventListener('click', () => mapController.map?.zoomOut());
  $('btn-logout')?.addEventListener('click', () => {
    try { clearSession(); } catch { /* almacenamiento no disponible */ }
    window.location.replace('/');
  });

  const updateLocation = (position, center = true) => {
    mapController.updateUserLocation(position.coords.latitude, position.coords.longitude);
    if (center && mapController.userLocation) mapController.flyTo(mapController.userLocation.lat, mapController.userLocation.lon);
    mapController.setNearbyCircle(state.nearby);
    if (state.nearby) render();
    refreshBadge();
  };
  ui.gps?.addEventListener('click', () => {
    if (!navigator.geolocation) { showToast('Este navegador no ofrece ubicación.', 'warning'); return; }
    ui.gps.setAttribute('aria-busy', 'true');
    navigator.geolocation.getCurrentPosition(
      (position) => { updateLocation(position); ui.gps.setAttribute('aria-busy', 'false'); },
      () => {
        ui.gps.setAttribute('aria-busy', 'false');
        showToast('No pudimos obtener tu ubicación. Revisa el permiso del navegador.', 'warning');
      },
      { timeout: 10000 },
    );
  });

  // ----- FILTROS (CU-14) -----
  ui.search?.addEventListener('input', (event) => { state.filterText = event.target.value; render(); });
  $('filter-mine')?.addEventListener('change', (event) => { state.mine = event.target.checked; render(); });
  document.querySelectorAll('.filter-cat').forEach((input) => {
    input.addEventListener('change', (event) => {
      if (event.target.checked) state.categories.add(event.target.value);
      else state.categories.delete(event.target.value);
      render();
    });
  });

  // ----- CERCA DE MÍ (HU-04) -----
  const nearbyInput = $('filter-nearby');
  const setNearby = (active) => {
    state.nearby = active;
    if (nearbyInput) nearbyInput.checked = active;
    mapController.setNearbyCircle(active);
    render();
  };
  nearbyInput?.addEventListener('change', (event) => {
    if (!event.target.checked) { setNearby(false); return; }
    if (mapController.userLocation) { setNearby(true); return; }
    event.target.checked = false;
    if (!navigator.geolocation) { showToast('Este navegador no ofrece ubicación; seguimos mostrando todos los reportes.', 'warning'); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => { updateLocation(position); setNearby(true); },
      // CA2: sin permiso se siguen viendo todos los reportes y se explica cómo darlo.
      () => showToast('Sin permiso de ubicación seguimos mostrando todos los reportes. Actívalo en la configuración del navegador.', 'warning'),
      { timeout: 10000 },
    );
  });
  $('btn-clear-filters')?.addEventListener('click', () => { if (state.nearby) setNearby(false); });

  // ----- ALERTAS Y REPORTES CERCANOS (HU-05) -----
  const drawer = $('notifications-menu');
  const badge = $('badge-notifications');
  const nearbyReports = () => {
    if (!mapController.userLocation) return [];
    return ocultarRecuperadosLocales(state.reports, currentUser).filter((report) => {
      const coords = getReportCoordinates(report);
      return coords && !owns(report) && distanciaKm(mapController.userLocation, coords) <= RADIO_KM;
    });
  };
  function refreshBadge() {
    badge?.classList.toggle('hidden', !state.alerts.length && !nearbyReports().length);
  }
  const timeAgo = (unixSecs) => {
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(unixSecs || 0));
    if (diff < 60) return 'Ahora';
    if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `Hace ${Math.floor(diff / 3600)} h`;
    return `Hace ${Math.floor(diff / 86400)} d`;
  };
  const populateNotifications = () => {
    const listNode = $('notifications-list');
    if (!listNode) return;
    const items = state.alerts.map((alert) => ({
      icon: '🔔', title: alert.title || 'Notificación', body: alert.message || '', ts: Number(alert.timestamp) || 0,
      lat: alert.lat_objeto ?? null, lon: alert.lon_objeto ?? null, report: null,
    }));
    nearbyReports().forEach((report) => {
      const coords = getReportCoordinates(report);
      const km = distanciaKm(mapController.userLocation, coords);
      items.push({ icon: '📍', title: `Cerca de ti: ${getReportTitle(report)}`, body: `A ${km.toFixed(1)} km de tu ubicación`, ts: Number(report.timestamp) || 0, lat: coords.lat, lon: coords.lon, report });
    });
    items.sort((a, b) => b.ts - a.ts);
    if (!items.length) {
      listNode.innerHTML = '<p class="list-message">No tienes notificaciones por ahora. Activa tu ubicación para ver reportes cercanos.</p>';
      return;
    }
    listNode.replaceChildren(...items.map((item) => {
      const button = document.createElement('button');
      button.className = 'notification-item';
      button.innerHTML = `<span class="notif-icon" aria-hidden="true">${item.icon}</span><span class="flex-1 min-w-0"><strong class="truncate">${escapeHtml(item.title)}</strong><span class="notif-body">${escapeHtml(item.body)}</span><small>${item.ts ? timeAgo(item.ts) : ''}</small></span><span aria-hidden="true">›</span>`;
      button.addEventListener('click', () => {
        setNotificationsOpen(false);
        if (item.report) locate(item.report);
        else if (item.lat != null && item.lon != null) mapController.flyTo(item.lat, item.lon);
      });
      return button;
    }));
  };
  let drawerReturnFocus = null;
  const setNotificationsOpen = (open) => {
    if (!drawer || open === !drawer.hidden) return;
    if (open) drawerReturnFocus = document.activeElement;
    drawer.hidden = !open;
    drawer.inert = !open;
    if ($('notifications-backdrop')) $('notifications-backdrop').hidden = !open;
    $('btn-notifications-sidebar')?.setAttribute('aria-expanded', String(open));
    if (open) { populateNotifications(); badge?.classList.add('hidden'); $('btn-close-notifications')?.focus(); }
    else drawerReturnFocus?.focus?.();
  };
  $('btn-notifications-sidebar')?.addEventListener('click', () => setNotificationsOpen(true));
  $('btn-profile-alerts')?.addEventListener('click', () => setNotificationsOpen(true));
  $('btn-close-notifications')?.addEventListener('click', () => setNotificationsOpen(false));
  $('notifications-backdrop')?.addEventListener('click', () => setNotificationsOpen(false));

  // ----- MI HONOR Y REPUTACIÓN (HU-09) -----
  $('btn-my-honor')?.addEventListener('click', () => community.openProfile({ raw_email: currentUser.email, name: currentUser.name }));

  // ----- AVISO DE PRIVACIDAD (HU-08) -----
  const privacy = $('privacy-modal');
  const showPrivacy = (required) => {
    if (!privacy) return;
    privacy.dataset.required = String(required);
    $('btn-privacy-close').hidden = required;
    $('btn-privacy-accept').hidden = !required;
    privacy.classList.remove('hidden');
    $(required ? 'btn-privacy-accept' : 'btn-privacy-close')?.focus();
  };
  $('btn-privacy-accept')?.addEventListener('click', () => {
    try { aceptarAviso(currentUser); } catch { /* sin almacenamiento: se volverá a mostrar */ }
    privacy?.classList.add('hidden');
  });
  $('btn-privacy-close')?.addEventListener('click', () => privacy?.classList.add('hidden'));
  $('btn-privacy')?.addEventListener('click', () => showPrivacy(false));
  $('btn-help-privacy')?.addEventListener('click', () => showPrivacy(false));
  let mustAccept;
  try { mustAccept = debeMostrarAviso(currentUser); } catch { mustAccept = true; }
  if (mustAccept) showPrivacy(true);

  // ----- DIÁLOGOS ACCESIBLES -----
  const dialogs = [ui.reportModal, $('view-modal')].filter(Boolean);
  dialogs.forEach((modal) => {
    let wasOpen = false;
    let returnFocus;
    new MutationObserver(() => {
      const open = !modal.classList.contains('hidden');
      if (open === wasOpen) return;
      wasOpen = open;
      const root = document.querySelector('.lostnet-dashboard');
      if (root) root.inert = dialogs.some((dialog) => !dialog.classList.contains('hidden'));
      if (open) {
        returnFocus = document.activeElement;
        modal.querySelector('button, input, select, textarea, a[href]')?.focus();
      } else if (returnFocus?.isConnected) returnFocus.focus();
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
  });
  document.addEventListener('keydown', (event) => {
    const active = [...dialogs].reverse().find((dialog) => !dialog.classList.contains('hidden'));
    if (event.key === 'Escape') {
      if (privacy && !privacy.classList.contains('hidden')) {
        if (privacy.dataset.required !== 'true') privacy.classList.add('hidden');
      } else if (drawer && !drawer.hidden) setNotificationsOpen(false);
      else if (active) active.classList.add('hidden');
      else if (selecting) setSelection(false);
      else return;
      event.preventDefault();
      return;
    }
    if (event.key !== 'Tab' || !active) return;
    const focusable = [...active.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')]
      .filter((node) => !node.disabled && !node.hidden && node.getClientRects().length);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  });

  // ----- ARRANQUE -----
  if (mapController.map) {
    await loadData();
    navigator.geolocation?.getCurrentPosition(
      (position) => updateLocation(position, false),
      () => { /* sin ubicación: el mapa sigue activo */ },
      { timeout: 10000 },
    );
  }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
else initApp();
