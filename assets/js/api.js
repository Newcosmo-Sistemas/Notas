async function api(accion, datos = {}) {
  const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ accion, datos, token: sessionStorage.getItem('token') }) });
  const j = await r.json();
  if (!j.ok) {
    if (j.codigo === 'SESION') { sessionStorage.clear(); location.href = 'login.html'; }
    throw new Error(j.error);
  }
  return j.datos;
}
