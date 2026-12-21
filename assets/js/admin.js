const cat = {};
const ESTADOS = [['ACTIVO', 'Activo'], ['INACTIVO', 'Inactivo']];
const activo = () => cat.periodos.find(p => p.estado === 'ACTIVO');
const dm = f => f.slice(8, 10) + '/' + f.slice(5, 7);
const rango = b => b.fecha_inicio ? ` (${dm(b.fecha_inicio)} - ${dm(b.fecha_fin)})` : '';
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
  const bimElegido = $('#bimestre').value;
  $('#bimestre').innerHTML = opciones(bims, 'bimestre_id', b => 'Bimestre ' + b.numero + rango(b));
  const hoy = new Date().toLocaleDateString('en-CA');
  const vigente = cat.listo ? bims.find(b => b.bimestre_id === bimElegido) : bims.find(b => b.fecha_inicio <= hoy && hoy <= b.fecha_fin);
  if (vigente) $('#bimestre').value = vigente.bimestre_id;
  cat.listo = true;
  $('#rBim').innerHTML = conTodos(bims, 'bimestre_id', b => 'Bimestre ' + b.numero + rango(b));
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
    tabla('Bimestres (fechas)', cat.bimestres.filter(b => b.periodo_id === activo().periodo_id).map(b => `<tr><td>Bimestre ${esc(b.numero)}</td><td>${b.fecha_inicio ? esc(b.fecha_inicio) + ' a ' + esc(b.fecha_fin) : 'Sin fechas'}</td><td>${boton('bimestre', b.bimestre_id, 'Editar fechas')}</td></tr>`)) +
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
  } else if (x === 'colegio') {
    const r = await formulario('Nombre del colegio', [['nombre', 'Nombre', window.SESION.colegio || '']]);
    if (!r) return;
    const d = await api('colegio.guardar', r);
    window.SESION.colegio = d.nombre;
    document.querySelectorAll('[data-colegio]').forEach(e => e.textContent = d.nombre);
  } else if (x === 'aulas') {
    const r = await formulario('Crear aulas por lote', [['nivel', 'Niveles', '', [['', 'Primaria y secundaria'], ['PRIMARIA', 'Solo primaria (1.º a 6.º)'], ['SECUNDARIA', 'Solo secundaria (1.º a 5.º)']]], ['secciones', 'Secciones', 'A,B,C,D,E,F']]);
    if (!r) return;
    const d = await api('aulas.crearVarias', r);
    alert(`Aulas creadas: ${d.creadas}. Las que ya existían no se repiten.`);
  } else if (x === 'aula') {
    const a = cat.aulas.find(v => v.aula_id === id);
    const r = await formulario('Aula', [['grado_id', 'Grado', a?.grado_id, cat.grados.map(g => [g.grado_id, g.nombre])],
      ['seccion', 'Sección', a?.seccion], ['nombre', 'Nombre (opcional)', a?.nombre]]);
    if (!r) return;
    await api('aulas.guardar', { ...r, aula_id: id });
  } else if (x === 'bimestre') {
    const b = cat.bimestres.find(v => v.bimestre_id === id);
    const r = await formulario('Bimestre ' + b.numero, [['fecha_inicio', 'Inicio', b.fecha_inicio, 'date'], ['fecha_fin', 'Fin', b.fecha_fin, 'date']]);
    if (!r) return;
    await api('bimestres.guardar', { ...r, bimestre_id: id });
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
  } else if (x === 'acceso') {
    const r = await formularioAcceso('Acceso de ' + a.apellidos + ', ' + a.nombres, a.username);
    if (!r) return;
    const res = await api('usuarios.editarAlumno', { alumno_id: a.alumno_id, ...r });
    if (res.clave) alert(`Usuario: ${res.username}\nContraseña temporal: ${res.clave}`);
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

const normAula = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
  .replace(/^(1ro|1er|1|primero)/, 'primero').replace(/^(2do|2|segundo)/, 'segundo').replace(/^(3ro|3er|3|tercero)/, 'tercero');
/** Excel con columnas Aula, Apellidos, Nombres y, opcional, Grupo. Valida todo antes de importar. */
async function importarVarias(filas) {
  const lotes = new Map(), faltan = new Set();
  filas.forEach(f => {
    const [aula, apellidos, nombres, grupo] = [0, 1, 2, 3].map(i => String(f[i] ?? '').trim());
    if (!aula || !apellidos || !nombres) return;
    const a = cat.aulas.find(v => v.estado === 'ACTIVO' && normAula(v.nombre) === normAula(aula));
    if (!a) { faltan.add(aula); return; }
    const gs = cat.grupos.filter(g => g.aula_id === a.aula_id && g.estado === 'ACTIVO');
    const g = grupo ? gs.find(v => normAula(v.nombre) === normAula(grupo)) : gs[0];
    if (!g) { faltan.add(`${aula} / ${grupo}`); return; }
    const clave = a.aula_id + '|' + g.grupo_id;
    if (!lotes.has(clave)) lotes.set(clave, { aula_id: a.aula_id, grupo_id: g.grupo_id, filas: [] });
    lotes.get(clave).filas.push({ apellidos, nombres });
  });
  if (faltan.size) throw new Error('No se encontró: ' + [...faltan].join(', ') + '. No se importó nada.');
  const total = [...lotes.values()].reduce((n, l) => n + l.filas.length, 0);
  if (!total || !confirm(`¿Importar ${total} alumnos en ${lotes.size} grupos?`)) return;
  let creados = 0, omitidos = 0;
  for (const l of lotes.values()) for (let i = 0; i < l.filas.length; i += 200) {
    const r = await api('alumnos.importar', { aula_id: l.aula_id, grupo_id: l.grupo_id, filas: l.filas.slice(i, i + 200) });
    creados += r.creados; omitidos += r.omitidos.length;
  }
  await catalogos(); await cargar(); aviso(`Importados: ${creados}. Repetidos omitidos: ${omitidos}.`);
}
