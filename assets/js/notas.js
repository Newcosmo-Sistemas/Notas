let competencias = [], filas = [];
const cambios = new Map();
const filtro = () => ({ aula_id: $('#aula').value, grupo_id: $('#grupo').value, bimestre_id: $('#bimestre').value });
async function cargarNotas() {
  cambios.clear();
  ({ competencias, alumnos: filas } = await api('notas.listar', filtro()));
  $('#apComp').innerHTML = opciones(competencias, 'competencia_id', c => c.nombre);
  pintarNotas();
}
function pintarNotas() {
  const texto = $('#buscar').value.toLowerCase();
  const ver = filas.filter(f => f.alumno.toLowerCase().includes(texto) &&
    (!$('#soloPend').checked || competencias.some(c => !f.notas[c.competencia_id].calificacion)));
  $('#tNotas').innerHTML = `<tr><th>N.º</th><th>Alumno</th>${competencias.map(c => `<th>${esc(c.nombre)}</th>`).join('')}<th></th></tr>` +
    (ver.map((f, i) => `<tr data-a="${esc(f.alumno_id)}"><td>${i + 1}</td><td>${esc(f.alumno)}</td>${competencias.map(c => {
      const n = f.notas[c.competencia_id], v = cambios.get(f.alumno_id + '|' + c.competencia_id)?.calificacion ?? n.calificacion;
      return `<td><input type="number" min="0" max="20" step="1" inputmode="numeric" class="${nivel(v)}" data-c="${esc(c.competencia_id)}" value="${esc(v)}" ${n.estado === 'PUBLICADO' ? 'disabled title="Publicada"' : ''}> <button class="sec" data-k="${esc(c.competencia_id)}" title="Conclusión descriptiva" ${n.estado === 'PUBLICADO' ? 'disabled' : ''}>✎</button></td>`;
    }).join('')}<td><button class="sec">Guardar</button></td></tr>`).join('') || '<tr><td colspan="6">No hay alumnos para mostrar.</td></tr>');
}
async function guardar(alumnoId) {
  const lista = [...cambios].filter(([, c]) => !alumnoId || c.alumno_id === alumnoId);
  if (!lista.length) return aviso('No hay cambios por guardar.');
  if (!confirm(`¿Guardar ${lista.length} calificación(es) como borrador?`)) return;
  for (let i = 0; i < lista.length; i += 300) {
    const parte = lista.slice(i, i + 300);
    await api('notas.guardarLote', { bimestre_id: $('#bimestre').value, cambios: parte.map(x => x[1]) });
    parte.forEach(([k]) => cambios.delete(k));
  }
  const pendientes = new Map(cambios);
  await cargarNotas();
  pendientes.forEach((v, k) => cambios.set(k, v));
  pintarNotas(); aviso('Calificaciones guardadas.');
}
async function publicar(accion) {
  if (cambios.size) return aviso('Guarda los cambios antes de continuar.');
  if (!confirm(`¿${accion === 'publicar' ? 'Publicar' : 'Ocultar'} las notas de toda el aula en este bimestre?`)) return;
  let r = await api('publicaciones.' + accion, filtro_aula());
  if (r.requiereConfirmacion) {
    if (!confirm(`Hay ${r.pendientes} alumno(s) con notas pendientes. ¿Publicar igual?`)) return;
    r = await api('publicaciones.publicar', { ...filtro_aula(), confirmar: true });
  }
  await cargarNotas();
  aviso(accion === 'publicar' ? 'Notas publicadas.' : 'Publicación oculta.');
}
const filtro_aula = () => ({ aula_id: $('#aula').value, bimestre_id: $('#bimestre').value });
$('#tNotas').onchange = e => {
  const s = e.target, a = s.closest('tr').dataset.a;
  if (s.value !== '' && normNota(s.value) === '') aviso('La nota debe ser un entero de 0 a 20.');
  s.value = normNota(s.value); s.className = nivel(s.value);
  cambios.set(a + '|' + s.dataset.c, { ...cambios.get(a + '|' + s.dataset.c), alumno_id: a, competencia_id: s.dataset.c, calificacion: s.value });
};
$('#tNotas').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const a = b.closest('tr').dataset.a, k = b.dataset.k;
  if (!k) return hacer(() => guardar(a), b);
  const clave = a + '|' + k, nota = filas.find(f => f.alumno_id === a).notas[k], previo = cambios.get(clave);
  const r = await formulario('Conclusión descriptiva', [['conclusion', 'Comentario', previo?.conclusion ?? nota.conclusion]]);
  if (r) cambios.set(clave, { alumno_id: a, competencia_id: k, calificacion: previo?.calificacion ?? nota.calificacion, ...r });
};
$('#buscar').oninput = $('#soloPend').onchange = pintarNotas;
$('#guardar').onclick = e => hacer(() => guardar(), e.target);
$('#publicar').onclick = e => hacer(() => publicar('publicar'), e.target);
$('#ocultar').onclick = e => hacer(() => publicar('ocultar'), e.target);
window.onbeforeunload = () => cambios.size ? true : undefined;

const normNota = t => { const v = String(t).trim(); return /^\d{1,2}$/.test(v) && Number(v) <= 20 ? String(Number(v)) : ''; };
function poner(s, valor) {
  if (s.disabled || s.value === valor) return;
  s.value = valor; s.dispatchEvent(new Event('change', { bubbles: true }));
}
const vecina = (s, paso) => {
  const tr = s.closest('tr');
  return (paso > 0 ? tr.nextElementSibling : tr.previousElementSibling)?.querySelector(`input[data-c="${s.dataset.c}"]`);
};
$('#tNotas').onkeydown = e => {
  const paso = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (e.target.tagName !== 'INPUT' || !paso) return;
  e.preventDefault(); vecina(e.target, paso)?.focus();
};
$('#tNotas').addEventListener('focusin', e => e.target.select?.());
document.addEventListener('paste', e => {
  const s = document.activeElement;
  if (!s?.matches('#tNotas input')) return;
  e.preventDefault();
  const valores = e.clipboardData.getData('text').split(/\r?\n/).filter((v, i, a) => v !== '' || i < a.length - 1).map(v => v.split('\t')[0]);
  let x = s;
  valores.forEach(v => { if (x) poner(x, normNota(v)); x = x && vecina(x, 1); });
  aviso(`Pegadas ${valores.length} calificaciones. Revisa y guarda.`);
});
$('#aplicar').onclick = () => {
  const n = normNota($('#apNota').value);
  if (n === '') return aviso('Escribe una nota de 0 a 20.');
  const x = [...document.querySelectorAll(`#tNotas input[data-c="${$('#apComp').value}"]`)]
    .filter(s => !s.disabled && (!$('#apVacios').checked || s.value === ''));
  if (!x.length) return aviso('No hay casillas para aplicar.');
  if (!confirm(`¿Poner ${n} a ${x.length} alumnos?`)) return;
  x.forEach(s => poner(s, n));
};
