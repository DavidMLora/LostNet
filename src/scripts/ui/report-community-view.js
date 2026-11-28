/**
 * Comunidad del detalle del reporte (portado de LostNetWEB, mismas peticiones):
 * comentarios (HU-06), denuncia (HU-07), perfil y reputación (HU-09) y recompensa (HU-10).
 */
import { formatReportDate, maskPublicEmail } from './reports-utils.js';

const PERFIL_PUBLICO = '/usuario/perfil-publico';
const COMENTARIOS_GET = '/comentarios';
const COMENTAR_POST = '/comentar';

export const createReportCommunity = ({ getUser, notify } = {}) => {
  const byId = (id) => document.getElementById(id);
  const text = (id, value) => { const node = byId(id); if (node) node.textContent = value == null ? '' : String(value); };
  const hide = (id, hidden) => { const node = byId(id); if (node) node.hidden = hidden; };
  const safeNotify = (message, type = 'info') => { try { notify?.(message, type); } catch { /* sin toast */ } };
  const user = () => { try { return getUser?.() || null; } catch { return null; } };
  const form = byId('form-comment');
  const input = byId('comment-input');
  const list = byId('comments-list');
  let api = null;
  let current = null;
  let generation = 0;

  const errorMessage = (error) => {
    const status = Number(error?.status) || 0;
    if (status === 409) return 'Ya denunciaste este reporte.';
    if (status === 429) return 'Has realizado demasiadas solicitudes. Inténtalo más tarde.';
    if (status === 401 || status === 403) return 'Tu sesión no está autorizada. Inicia sesión de nuevo.';
    if (error?.code === 'network' || error?.code === 'timeout') return 'No pudimos conectar con el servidor. Revisa tu conexión.';
    return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  };

  // ----- Comentarios (HU-06) -----
  const setListState = (message) => {
    if (!list) return;
    const p = document.createElement('p');
    p.className = 'detail-list-state';
    p.textContent = message;
    list.replaceChildren(p);
  };
  const renderComments = (comments) => {
    if (!list) return;
    list.replaceChildren();
    if (!comments.length) setListState('Todavía no hay comentarios.');
    comments.forEach((comment) => {
      const author = typeof comment?.user_name === 'string' && comment.user_name.trim() ? comment.user_name : 'Usuario';
      const article = document.createElement('article');
      article.className = 'detail-comment';
      const avatar = document.createElement('span');
      avatar.className = 'detail-comment-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = Array.from(author.trim())[0]?.toLocaleUpperCase('es') || 'U';
      const body = document.createElement('div');
      body.className = 'detail-comment-body';
      const heading = document.createElement('div');
      heading.className = 'detail-comment-heading';
      const name = document.createElement('span');
      name.className = 'detail-comment-author';
      name.textContent = author;
      heading.append(name);
      const date = comment?.timestamp != null ? formatReportDate(comment.timestamp, { time: true }) : '';
      if (date) {
        const time = document.createElement('span');
        time.className = 'detail-comment-date';
        time.textContent = date;
        heading.append(time);
      }
      const content = document.createElement('p');
      content.className = 'detail-comment-text';
      content.textContent = comment?.text == null ? '' : String(comment.text);
      body.append(heading, content);
      article.append(avatar, body);
      list.append(article);
    });
    text('comments-count', comments.length);
  };
  const loadComments = async (view) => {
    if (!view || !api) return;
    list?.setAttribute('aria-busy', 'true');
    setListState('Cargando comentarios…');
    text('comments-count', '—');
    hide('btn-retry-comments', true);
    text('comments-feedback', '');
    try {
      const comments = await api.get(COMENTARIOS_GET, { report_id: view.id });
      if (view !== current) return;
      renderComments(Array.isArray(comments) ? comments : []);
    } catch {
      if (view !== current) return;
      setListState('No pudimos cargar los comentarios.');
      text('comments-feedback', 'Puedes volver a intentarlo.');
      hide('btn-retry-comments', false);
    } finally {
      list?.setAttribute('aria-busy', 'false');
    }
  };
  byId('btn-retry-comments')?.addEventListener('click', () => { if (current) void loadComments(current); });
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const view = current;
    if (!view || !api) return;
    const commentText = input?.value.trim() || '';
    const error = byId('comment-error');
    const showError = (message) => { if (error) { error.textContent = message; error.hidden = !message; } };
    if (!commentText) { showError('Escribe un comentario antes de enviarlo.'); input?.focus(); return; }
    const me = user();
    if (!me) { showError('Inicia sesión de nuevo para comentar.'); return; }
    showError('');
    const send = byId('btn-send-comment');
    if (send) send.disabled = true;
    try {
      await api.post(COMENTAR_POST, { report_id: view.id, user_name: me.name || 'Usuario LostNet', text: commentText });
      if (input) input.value = '';
      text('comment-confirmation', 'Comentario enviado.');
      await loadComments(view);
    } catch (err) {
      showError(errorMessage(err));
    } finally {
      if (send) send.disabled = false;
    }
  });
  input?.addEventListener('input', () => text('comment-confirmation', ''));

  // ----- Perfil y reputación (HU-09) -----
  const profileModal = byId('user-profile-modal');
  let profileRequest = 0;
  const closeProfile = () => { profileRequest += 1; profileModal?.classList.add('hidden'); };
  byId('btn-close-profile')?.addEventListener('click', closeProfile);
  byId('btn-dismiss-profile')?.addEventListener('click', closeProfile);
  const honorStyle = (rol) => {
    const value = String(rol || 'BUSCADOR').toUpperCase();
    if (value === 'SABUESO') return { label: '🕵️ Sabueso Comunitario (Héroe Local)', bg: '#059669' };
    if (value === 'PERDEDOR') return { label: '🔎 En búsqueda activa (Novato)', bg: '#d97706' };
    return { label: '🔍 Buscador Confiable', bg: '#2563eb' };
  };
  const seniority = (dias) => {
    const d = Math.floor(Number(dias));
    if (!Number.isFinite(d) || d < 0) return '—';
    if (d === 0) return 'Hoy';
    if (d < 30) return `${d}d`;
    if (d < 365) return `${Math.floor(d / 30)}m`;
    const anios = Math.floor(d / 365);
    return `${anios} ${anios === 1 ? 'año' : 'años'}`;
  };
  const setAchievements = (logros) => {
    const keys = Array.isArray(logros) ? logros.map((l) => String(l).toUpperCase()) : [];
    [['modal-badge-sabueso', 'SABUESO'], ['modal-badge-devolvedor', 'DEVOLVEDOR'], ['modal-badge-verificado', 'VERIFICADO']]
      .forEach(([id, key]) => { const el = byId(id); if (el) el.style.opacity = keys.includes(key) ? '1' : '0.3'; });
  };
  const applyProfile = (perfil, loading = false) => {
    const style = honorStyle(perfil?.rol);
    const badge = byId('modal-profile-badge');
    if (badge) badge.style.backgroundColor = style.bg;
    text('modal-profile-badge-name', loading ? 'Calculando honor…' : style.label);
    const raw = Number(perfil?.confianza);
    const confianza = Number.isFinite(raw) ? Math.min(100, Math.max(0, Math.round(raw))) : 0;
    text('modal-profile-pct', loading ? '…' : perfil ? `${confianza}%` : '—');
    const bar = byId('modal-profile-bar');
    if (bar) bar.style.width = `${perfil ? confianza : 0}%`;
    const value = (n) => (loading ? '…' : perfil ? Math.max(0, Number(n) || 0) : '—');
    text('modal-profile-reports', value(perfil?.reportes_publicados));
    text('modal-profile-returns', value(perfil?.objetos_encontrados));
    text('modal-profile-seniority', loading ? '…' : perfil ? seniority(perfil?.dias_en_lostnet) : '—');
    setAchievements(perfil?.logros);
  };
  const openProfile = (target = {}) => {
    const rawEmail = String(target.raw_email || target.email || '').trim();
    const name = target.user_name || target.name || (rawEmail && !rawEmail.includes('*') ? rawEmail.split('@')[0] : 'Usuario LostNet');
    text('modal-profile-avatar', (name.slice(0, 2) || 'US').toUpperCase());
    text('modal-profile-name', name);
    text('modal-profile-email', rawEmail.includes('*') ? rawEmail : maskPublicEmail(rawEmail) || 'Correo oculto');
    applyProfile(null, true);
    profileModal?.classList.remove('hidden');
    const request = ++profileRequest;
    if (!rawEmail || rawEmail.includes('*') || !api) { applyProfile(null); return; }
    api.get(PERFIL_PUBLICO, { email: rawEmail })
      .then((perfil) => { if (request === profileRequest) applyProfile(perfil && typeof perfil === 'object' ? perfil : null); })
      .catch(() => { if (request === profileRequest) applyProfile(null); });
  };
  byId('btn-view-profile')?.addEventListener('click', () => { if (current) openProfile(current.report); });

  // ----- Denunciar publicación (HU-07) -----
  const fakeModal = byId('report-fake-modal');
  const fakeSubmit = byId('btn-submit-fake-report');
  const closeFake = () => {
    fakeModal?.classList.add('hidden');
    if (fakeSubmit) { fakeSubmit.disabled = false; fakeSubmit.textContent = 'Reportar'; }
  };
  byId('btn-close-fake-modal')?.addEventListener('click', closeFake);
  byId('btn-cancel-fake-modal')?.addEventListener('click', closeFake);
  fakeModal?.addEventListener('click', (event) => { if (event.target === fakeModal) closeFake(); });
  byId('btn-report-fake')?.addEventListener('click', () => {
    if (!current) return;
    const first = fakeModal?.querySelector('input[name="fake_reason"]');
    if (first) first.checked = true;
    fakeModal?.classList.remove('hidden');
  });
  fakeSubmit?.addEventListener('click', async () => {
    const view = current;
    const me = user();
    if (!view || !me || !api) return;
    const motivo = fakeModal?.querySelector('input[name="fake_reason"]:checked')?.value || 'Reporte falso';
    fakeSubmit.disabled = true;
    fakeSubmit.textContent = 'Enviando…';
    try {
      await api.post(`/reportes/${encodeURIComponent(view.id)}/denunciar`, { motivo, reportado_por: me.email || me.sub });
      closeFake();
      safeNotify('Publicación reportada. El equipo de moderación revisará el reporte.', 'success');
    } catch (error) {
      closeFake();
      safeNotify(errorMessage(error), Number(error?.status) === 409 ? 'warning' : 'error');
    }
  });

  // ----- Apertura desde el detalle -----
  const open = (report, { kind = 'report', owner = false, available = true } = {}) => {
    generation += 1;
    const isReport = kind !== 'safe' && available && report?.id != null;
    current = isReport ? { id: report.id, report, generation } : null;
    hide('detail-comments-section', !isReport);
    hide('form-comment', !isReport);
    hide('btn-view-profile', !isReport);
    hide('btn-report-fake', !isReport || owner);
    // Recompensa (HU-10)
    const reward = Number(report?.reward ?? report?.recompensa ?? 0);
    const hasReward = isReport && Number.isFinite(reward) && reward > 0;
    hide('detail-reward-section', !hasReward);
    hide('detail-reward-badge', !hasReward);
    if (hasReward) {
      text('detail-reward-amount', reward.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      text('detail-reward-badge-amount', reward.toLocaleString('es-MX'));
    }
    if (input) input.value = '';
    text('comment-confirmation', '');
    const error = byId('comment-error');
    if (error) error.hidden = true;
    if (current) void loadComments(current);
  };

  return {
    init(apiService) { api = apiService; return this; },
    open,
    openProfile,
    close() { current = null; },
  };
};
