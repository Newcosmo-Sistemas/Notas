const NIVELES = { AD: '#14613a', A: '#1d5fbf', B: '#a85800', C: '#b92626' };
const RANGOS = { AD: '18-20', A: '14-17', B: '11-13', C: '0-10' };
const graficos = {};
let informe;
const criterios = () => Object.fromEntries(Object.entries({ bimestre_id: '#rBim', grado_id: '#rGrado', seccion: '#rSec',
  aula_id: '#rAula', grupo_id: '#rGrupo', competencia_id: '#rComp', alumno_id: '#rAlu' }).map(([k, s]) => [k, $(s).value]));

function grafico(id, datos) {
  graficos[id]?.destroy();
  graficos[id] = new Chart($('#' + id), { type: 'bar', data: { labels: Object.keys(datos),
    datasets: Object.entries(NIVELES).map(([n, color]) => ({ label: `${n} (${RANGOS[n]})`, backgroundColor: color, data: Object.values(datos).map(g => g[n]) })) },
    options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 } } } } });
}
async function cargarDashboard() {
  const [r, g, riesgo] = await Promise.all(['dashboard.resumen', 'dashboard.graficos', 'reportes.riesgo'].map(x => api(x, criterios())));
  $('#tRiesgo').innerHTML = '<tr><th>Alumno</th><th>Aula</th><th>Bim.</th><th>Competencias desaprobadas (0-10)</th></tr>' +
    (riesgo.map(x => `<tr><td>${esc(x.alumno)}</td><td>${esc(x.aula)}</td><td>${esc(x.bimestre)}</td><td>${esc(x.competencias.join(', '))}</td></tr>`).join('') || '<tr><td colspan="4">Ningún alumno en riesgo.</td></tr>');
  $('#tarjetas').innerHTML = [['Aulas', r.aulas], ['Alumnos', r.alumnos], ['Grupos', r.grupos], ['Usuarios activos', r.usuariosActivos],
    ['Notas registradas', r.registradas], ['Notas pendientes', r.pendientes], ['Publicaciones por aula', r.bimestresPublicados]]
    .map(([t, v]) => `<div>${t}<b>${v}</b></div>`).join('');
  grafico('gDist', g.distribucion); grafico('gComp', g.porCompetencia); grafico('gAula', g.porAula); grafico('gBim', g.porBimestre);
}
function datosReporte() {
  const filas = $('#rSin').checked ? informe.sinCalificaciones : informe.filas;
  const comps = Object.keys(informe.filas[0]?.notas || {});
  return { cabecera: ['Código', 'Alumno', 'Aula', 'Grupo', 'Bim.', ...comps, 'Prom.'],
    cuerpo: filas.map(f => [f.codigo, f.alumno, f.aula, f.grupo, f.bimestre, ...comps.map(c => f.notas[c] || 'Pendiente'), prom(comps.map(c => f.notas[c]))]),
    distribucion: [['Competencia', '18-20', '14-17', '11-13', '0-10', 'Pendientes'], ...Object.entries(informe.porCompetencia)
      .map(([c, n]) => [c, n.AD, n.A, n.B, n.C, n.pendientes])] };
}
function pintarReporte() {
  const d = datosReporte();
  const fila = (f, t) => `<tr>${f.map(v => `<${t}>${esc(v)}</${t}>`).join('')}</tr>`;
  $('#resumen').innerHTML = d.distribucion.slice(1).map(([c, AD, A, B, C, p]) => esc(`${c}: 18-20: ${AD}, 14-17: ${A}, 11-13: ${B}, 0-10: ${C}, pendientes ${p}`)).join('<br>');
  $('#tRep').innerHTML = fila(d.cabecera, 'th') + d.cuerpo.map(f => fila(f, 'td')).join('');
}
async function cargarReporte() { informe = await api('reportes.generar', criterios()); pintarReporte(); }
async function cargarHistorial() {
  const lista = await api('historial.listar', { limite: 200 });
  $('#tHist').innerHTML = '<tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Antes</th><th>Después</th></tr>' +
    lista.map(h => `<tr><td>${esc(h.fecha.slice(0, 16).replace('T', ' '))}</td><td>${esc(h.usuario)}</td><td>${esc(h.accion)} ${esc(h.entidad)}</td><td>${esc(h.valor_anterior.slice(0, 80))}</td><td>${esc(h.valor_nuevo.slice(0, 80))}</td></tr>`).join('');
}
$('#fRep').onchange = e => hacer(async () => {
  if (e.target.id === 'rAula') {
    const aula_id = e.target.value;
    const lista = aula_id ? await api('alumnos.listar', { aula_id }) : [];
    $('#rGrupo').innerHTML = conTodos(cat.grupos.filter(g => g.aula_id === aula_id), 'grupo_id', g => g.nombre);
    $('#rAlu').innerHTML = conTodos(lista, 'alumno_id', a => `${a.apellidos}, ${a.nombres}`);
  }
  await cargar();
});
$('#rSin').onchange = () => pintarReporte();
$('#excel').onclick = () => hacer(() => {
  const d = datosReporte(), libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([d.cabecera, ...d.cuerpo]), 'Detalle');
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(d.distribucion), 'Distribución');
  XLSX.writeFile(libro, 'reporte-ingles.xlsx');
});
$('#pdf').onclick = () => hacer(() => {
  const d = datosReporte(), doc = new jspdf.jsPDF({ orientation: 'landscape' });
  doc.text(`${window.SESION.colegio || ''} - Reporte de Inglés ${activo().anio}`, 14, 14);
  doc.autoTable({ startY: 20, head: [d.distribucion[0]], body: d.distribucion.slice(1) });
  doc.autoTable({ head: [d.cabecera], body: d.cuerpo });
  doc.save('reporte-ingles.pdf');
});

$('#libretas').onclick = e => hacer(async () => {
  const c = criterios();
  if (!c.aula_id && !c.alumno_id) throw new Error('Elige un aula o un alumno en los filtros.');
  const lista = await api('reportes.libretas', c);
  if (!lista.length) throw new Error('No hay alumnos para la libreta.');
  const doc = new jspdf.jsPDF();
  lista.forEach((l, i) => {
    if (i) doc.addPage();
    doc.setFontSize(10); doc.text(window.SESION.colegio || '', 14, 10);
    doc.setFontSize(16); doc.text(`Libreta de Inglés ${l.anio}`, 14, 18);
    doc.setFontSize(11); doc.text(`${l.alumno}   |   Código ${l.codigo}`, 14, 25); doc.text(`Aula ${l.aula}   |   ${l.grupo}`, 14, 31);
    doc.autoTable({ startY: 36, head: [['Competencia', 'Bim. 1', 'Bim. 2', 'Bim. 3', 'Bim. 4', 'Promedio']],
      body: [...l.competencias.map(k => [k.nombre, ...k.bimestres.map(b => b.calificacion || '-'), prom(k.bimestres.map(b => b.calificacion))]),
        ['Promedio', ...[0, 1, 2, 3].map(i => prom(l.competencias.map(k => k.bimestres[i].calificacion))), prom(l.competencias.flatMap(k => k.bimestres.map(b => b.calificacion)))]] });
    const notas = l.competencias.flatMap(k => k.bimestres.filter(b => b.conclusion).map(b => [k.nombre, 'Bim. ' + b.numero, b.conclusion]));
    if (notas.length) doc.autoTable({ head: [['Competencia', 'Bimestre', 'Conclusión descriptiva']], body: notas });
    doc.setFontSize(9); doc.text('Escala vigesimal de 0 a 20. Nota aprobatoria: 11.', 14, 285);
  });
  doc.save('libretas-ingles.pdf');
}, e.target);
