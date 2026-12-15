let grupos = [], alumnos = [], vista = 'vNotas';
const destino = () => {
  const d = { aula_id: $('#aula').value, grupo_id: $('#grupo').value || grupos[0]?.grupo_id };
  if (!d.grupo_id) throw new Error('El aula no tiene grupos.');
  return d;
};
async function cargar() {
  if (vista === 'vNotas') return cargarNotas();
  alumnos = await api('alumnos.listar', { aula_id: $('#aula').value, grupo_id: $('#grupo').value });
  $('#tAlumnos').innerHTML = '<tr><th>Código</th><th>Alumno</th><th>Usuario</th><th>Cuenta</th><th></th></tr>' +
    (alumnos.map(a => `<tr data-a="${esc(a.alumno_id)}"><td>${esc(a.codigo)}</td><td>${esc(a.apellidos)}, ${esc(a.nombres)}</td><td>${esc(a.username)}</td><td>${esc(a.cuenta)}</td><td>${a.username
      ? `<button class="sec" data-x="restablecer">Nueva clave</button> <button class="sec" data-x="estado">${a.cuenta === 'ACTIVO' ? 'Desactivar' : 'Activar'}</button>`
      : '<button class="sec" data-x="crear">Crear cuenta</button>'}</td></tr>`).join('') || '<tr><td colspan="5">Agrega o importa alumnos.</td></tr>');
}
async function cargarGrupos() {
  grupos = (await api('grupos.listar', { aula_id: $('#aula').value })).filter(g => g.estado === 'ACTIVO');
  $('#grupo').innerHTML = '<option value="">Todos</option>' + opciones(grupos, 'grupo_id', g => g.nombre);
}
function descargar(lista) {
  if (!lista.length) return aviso('No hay cuentas pendientes.');
  const celda = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const csv = [['Código', 'Alumno', 'Usuario', 'Contraseña temporal'], ...lista.map(c => [c.codigo, c.alumno, c.username, c.clave])]
    .map(f => f.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = 'credenciales.csv'; a.click(); URL.revokeObjectURL(a.href);
}
const sinCambios = () => !cambios.size || confirm('Hay notas sin guardar. ¿Descartarlas?');
let anterior = [];
const recordar = () => anterior = [$('#aula').value, $('#grupo').value, $('#bimestre').value];
function alCambiar(id, i, antes) {
  $(id).onchange = () => {
    if (!sinCambios()) return $(id).value = anterior[i];
    cambios.clear();
    hacer(async () => { if (antes) await antes(); recordar(); await cargar(); });
  };
}
alCambiar('#aula', 0, cargarGrupos); alCambiar('#grupo', 1); alCambiar('#bimestre', 2);
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
  if (!sinCambios()) return;
  cambios.clear(); vista = b.dataset.v;
  $('#vNotas').hidden = vista !== 'vNotas'; $('#vAlumnos').hidden = vista !== 'vAlumnos';
  hacer(cargar);
});
$('#fAlumno').onsubmit = e => { e.preventDefault(); hacer(async () => {
  await api('alumnos.guardar', { ...Object.fromEntries(new FormData(e.target)), ...destino() });
  e.target.reset(); await cargar(); aviso('Alumno agregado.');
}, e.submitter); };
$('#csv').onchange = e => hacer(async () => {
  const bytes = await e.target.files[0].arrayBuffer();
  let texto;
  try { texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { texto = new TextDecoder('windows-1252').decode(bytes); }
  const lista = texto.split(/\r?\n/).map(l => l.split(/[;,]/).map(v => v.replace(/^"|"$/g, '').trim()))
    .filter(([a, n]) => a && n && a.toLowerCase() !== 'apellidos').map(([apellidos, nombres]) => ({ apellidos, nombres }));
  e.target.value = '';
  if (!lista.length || !confirm(`¿Importar ${lista.length} alumnos a esta aula?`)) return;
  let creados = 0, omitidos = 0;
  for (let i = 0; i < lista.length; i += 200) {
    const r = await api('alumnos.importar', { ...destino(), filas: lista.slice(i, i + 200) });
    creados += r.creados; omitidos += r.omitidos.length;
  }
  await cargar(); aviso(`Importados: ${creados}. Repetidos omitidos: ${omitidos}.`);
});
$('#cuentas').onclick = e => hacer(async () => {
  const todas = []; let r;
  try {
    do {
      r = await api('usuarios.crearMasivo', { aula_id: $('#aula').value });
      todas.push(...r.credenciales); aviso(`Creadas ${todas.length}. Faltan ${r.pendientes}.`);
    } while (r.pendientes);
  } finally { if (todas.length) descargar(todas); }
  if (!todas.length) aviso('No hay cuentas pendientes.');
  await cargar();
}, e.target);
$('#tAlumnos').onclick = e => {
  const x = e.target.dataset.x; if (!x) return;
  const alumno_id = e.target.closest('tr').dataset.a, a = alumnos.find(v => v.alumno_id === alumno_id);
  if (!confirm(`¿${e.target.textContent}: ${a.apellidos}, ${a.nombres}?`)) return;
  hacer(async () => {
    if (x === 'estado') await api('usuarios.cambiarEstado', { alumno_id, estado: a.cuenta === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO' });
    else descargar((await api('usuarios.' + x, { alumno_id })).credenciales);
    await cargar();
  }, e.target);
};
hacer(async () => {
  if (!await exigir('DOCENTE')) return;
  const [aulas, p] = await Promise.all([api('aulas.listar'), api('periodos.listar')]);
  const activo = p.periodos.find(x => x.estado === 'ACTIVO');
  $('#aula').innerHTML = opciones(aulas.filter(a => a.estado === 'ACTIVO'), 'aula_id', a => a.nombre);
  $('#bimestre').innerHTML = opciones(p.bimestres.filter(b => b.periodo_id === activo.periodo_id), 'bimestre_id', b => 'Bimestre ' + b.numero);
  await cargarGrupos(); recordar(); await cargar();
});
