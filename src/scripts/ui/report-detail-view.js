/**
 * Detalle del reporte (HU-01), contacto por WhatsApp (HU-02) y acciones del
 * propietario: confirmar recuperación (HU-03), editar y eliminar (CU-10).
 * La lógica de negocio vive en los módulos probados con TDD:
 * report-detail.js, contact.js y recovery.js.
 */
import { armarDetalle, FOTO_GENERICA } from '../report-detail.js';
import { enmascararTelefono, enlaceWhatsApp, puedeContactar } from '../contact.js';
import { belongsToUser } from '../my-reports.js';
import {
  getReportTitle, getReportType, getReportCategory, getReportCoordinates,
  getReportDate, getReportDateISO, getReportImage, getLocationLabel, maskPublicEmail
} from './reports-utils.js';

const byId = (id) => document.getElementById(id);
const text = (id, value) => { const node = byId(id); if (node) node.textContent = value == null ? '' : String(value); };
const hide = (id, hidden) => { const node = byId(id); if (node) node.hidden = hidden; };
const validId = (id) => (typeof id === 'string' && id.trim() !== '') || (typeof id === 'number' && Number.isFinite(id));

/** Adapta un reporte de la API al formato que esperan las funciones de HU-01. */
export const toDetalleInput = (report, api) => {
  const coords = getReportCoordinates(report);
  return {
    id: report?.id,
    title: getReportTitle(report),
    description: getReportTitle(report),
    category: getReportCategory(report) || 'Otros',
    type: report?.status,
    photo_url: getReportImage(report, api) || '',
    created_at: getReportDateISO(report) || null,
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
  };
};

/** Teléfono local de 10 dígitos para HU-02; vacío si viene enmascarado o incompleto. */
export const telefonoDeContacto = (report) => {
  const raw = report?.phone;
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  const value = String(raw).trim();
  if (!value || value.includes('*')) return '';
  let digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('52')) digits = digits.slice(2);
  if (digits.length === 13 && digits.startsWith('521')) digits = digits.slice(3);
  return digits.length === 10 ? digits : '';
};

export const createReportDetailView = ({ getUser, notify, community } = {}) => {
  const modal = byId('view-modal');
  const editForm = byId('detail-edit-form');
  let api = null;
  let actions = {};
  let current = null;
  let busy = false;

  const user = () => { try { return getUser?.() || null; } catch { return null; } };
  const safeNotify = (message, type) => { try { notify?.(message, type); } catch { /* sin toast */ } };
  const isOwner = (report) => Boolean(report && belongsToUser(report, user()));
  const close = () => { modal?.classList.add('hidden'); hide('detail-edit-form', true); community?.close(); };

  const setBusy = (value) => {
    busy = value;
    ['btn-detail-recovered', 'btn-detail-edit', 'btn-detail-delete', 'btn-edit-save'].forEach((id) => {
      const node = byId(id);
      if (node) node.disabled = value;
    });
  };

  const showImage = (url) => {
    const image = byId('detail-hero-image');
    hide('detail-hero-image', true);
    hide('detail-image-fallback', false);
    if (!image) return;
    image.onload = null;
    image.onerror = null;
    image.removeAttribute('src');
    if (!url) return;
    image.onload = () => { image.hidden = false; hide('detail-image-fallback', true); };
    image.onerror = () => { image.hidden = true; hide('detail-image-fallback', false); };
    image.src = url;
  };

  const openSafePoint = (point) => {
    hide('detail-unavailable', true);
    hide('detail-main', false);
    text('detail-type', 'Punto seguro');
    byId('detail-type').dataset.type = 'safe';
    hide('detail-category', true);
    hide('detail-own', true);
    text('detail-title', point.nombre || 'Punto seguro');
    hide('detail-date', true);
    hide('detail-retention', true);
    text('detail-publisher', 'Punto seguro');
    const coords = getReportCoordinates(point);
    hide('detail-location-section', !coords);
    text('detail-location-text', coords ? getLocationLabel(point) : '');
    text('detail-contact-note', point.horario || 'Horario no indicado.');
    hide('btn-whatsapp-action', true);
    hide('detail-security-section', true);
    hide('detail-owner-actions', true);
    showImage(getReportImage(point, api));
  };

  const openReport = (report) => {
    const entrada = toDetalleInput(report, api);
    // HU-01: se arma el detalle con la función probada; sin fecha conocida no se calcula la vigencia.
    const detalle = entrada.created_at ? armarDetalle(entrada, new Date()) : {
      disponible: true, titulo: entrada.title, categoria: entrada.category,
      tipo: entrada.type === 'FOUND' ? 'Encontrado' : 'Perdido',
      foto: entrada.photo_url || FOTO_GENERICA, diasRestantes: null,
    };
    if (detalle.disponible === false) {
      text('detail-unavailable', detalle.mensaje);
      hide('detail-unavailable', false);
      hide('detail-main', true);
      return false;
    }
    hide('detail-unavailable', true);
    hide('detail-main', false);

    const type = getReportType(report);
    text('detail-type', report.status === 'RECUPERADO' ? 'Recuperado' : detalle.tipo || type.label);
    byId('detail-type').dataset.type = type.key;
    text('detail-category', detalle.categoria);
    hide('detail-category', !detalle.categoria);
    text('detail-title', detalle.titulo);
    const date = getReportDate(report);
    text('detail-date', date);
    hide('detail-date', !date);
    const dias = Number(detalle.diasRestantes);
    const retention = !Number.isFinite(dias) ? ''
      : dias === 1 ? 'Queda 1 día de vigencia.' : `Quedan ${dias} días de vigencia.`;
    text('detail-retention', retention);
    hide('detail-retention', !retention);
    text('detail-publisher', report.email ? maskPublicEmail(report.raw_email || report.email) || 'Usuario' : 'Usuario');

    const coords = getReportCoordinates(report);
    hide('detail-location-section', !coords);
    text('detail-location-text', coords ? getLocationLabel(report) : '');

    const question = typeof report.security_question === 'string' ? report.security_question.trim() : '';
    const hasQuestion = Boolean(question && question.toUpperCase() !== 'N/A');
    hide('detail-security-section', !hasQuestion);
    text('detail-security-question', hasQuestion ? question : '');

    // HU-02: contacto por WhatsApp con el número enmascarado.
    const owner = isOwner(report);
    hide('detail-own', !owner);
    const telefono = telefonoDeContacto(report);
    const viewer = user();
    const canContact = !owner && Boolean(viewer) && puedeContactar(
      { has_phone: Boolean(telefono), user_id: report.user_id },
      { id: viewer.sub },
    );
    const whatsApp = byId('btn-whatsapp-action');
    if (whatsApp) {
      whatsApp.hidden = !canContact;
      if (canContact) whatsApp.href = enlaceWhatsApp(telefono, { title: detalle.titulo });
      else whatsApp.removeAttribute('href');
    }
    text('detail-contact-note', owner
      ? 'Este es tu reporte.'
      : telefono ? `Teléfono: ${enmascararTelefono(telefono)}` : 'Este reporte no tiene un teléfono de contacto. Puedes acordar la entrega en un punto seguro.');

    // HU-03 y CU-10: acciones del propietario.
    const ownerActions = owner && validId(report.id);
    hide('detail-owner-actions', !ownerActions);
    hide('btn-detail-recovered', report.status === 'RECUPERADO');
    hide('detail-edit-form', true);
    showImage(detalle.foto === FOTO_GENERICA ? '' : detalle.foto);
    return true;
  };

  const open = (report, { kind = 'report' } = {}) => {
    if (!modal || !report) return;
    current = { report, kind };
    byId('view-modal-content')?.scrollTo?.(0, 0);
    let available = true;
    if (kind === 'safe') openSafePoint(report);
    else available = openReport(report);
    community?.open(report, { kind, owner: isOwner(report), available });
    setBusy(false);
    modal.classList.remove('hidden');
  };

  byId('btn-close-view')?.addEventListener('click', close);
  byId('btn-detail-map')?.addEventListener('click', () => {
    if (!current) return;
    const { report, kind } = current;
    close();
    actions.locate?.(report, getReportCoordinates(report), { kind });
  });

  byId('btn-detail-recovered')?.addEventListener('click', async () => {
    if (!current || busy || !isOwner(current.report)) return;
    setBusy(true);
    try {
      const done = await actions.markRecovered?.(current.report);
      if (done) close();
    } catch (error) {
      safeNotify(error?.message || 'No pudimos marcar el reporte como recuperado.', 'error');
    } finally { setBusy(false); }
  });

  byId('btn-detail-delete')?.addEventListener('click', async () => {
    if (!current || busy || !isOwner(current.report)) return;
    setBusy(true);
    try {
      const done = await actions.deleteReport?.(current.report.id);
      if (done) close();
    } finally { setBusy(false); }
  });

  byId('btn-detail-edit')?.addEventListener('click', () => {
    if (!current || !isOwner(current.report) || !editForm) return;
    const { report } = current;
    editForm.elements.description.value = getReportTitle(report).slice(0, 30);
    editForm.elements.category.value = getReportCategory(report) || 'Otros';
    editForm.elements.status.value = report.status === 'FOUND' ? 'FOUND' : 'LOST';
    hide('edit-error', true);
    editForm.hidden = false;
    editForm.elements.description.focus();
  });
  byId('btn-edit-cancel')?.addEventListener('click', () => hide('detail-edit-form', true));
  editForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!current || busy || !isOwner(current.report)) return;
    const description = editForm.elements.description.value.trim();
    if (description.length < 3) {
      text('edit-error', 'La descripción debe tener al menos 3 caracteres.');
      hide('edit-error', false);
      return;
    }
    setBusy(true);
    try {
      const updated = await actions.updateReport?.(current.report, {
        description,
        category: editForm.elements.category.value,
        status: editForm.elements.status.value,
      });
      if (updated) { current.report = updated; openReport(updated); }
    } catch (error) {
      text('edit-error', error?.message || 'No pudimos guardar los cambios.');
      hide('edit-error', false);
    } finally { setBusy(false); }
  });

  const controller = {
    init(apiService, nextActions = {}) { api = apiService; actions = nextActions; community?.init(apiService); return controller; },
    open,
    close,
  };
  return controller;
};
