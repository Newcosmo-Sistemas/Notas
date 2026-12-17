const panel = rol => location.href = { SUPERADMIN: 'superadmin.html', DOCENTE: 'docente.html' }[rol] || 'alumno.html';
async function exigir(rol) {
  const s = await api('auth.sesion');
  if (s.debeCambiarClave) location.href = 'login.html?cambiar=1';
  else if (s.rol !== rol) panel(s.rol);
  else return true;
}
if ($('#salir')) $('#salir').onclick = () => hacer(async () => {
  await api('auth.logout'); sessionStorage.clear(); location.href = 'login.html';
});
if ($('#fLogin')) {
  const pedirCambio = () => { $('#fLogin').hidden = true; $('#fClave').hidden = false; };
  if (location.search.includes('cambiar') && sessionStorage.getItem('token')) pedirCambio();
  $('#fLogin').onsubmit = e => { e.preventDefault(); hacer(async () => {
    const r = await api('auth.login', Object.fromEntries(new FormData(e.target)));
    sessionStorage.setItem('token', r.token);
    r.debeCambiarClave ? pedirCambio() : panel(r.rol);
  }, e.submitter); };
  $('#fClave').onsubmit = e => { e.preventDefault(); hacer(async () => {
    const d = Object.fromEntries(new FormData(e.target));
    if (d.nueva !== d.repite) throw new Error('Las contraseñas nuevas no coinciden.');
    await api('auth.cambiarClave', d);
    panel((await api('auth.sesion')).rol);
  }, e.submitter); };
}

if ($('#fLogin')) {
  const enlace = new URLSearchParams(location.search).get('c');
  $('#fLogin [name=codigo]').value = enlace || localStorage.getItem('codigo') || '';
  $('#lCodigo').hidden = !!enlace;
  $('#fLogin').addEventListener('submit', e => localStorage.setItem('codigo', e.target.elements.codigo.value.trim().toLowerCase()));
}
