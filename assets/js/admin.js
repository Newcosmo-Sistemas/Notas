const cat = {};
const ESTADOS = [['ACTIVO', 'Activo'], ['INACTIVO', 'Inactivo']];
const activo = () => cat.periodos.find(p => p.estado === 'ACTIVO');
const conTodos = (lista, id, texto) => '<option value="">Todos</option>' + opciones(lista, id, texto);

/** Carga aulas, grupos, grados y años, y llena los filtros. */
async function catalogos() {
  const [aulas, p, grados, todos] = await Promise.all(['aulas.listar', 'periodos.listar', 'grados.listar', 'grupos.listar'].map(x => api(x)));
  Object.assign(cat, p, { aulas, grados, grupos: todos });
  const activas = aulas.filter(a => a.estado === 'ACTIVO');
  const bims = p.bimestres.filter(b => b.periodo_id === activo().periodo_id);
  const elegida = $('#aula').value;
  $('#aula').innerHTML = opciones(activas, 'aula_id', a => a.nombre);
  if (activas.some(a => a.aula_id === elegida)) $('#aula').value = elegida;
  $('#bimestre').innerHTML = opciones(bims, 'bimestre_id', b => 'Bimestre ' + b.numero);
  $('#rBim').innerHTML = conTodos(bims, 'bimestre_id', b => 'Bimestre ' + b.numero);
  $('#rGrado').innerHTML = conTodos(grados, 'grado_id', g => g.nombre);
  $('#rSec').innerHTML = conTodos([...new Set(activas.map(a => a.seccion))].sort().map(s => ({ s })), 's', x => x.s);
  $('#rAula').innerHTML = conTodos(activas, 'aula_id', a => a.nombre);
  $('#rComp').innerHTML = conTodos(p.competencias, 'competencia_id', c => c.nombre);
  $('#rGrupo').innerHTML = $('#rAlu').innerHTML = conTodos([], '', x => x);
  await cargarGrupos();
}

function cargarConfig() {
  const boton = (x, id, t) => `<button class="sec" data-x="${x}" data-id="${esc(id)}">${t}</button>`;
  const tabla = (titulo, filas) => `<h2>${titulo}</h2><div class="tabla"><table>${filas.join('')}</table></div>`;
  $('#config').innerHTML =
    tabla('Aulas', cat.aulas.map(a => `<tr><td>${esc(a.nombre)} (${a.alumnos} alumnos)</td><td>${esc(a.estado)}</td><td>${
      cat.grupos.filter(g => g.aula_id === a.aula_id && g.estado === 'ACTIVO').map(g => boton('grupo', g.grupo_id, esc(g.nombre) + ' ✎') + boton('quitarGrupo', g.grupo_id, '×')).join(' ')
    } ${boton('nuevoGrupo', a.aula_id, '+ grupo')}</td><td>${boton('aula', a.aula_id, 'Editar')} ${boton('quitarAula', a.aula_id, 'Desactivar')}</td></tr>`)) +
    tabla('Grados', cat.grados.map(g => `<tr><td>${esc(g.nombre)} ${esc(g.nivel)}</td><td>${esc(g.estado)}</td><td>${boton('grado', g.grado_id, 'Editar')}</td></tr>`)) +
    tabla('Años académicos', cat.periodos.map(p => `<tr><td>${esc(p.anio)}</td><td>${esc(p.estado)}</td><td>${p.estado === 'ACTIVO' ? '' : boton('activar', p.periodo_id, 'Activar')}</td></tr>`));
}

async function accionConfig(x, id) {
  if (x === 'respaldo') return aviso('Respaldo creado: ' + (await api('respaldos.crear')).nombre);
  if (x === 'activar' || x.startsWith('quitar')) {
    if (!confirm('¿Confirmas esta acción?')) return;
    if (x === 'activar') await api('periodos.activar', { periodo_id: id });
    else if (x === 'quitarAula') await api('aulas.desactivar', { aula_id: id });
    else await api('grupos.desactivar', { grupo_id: id });
  } else if (x === 'anio') {
    const r = await formulario('Nuevo año académico', [['anio', 'Año', Number(activo().anio) + 1]]);
    if (!r) return;
    await api('periodos.crear', r);
  } else if (x === 'grado') {
    const g = cat.grados.find(v => v.grado_id === id) || {};
    const r = await formulario('Grado', [['nivel', 'Nivel', g.nivel || 'SECUNDARIA'], ['nombre', 'Nombre', g.nombre],
      ['orden', 'Orden', g.orden], ['estado', 'Estado', g.estado, ESTADOS]]);
    if (!r) return;
    await api('grados.guardar', { ...r, grado_id: id });
  } else if (x === 'aula') {
    const a = cat.aulas.find(v => v.aula_id === id);
    const r = await formulario('Aula', [['grado_id', 'Grado', a?.grado_id, cat.grados.map(g => [g.grado_id, g.nombre])],
      ['seccion', 'Sección', a?.seccion], ['nombre', 'Nombre (opcional)', a?.nombre]]);
    if (!r) return;
    await api('aulas.guardar', { ...r, aula_id: id });
  } else {
    const g = x === 'grupo' ? cat.grupos.find(v => v.grupo_id === id) : null;
    const r = await formulario('Grupo', [['nombre', 'Nombre', g?.nombre]]);
    if (!r) return;
    await api('grupos.guardar', g ? { ...r, grupo_id: id } : { ...r, aula_id: id });
  }
  await catalogos(); cargarConfig(); aviso('Cambios guardados.');
}

async function editarAlumno(x, a) {
  if (x === 'editar') {
    const r = await formulario('Editar alumno', [['apellidos', 'Apellidos', a.apellidos], ['nombres', 'Nombres', a.nombres], ['estado', 'Estado', a.estado, ESTADOS]]);
    if (!r) return;
    await api('alumnos.guardar', { ...r, alumno_id: a.alumno_id });
  } else {
    const destinos = cat.grupos.filter(g => g.estado === 'ACTIVO').flatMap(g => {
      const aula = cat.aulas.find(v => v.aula_id === g.aula_id && v.estado === 'ACTIVO');
      return aula ? [[g.grupo_id, `${aula.nombre} - ${g.nombre}`]] : [];
    });
    const r = await formulario('Trasladar alumno', [['grupo_id', 'Aula y grupo de destino', a.grupo_id, destinos]]);
    if (!r) return;
    await api('alumnos.trasladar', { alumno_id: a.alumno_id, grupo_id: r.grupo_id, aula_id: cat.grupos.find(g => g.grupo_id === r.grupo_id).aula_id });
  }
  await catalogos(); await cargar(); aviso('Cambios guardados.');
}
$('#vAulas').onclick = e => {
  const b = e.target.closest('[data-x]');
  if (b) hacer(() => accionConfig(b.dataset.x, b.dataset.id), b);
};
