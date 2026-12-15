const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const opciones = (lista, id, texto) => lista.map(x => `<option value="${esc(x[id])}">${esc(texto(x))}</option>`).join('');
function aviso(t) { $('#msg').textContent = t; clearTimeout(aviso.t); aviso.t = setTimeout(() => $('#msg').textContent = '', 5000); }
/** Ejecuta una tarea, evita el doble clic y muestra errores. */
async function hacer(tarea, boton) {
  if (boton) boton.disabled = true;
  aviso('Procesando…');
  try { await tarea(); if ($('#msg').textContent === 'Procesando…') aviso(''); }
  catch (e) { aviso(e.message === 'Failed to fetch' ? 'Sin conexión con el servidor.' : e.message); }
  finally { if (boton) boton.disabled = false; }
}
