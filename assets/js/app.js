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
/** Ventana modal. campos: [nombre, etiqueta, valor, [[valor, texto]]] */
function formulario(titulo, campos) {
  const d = $('#modal');
  d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2>${campos.map(([n, t, v = '', o]) => `<label>${esc(t)}${Array.isArray(o)
    ? `<select name="${n}">${o.map(([k, x]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`
    : `<input ${['date', 'password'].includes(o) ? `type="${o}" ` : ''}name="${n}" value="${esc(v)}" maxlength="500">`}</label>`).join('')}<button value="ok">Aceptar</button> <button value="no" class="sec">Cancelar</button></form>`;
  d.returnValue = ''; d.showModal();
  return new Promise(r => d.onclose = () => r(d.returnValue === 'ok' ? Object.fromEntries(new FormData(d.querySelector('form'))) : null));
}

/** Ventana para cambiar usuario y/o contraseña. */
function formularioAcceso(titulo, username) {
  return formulario(titulo, [['username', 'Usuario', username],
    ['modo', 'Contraseña', '', [['', 'No cambiar'], ['generar', 'Generar una temporal'], ['manual', 'Escribir una nueva']]],
    ['clave', 'Nueva contraseña (solo si eliges escribirla)', '', 'password'],
    ['forzar', 'Pedir cambio al ingresar', 'SI', [['SI', 'Sí'], ['NO', 'No']]]]);
}

/** Nivel equivalente de una nota de 0 a 20 (AD 18-20, A 14-17, B 11-13, C 0-10). */
const nivel = v => v === '' ? '' : /^\d+$/.test(v) ? (v >= 18 ? 'AD' : v >= 14 ? 'A' : v >= 11 ? 'B' : 'C') : v;

/** Promedio de las notas numéricas (se redondea; .5 sube). Devuelve '-' si no hay ninguna. */
const prom = lista => {
  const n = lista.filter(x => x !== '' && x !== null && x !== undefined && !isNaN(Number(x))).map(Number);
  return n.length ? String(Math.round(n.reduce((a, b) => a + b, 0) / n.length)) : '-';
};
