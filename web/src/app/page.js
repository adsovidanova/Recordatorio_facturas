'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '../lib/supabase';

const OPERATOR_LOGIN = 'operador.pagos@example.com';
const blank = { company_name: '', payment_reference: '', amount: '', due_date: '', service_details: '', service_location: '' };
const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value) || 0);
const dateText = value => new Date(`${value}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
const dateInDays = days => { const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + days); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
const isReminderDue = invoice => invoice.status === 'pending' && invoice.due_date >= dateInDays(0) && invoice.due_date <= dateInDays(5);

function ActionIcon({ name }) {
  const common = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, focusable: 'false' };
  if (name === 'invoice') return <svg {...common}><path d="M4 1.5h5.5L13 5v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1M9 2.5v3h3" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round"/><path d="M5.5 8h5m-5 2.5h5m-5 2.5h3" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round"/></svg>;
  if (name === 'grid') return <svg {...common}><path d="M1 2a1 1 0 0 1 1-1h3v4H1zm5 3V1h4v4zm5 0V1h3a1 1 0 0 1 1 1v3zm4 1v4h-4V6zm0 5v3a1 1 0 0 1-1 1h-3v-4zm-5 4H6v-4h4zm-5 0H2a1 1 0 0 1-1-1v-3h4zm-4-5V6h4v4z"/></svg>;
  if (name === 'clock') return <svg {...common}><path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13m0 1a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11"/><path d="M8 4a.5.5 0 0 1 .5.5v3.25l2.1 1.26a.5.5 0 1 1-.514.858l-2.343-1.406A.5.5 0 0 1 7.5 8V4.5A.5.5 0 0 1 8 4"/></svg>;
  if (name === 'overdue') return <svg {...common}><path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round"/><path d="M8 5v4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="8" cy="11.5" r=".8"/></svg>;
  if (name === 'edit') return <svg {...common}><path d="M12.854.146a.5.5 0 0 0-.707 0L10.5 1.793l1.707 1.707 1.646-1.646a.5.5 0 0 0 0-.707zM11.207 4.5 9.5 2.793 1 11.293V13h1.707z"/><path d="M1 14.5A1.5 1.5 0 0 0 2.5 16H14a1 1 0 0 0 1-1V5a.5.5 0 0 0-1 0v10H2.5a.5.5 0 0 0-.5-.5"/></svg>;
  if (name === 'paid') return <svg {...common}><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="m10.97 5.97.03.03-4.477 4.477-2.003-2.003a.75.75 0 0 1 1.06-1.06l.943.943 3.417-3.417a.75.75 0 0 1 1.03 1.03"/></svg>;
  if (name === 'reopen') return <svg {...common}><path d="M8 3a5 5 0 1 1-4.546 2.914.5.5 0 1 0-.908-.418A6 6 0 1 0 8 2V0L5 3l3 3z"/></svg>;
  if (name === 'history') return <svg {...common}><path d="M8.515 3.019a.5.5 0 0 1 .466.532A3.5 3.5 0 1 1 5.5 7a.5.5 0 0 1 1 0 2.5 2.5 0 1 0 2.547-2.5.5.5 0 0 1-.532-.466M8 4.5a.5.5 0 0 1 .5.5v2.25l1.5.9a.5.5 0 1 1-.514.858l-1.743-1.046A.5.5 0 0 1 7.5 7.5V5a.5.5 0 0 1 .5-.5"/><path d="M8 1a7 7 0 1 0 6.326 4H13.2A6 6 0 1 1 8 2a.5.5 0 0 0 0-1"/></svg>;
  if (name === 'camera') return <svg {...common}><path d="M10.5 2a.5.5 0 0 1 .4.2l1.1 1.467H14A2 2 0 0 1 16 5.667v6.666a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V5.667a2 2 0 0 1 2-2h2l1.1-1.467a.5.5 0 0 1 .4-.2zM2 4.667a1 1 0 0 0-1 1v6.666a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.667a1 1 0 0 0-1-1h-2.25a.5.5 0 0 1-.4-.2L10.25 3H5.75L4.65 4.467a.5.5 0 0 1-.4.2z"/><path d="M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6m0 1a4 4 0 1 1 0-8 4 4 0 0 1 0 8"/></svg>;
  return <svg {...common}><path d="M6.5 1h3a.5.5 0 0 1 .5.5V2h3a.5.5 0 0 1 0 1h-.5l-.8 10.4A1.5 1.5 0 0 1 10.2 15H5.8a1.5 1.5 0 0 1-1.496-1.6L3.5 3H3a.5.5 0 0 1 0-1h3v-.5a.5.5 0 0 1 .5-.5M6 2h4v-.0H6zm-1.5 1 .77 10.323a.5.5 0 0 0 .499.477h4.462a.5.5 0 0 0 .499-.477L11.5 3z"/><path d="M6.5 5.5a.5.5 0 0 1 1 0v5a.5.5 0 0 1-1 0zm2.5 0a.5.5 0 0 1 1 0v5a.5.5 0 0 1-1 0z"/></svg>;
}

export default function Home() {
  const [supabase, setSupabase] = useState(null);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [mode, setMode] = useState('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [proofInvoice, setProofInvoice] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [proofError, setProofError] = useState('');
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const videoRef = useRef(null);
  const [historyInvoice, setHistoryInvoice] = useState(null);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [form, setForm] = useState(blank);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [activeView, setActiveView] = useState('all');

  useEffect(() => {
    if (!cameraOpen || !cameraStream || !videoRef.current) return;
    videoRef.current.srcObject = cameraStream;
    videoRef.current.play().catch(() => {});
  }, [cameraOpen, cameraStream]);

  useEffect(() => () => {
    cameraStream?.getTracks().forEach(track => track.stop());
  }, [cameraStream]);

  const loadInvoices = useCallback(async (db, currentRole, showLoading = true) => {
    if (showLoading) setLoading(true);
    const { data, error: fetchError } = await db.from('invoices').select('*').order('due_date', { ascending: true });
    if (fetchError) setError(`No se pudieron cargar las facturas: ${fetchError.message}`);
    else {
      setInvoices(data || []);
      setPendingCount((data || []).filter(isReminderDue).length);
    }
    if (showLoading) setLoading(false);
  }, []);

  const loadPublicPendingCount = useCallback(async db => {
    const { data, error: countError } = await db.rpc('get_pending_invoice_count');
    if (!countError) setPendingCount(Number(data) || 0);
  }, []);

  const loadProfile = useCallback(async (db, currentUser) => {
    if (!currentUser) { setUser(null); setRole(null); setInvoices([]); setReady(true); return; }
    const { data: profile, error: profileError } = await db.from('profiles').select('role').eq('user_id', currentUser.id).maybeSingle();
    if (profileError || !profile) {
      await db.auth.signOut(); setError('Este usuario aún no tiene un perfil autorizado.'); setReady(true); return;
    }
    setUser(currentUser); setRole(profile.role); setError(''); setReady(true);
    await loadInvoices(db, profile.role);
  }, [loadInvoices]);

  useEffect(() => {
    try {
      const db = getSupabase(); setSupabase(db);
      loadPublicPendingCount(db);
      db.auth.getSession().then(({ data }) => loadProfile(db, data.session?.user || null));
      const { data: listener } = db.auth.onAuthStateChange((_event, session) => { loadProfile(db, session?.user || null); });
      return () => listener.subscription.unsubscribe();
    } catch (e) { setError(e.message); setReady(true); }
  }, [loadProfile, loadPublicPendingCount]);

  useEffect(() => {
    if (!supabase || role) return;
    const interval = window.setInterval(() => loadPublicPendingCount(supabase), 30000);
    return () => window.clearInterval(interval);
  }, [supabase, role, loadPublicPendingCount]);

  useEffect(() => {
    if (role === 'payment_operator') setActiveView('pending');
    else if (role === 'admin') setActiveView('all');
  }, [role]);

  useEffect(() => {
    if (!supabase || !role) return;
    const interval = window.setInterval(() => loadInvoices(supabase, role, false), 30000);
    return () => window.clearInterval(interval);
  }, [supabase, role, loadInvoices]);

  async function signIn(event) {
    event.preventDefault(); setError('');
    const loginEmail = mode === 'admin' ? email.trim() : OPERATOR_LOGIN;
    const loginPassword = mode === 'admin' ? password : code.trim();
    const { error: authError } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    if (authError) setError(`No se pudo iniciar sesión: ${authError.message}`);
  }

  async function signOut() { await supabase.auth.signOut(); setRole(null); setInvoices([]); }
  function openCreate() { setEditing(null); setForm(blank); setError(''); setModalOpen(true); }
  function openEdit(item) { setEditing(item.id); setForm({ company_name: item.company_name, payment_reference: item.payment_reference, amount: item.amount, due_date: item.due_date, service_details: item.service_details, service_location: item.service_location }); setError(''); setModalOpen(true); }
  function setField(event) { setForm(prev => ({ ...prev, [event.target.name]: event.target.value })); }

  async function saveInvoice(event) {
    event.preventDefault(); setError('');
    const payload = { ...form, amount: Number(form.amount) };
    const result = editing
      ? await supabase.from('invoices').update(payload).eq('id', editing)
      : await supabase.from('invoices').insert({ ...payload, created_by: user.id });
    if (result.error) { setError(`No se pudo guardar: ${result.error.message}`); return; }
    setNotice(editing ? 'Factura actualizada' : 'Factura guardada'); setEditing(null); setModalOpen(false); setForm(blank); await loadInvoices(supabase, role);
    setTimeout(() => setNotice(''), 2500);
  }

  function markPaid(item) {
    setProofInvoice(item);
    setProofFile(null);
    setProofError('');
  }

  async function openCamera() {
    setProofError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setProofError('No se pudo abrir la cámara en este navegador. Puedes subir la imagen del comprobante.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      setCameraStream(stream);
      setCameraOpen(true);
    } catch {
      setProofError('No se pudo acceder a la cámara. Revisa el permiso del navegador o sube una imagen.');
    }
  }

  async function captureCameraPhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setProofError('La cámara todavía está iniciando. Inténtalo de nuevo en un momento.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) { setProofError('No se pudo capturar la imagen. Puedes subirla desde tu dispositivo.'); return; }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) { setProofError('No se pudo capturar la imagen. Inténtalo de nuevo.'); return; }
    setProofFile(new File([blob], `comprobante-${Date.now()}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }));
    setProofError('');
    setCameraOpen(false);
    setCameraStream(null);
  }

  function chooseProof(event) {
    const file = event.target.files?.[0] || null;
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setProofError('Selecciona una imagen del comprobante.'); return; }
    if (file.size > 10 * 1024 * 1024) { setProofError('La imagen no puede superar 10 MB.'); return; }
    setProofFile(file);
    setProofError('');
    setCameraOpen(false);
    setCameraStream(null);
  }

  async function submitPaymentProof(event) {
    event.preventDefault();
    if (!proofInvoice || !proofFile) { setProofError('Debes tomar o seleccionar una foto del comprobante.'); return; }
    setProofSubmitting(true);
    setProofError('');
    const extension = (proofFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const receiptPath = `${proofInvoice.id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from('payment-receipts').upload(receiptPath, proofFile, {
      cacheControl: '3600',
      upsert: false,
      contentType: proofFile.type,
    });
    if (uploadError) {
      setProofError(`No se pudo subir el comprobante: ${uploadError.message}`);
      setProofSubmitting(false);
      return;
    }
    const { error: updateError } = await supabase.rpc('mark_invoice_paid', {
      p_invoice_id: proofInvoice.id,
      p_receipt_path: receiptPath,
    });
    if (updateError) {
      setProofError(`No se pudo registrar el pago: ${updateError.message}`);
      setProofSubmitting(false);
      return;
    }
    setProofInvoice(null);
    setProofFile(null);
    setProofSubmitting(false);
    setNotice('Pago y comprobante registrados');
    await loadInvoices(supabase, role);
    setTimeout(() => setNotice(''), 2500);
  }

  async function setInvoiceStatus(item) {
    const nextStatus = item.status === 'pending' ? 'paid' : 'pending';
    if (nextStatus === 'pending' && !window.confirm(`¿Cambiar la factura de ${item.company_name} a pendiente?`)) return;
    setError('');
    const { error: updateError } = await supabase.from('invoices').update({ status: nextStatus }).eq('id', item.id);
    if (updateError) { setError(`No se pudo cambiar el estado: ${updateError.message}`); return; }
    setNotice(nextStatus === 'paid' ? 'Factura marcada como pagada' : 'Factura marcada como pendiente');
    await loadInvoices(supabase, role);
    setTimeout(() => setNotice(''), 2500);
  }

  async function openPaymentHistory(item) {
    setHistoryInvoice(item);
    setHistoryRecords([]);
    setHistoryError('');
    setHistoryOpen(true);
    setHistoryLoading(true);
    const { data, error: fetchError } = await supabase
      .from('payment_receipts')
      .select('id, receipt_path, uploaded_by, created_at')
      .eq('invoice_id', item.id)
      .order('created_at', { ascending: false });
    if (fetchError) {
      setHistoryError(`No se pudo cargar el historial: ${fetchError.message}`);
      setHistoryLoading(false);
      return;
    }
    const records = await Promise.all((data || []).map(async record => {
      const { data: signed, error: signedError } = await supabase.storage
        .from('payment-receipts')
        .createSignedUrl(record.receipt_path, 600);
      return { ...record, signedUrl: signed?.signedUrl || null, signedError };
    }));
    setHistoryRecords(records);
    setHistoryLoading(false);
  }

  async function deleteInvoice(item) {
    if (!window.confirm(`¿Eliminar la factura de ${item.company_name}?`)) return;
    const { error: deleteError } = await supabase.from('invoices').delete().eq('id', item.id);
    if (deleteError) setError(`No se pudo eliminar: ${deleteError.message}`);
    else { setNotice('Factura eliminada'); await loadInvoices(supabase, role); setTimeout(() => setNotice(''), 2500); }
  }

  const isOverdue = item => item.status === 'pending' && new Date(`${item.due_date}T00:00:00`) < new Date(new Date().toDateString());
  const viewTitles = { all: 'Todas las facturas', pending: 'Por pagar', overdue: 'Vencidas', paid: 'Pagadas', history: 'Historial de pagos' };
  const visible = invoices.filter(i => {
    const matchesText = `${i.company_name} ${i.payment_reference} ${i.service_details} ${i.service_location}`.toLowerCase().includes(query.toLowerCase());
    const matchesView = role === 'payment_operator'
      ? (activeView === 'history' ? i.status === 'paid' : i.status === 'pending')
      : activeView === 'all'
        || (activeView === 'pending' && i.status === 'pending' && !isOverdue(i))
        || (activeView === 'overdue' && isOverdue(i))
        || (activeView === 'paid' && i.status === 'paid');
    return matchesText && matchesView;
  });
  const pending = invoices.filter(i => i.status === 'pending');
  const reminderCount = invoices.filter(isReminderDue).length;
  const overdue = pending.filter(i => new Date(`${i.due_date}T00:00:00`) < new Date(new Date().toDateString()));

  if (!ready) return <main className="loading">Cargando el control de facturas…</main>;
  if (!user || !role) return <main className="login-shell"><section className="login-card"><div className="brand-lockup"><img src="/vidanova-logo.png" alt="Vidanova" /><small>Recordatorio de pagos</small></div><p className="eyebrow">ACCESO SEGURO</p><h1>Control de facturas</h1><p className="muted">Inicia sesión para consultar los pagos.</p><div className="switcher"><button className={mode === 'admin' ? 'selected' : ''} onClick={() => { setMode('admin'); setError(''); }}>Administración</button><button className={mode === 'operator' ? 'selected' : ''} onClick={() => { setMode('operator'); setError(''); }}>Encargado de pagos{pendingCount > 0 && <span className="login-pending-count" role="status" aria-label={`${pendingCount} facturas pendientes vencen dentro de cinco días`}>{pendingCount > 99 ? '99+' : pendingCount}</span>}</button></div><form onSubmit={signIn} className="login-form">{mode === 'admin' ? <><label>Correo<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@correo.com" /></label><label>Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label></> : <label>Código de acceso<input type="password" required autoComplete="current-password" value={code} onChange={e => setCode(e.target.value)} placeholder="Código único" /></label>}<button className="primary">Iniciar sesión</button></form>{error && <p className="error">{error}</p>}<p className="security-note">El acceso de pagos solo podrá ver facturas pendientes y marcarlas como pagadas.</p></section></main>;

  return <main className="app-shell"><aside className="sidebar"><div className="brand-lockup"><img src="/vidanova-logo.png" alt="Vidanova" /><small>Recordatorio de pagos</small></div><p className="side-label">{role === 'admin' ? 'ADMINISTRACIÓN' : 'PAGOS'}</p><nav><a href="#" className={(role === 'payment_operator' ? activeView === 'pending' : activeView === 'all') ? 'active' : ''} onClick={e => { e.preventDefault(); setActiveView(role === 'admin' ? 'all' : 'pending'); }}><ActionIcon name={role === 'admin' ? 'invoice' : 'clock'} />{role === 'admin' ? 'Facturas' : 'Pendientes'}</a>{role === 'payment_operator' && <a href="#" className={activeView === 'history' ? 'active' : ''} onClick={e => { e.preventDefault(); setActiveView('history'); }}><ActionIcon name="history" />Historial de pagos</a>}{role === 'admin' && <><a href="#" className={activeView === 'pending' ? 'active' : ''} onClick={e => { e.preventDefault(); setActiveView('pending'); }}><ActionIcon name="clock" />Por pagar</a><a href="#" className={activeView === 'overdue' ? 'active' : ''} onClick={e => { e.preventDefault(); setActiveView('overdue'); }}><ActionIcon name="overdue" />Vencidas</a><a href="#" className={activeView === 'paid' ? 'active' : ''} onClick={e => { e.preventDefault(); setActiveView('paid'); }}><ActionIcon name="paid" />Pagadas</a></>}</nav><div className="side-bottom"><span className="avatar">{role === 'admin' ? 'AD' : 'PG'}</span><div><b>{role === 'admin' ? 'Administración' : 'Encargado de pagos'}</b><small>{role === 'admin' ? user.email : 'Acceso de pagos'}</small></div><button className="logout" onClick={signOut}>Salir</button></div></aside><section className="main-area"><header className="topbar"><span>Recordatorio de pagos</span><div className="topbar-actions"><div className="notification-account"><span>{role === 'admin' ? 'Administración' : 'Encargado de pagos'}</span>{reminderCount > 0 && <span className="notification-count" role="status" aria-label={`${reminderCount} facturas pendientes vencen dentro de cinco días`}>{reminderCount > 99 ? '99+' : reminderCount}</span>}</div><button className="text-button" onClick={signOut}>Cerrar sesión</button></div></header><div className="content"><div className="welcome"><div><p className="eyebrow">CONTROL DE PAGOS</p><h1>{role === 'admin' ? (viewTitles[activeView] || viewTitles.all) : activeView === 'history' ? viewTitles.history : 'Pendientes por pagar'}</h1><p className="muted">{role === 'admin' ? 'Administra las fechas de pago de Vidanova.' : activeView === 'history' ? 'Consulta las facturas pagadas y sus comprobantes.' : 'Consulta pendientes y registra los pagos realizados.'}</p></div>{role === 'admin' && <button className="primary" onClick={openCreate}>＋ Nueva factura</button>}</div><div className="stats"><article><span>{role === 'payment_operator' && activeView === 'history' ? 'Facturas pagadas' : 'Facturas pendientes'}</span><strong>{role === 'payment_operator' && activeView === 'history' ? invoices.filter(i => i.status === 'paid').length : pending.length}</strong></article>{role === 'admin' && <><article><span>Vencidas</span><strong>{overdue.length}</strong></article><article><span>Total pendiente</span><strong>{money(pending.reduce((sum, i) => sum + Number(i.amount), 0))}</strong></article></>}</div><section className="table-card"><div className="table-head"><div><h2>{role === 'admin' ? (viewTitles[activeView] || viewTitles.all) : activeView === 'history' ? viewTitles.history : 'Facturas pendientes'}</h2><p className="muted">Busca por empresa, referencia, servicio o ubicación.</p></div><input className="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar factura" /></div>{error && <p className="error inline-error">{error}</p>}{loading ? <p className="empty">Cargando…</p> : visible.length === 0 ? <p className="empty">No hay facturas para mostrar.</p> : <div className="table-wrap"><table><thead><tr><th>EMPRESA / REFERENCIA</th><th>SERVICIO / UBICACIÓN</th><th>FECHA LÍMITE</th><th>VALOR</th><th>ESTADO</th><th></th></tr></thead><tbody>{visible.map(item => <tr key={item.id}><td><b>{item.company_name}</b><small>{item.payment_reference}</small></td><td><b>{item.service_details}</b><small>{item.service_location}</small></td><td>{dateText(item.due_date)}</td><td><b>{money(item.amount)}</b></td><td><span className={`badge ${item.status === 'paid' ? 'paid' : isOverdue(item) ? 'overdue' : 'pending'}`}>{item.status === 'paid' ? 'Pagada' : isOverdue(item) ? 'Vencida' : 'Pendiente'}</span></td><td className="actions">{role === 'admin' ? <><button type="button" className="icon-action edit-action" title="Editar factura" aria-label={`Editar factura de ${item.company_name}`} onClick={() => openEdit(item)}><ActionIcon name="edit" /></button><button type="button" className="icon-action status-action" title={item.status === 'pending' ? 'Marcar pagada' : 'Marcar pendiente'} aria-label={`${item.status === 'pending' ? 'Marcar pagada' : 'Marcar pendiente'}: ${item.company_name}`} onClick={() => setInvoiceStatus(item)}><ActionIcon name={item.status === 'pending' ? 'paid' : 'reopen'} /></button><button type="button" className="icon-action history-action" title="Ver historial de pago" aria-label={`Ver historial de pago de ${item.company_name}`} onClick={() => openPaymentHistory(item)}><ActionIcon name="history" /></button><button type="button" className="icon-action danger-text" title="Eliminar factura" aria-label={`Eliminar factura de ${item.company_name}`} onClick={() => deleteInvoice(item)}><ActionIcon name="delete" /></button></> : item.status === 'pending' ? <button className="pay-button" onClick={() => markPaid(item)}>Marcar pagada</button> : <button type="button" className="icon-action history-action" title="Ver comprobante de pago" aria-label={`Ver comprobante de ${item.company_name}`} onClick={() => openPaymentHistory(item)}><ActionIcon name="history" /></button>}</td></tr>)}</tbody></table></div>}</section>{activeView !== 'history' && <div className="pending-note">Aviso automático previsto: correo cuatro días antes de la fecha de corte.</div>}</div></section>{role === 'admin' && modalOpen && <div className="modal-backdrop" id="invoice-modal" onMouseDown={e => { if (e.target.id === 'invoice-modal') setModalOpen(false); }}><form className="invoice-modal" onSubmit={saveInvoice}><button type="button" className="modal-close" onClick={() => setModalOpen(false)}>×</button><p className="eyebrow">REGISTRO DE PAGO</p><h2>{editing ? 'Editar factura' : 'Nueva factura'}</h2><div className="form-grid"><label className="wide">Empresa a pagar<input required name="company_name" value={form.company_name} onChange={setField} /></label><label>Referencia de pago<input required name="payment_reference" value={form.payment_reference} onChange={setField} /></label><label>Valor a pagar (COP)<input required type="number" min="1" step="1" name="amount" value={form.amount} onChange={setField} /></label><label>Fecha límite<input required type="date" name="due_date" value={form.due_date} onChange={setField} /></label><label>Ubicación del servicio<input required name="service_location" value={form.service_location} onChange={setField} /></label><label className="wide">Detalles del servicio<textarea required name="service_details" rows="3" value={form.service_details} onChange={setField} /></label></div>{error && <p className="error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={() => setModalOpen(false)}>Cancelar</button><button className="primary">{editing ? 'Guardar cambios' : 'Guardar factura'}</button></div></form></div>}{proofInvoice && role === 'payment_operator' && <div className="modal-backdrop" id="receipt-modal" onMouseDown={event => { if (event.target.id === 'receipt-modal' && !proofSubmitting) { setProofInvoice(null); setProofFile(null); setCameraOpen(false); setCameraStream(null); } }}><form className="invoice-modal receipt-modal" onSubmit={submitPaymentProof}><button type="button" className="modal-close" disabled={proofSubmitting} onClick={() => { setProofInvoice(null); setProofFile(null); setCameraOpen(false); setCameraStream(null); }}>×</button><p className="eyebrow">COMPROBANTE OBLIGATORIO</p><h2>Registrar pago</h2><p className="muted receipt-description">Adjunta una foto del comprobante de <b>{proofInvoice.company_name}</b> antes de marcar la factura como pagada.</p><div className="receipt-options"><button type="button" className="receipt-choice" onClick={openCamera} disabled={proofSubmitting}><ActionIcon name="camera" /> Abrir cámara</button><label className="receipt-choice secondary-choice"><input type="file" accept="image/*" onChange={chooseProof} disabled={proofSubmitting} /><span aria-hidden="true">↑</span> Subir imagen</label></div>{cameraOpen && <div className="camera-panel"><video ref={videoRef} autoPlay playsInline muted aria-label="Vista previa de la cámara" /><div className="camera-actions"><button type="button" className="secondary" onClick={() => { setCameraOpen(false); setCameraStream(null); }}>Cancelar cámara</button><button type="button" className="primary" onClick={captureCameraPhoto}>Capturar foto</button></div></div>}{proofFile && <p className="receipt-file">Imagen seleccionada: <b>{proofFile.name}</b></p>}{proofError && <p className="error">{proofError}</p>}<div className="modal-actions"><button type="button" className="secondary" disabled={proofSubmitting} onClick={() => { setProofInvoice(null); setProofFile(null); setCameraOpen(false); setCameraStream(null); }}>Cancelar</button><button className="primary" disabled={!proofFile || proofSubmitting}>{proofSubmitting ? 'Subiendo comprobante…' : 'Guardar comprobante y marcar pagada'}</button></div></form></div>}{historyOpen && historyInvoice && <div className="modal-backdrop" id="history-modal" onMouseDown={event => { if (event.target.id === 'history-modal') setHistoryOpen(false); }}><section className="invoice-modal history-modal"><button type="button" className="modal-close" onClick={() => setHistoryOpen(false)}>×</button><p className="eyebrow">HISTORIAL DE PAGO</p><h2>{historyInvoice.company_name}</h2><p className="muted">Referencia: {historyInvoice.payment_reference}</p>{historyError && <p className="error">{historyError}</p>}{historyLoading ? <p className="empty">Cargando historial…</p> : historyRecords.length === 0 ? <p className="empty">Esta factura aún no tiene comprobantes registrados.</p> : <div className="receipt-history-list">{historyRecords.map(record => <article className="receipt-history-item" key={record.id}><div><b>Comprobante de pago</b><small>{new Date(record.created_at).toLocaleString('es-CO')}</small></div>{record.signedUrl ? <a className="secondary receipt-view" href={record.signedUrl} target="_blank" rel="noreferrer">Ver imagen</a> : <span className="muted">No se pudo abrir</span>}</article>)}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={() => setHistoryOpen(false)}>Cerrar</button></div></section></div>}{notice && <div className="toast">{notice}</div>}</main>;
}

