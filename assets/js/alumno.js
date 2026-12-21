const celda = v => v === '-' || v === '' ? '-' : `<span class="n ${nivel(v)}">${esc(v)}</span>`;
const tabla = d => `<h2>${esc(d.anio)}</h2><div class="tabla"><table><tr><th>Competencia</th>${[1, 2, 3, 4].map(n => `<th>Bim. ${n}</th>`).join('')}<th>Promedio</th></tr>${
  d.competencias.map(c => `<tr><th>${esc(c.nombre)}</th>${c.bimestres.map(b => `<td>${b.calificacion ? celda(b.calificacion) : 'Pendiente'}${b.conclusion ? `<br><small>${esc(b.conclusion)}</small>` : ''}</td>`).join('')}<td>${celda(prom(c.bimestres.map(b => b.calificacion)))}</td></tr>`).join('')}
  <tr><th>Promedio</th>${[0, 1, 2, 3].map(i => `<td>${celda(prom(d.competencias.map(c => c.bimestres[i].calificacion)))}</td>`).join('')}<td>${celda(prom(d.competencias.flatMap(c => c.bimestres.map(b => b.calificacion))))}</td></tr></table></div>`;
hacer(async () => {
  if (!await exigir('ALUMNO')) return;
  const p = await api('alumno.perfil');
  $('#perfil').innerHTML = `<small>${esc(window.SESION.colegio || '')}</small><h1>${esc(p.nombres)} ${esc(p.apellidos)}</h1><p>Código ${esc(p.codigo)}<br>Grado ${esc(p.grado)}, sección ${esc(p.seccion)}, ${esc(p.grupo)}</p>`;
  const actual = await api('alumno.notas');
  $('#notas').innerHTML = tabla(actual) + '<p>Escala de 0 a 20. Aprobado desde 11. El promedio usa solo las notas ya publicadas.</p>';
  const previos = (await api('alumno.historial')).filter(h => h.anio !== actual.anio);
  $('#historial').innerHTML = previos.map(tabla).join('');
});
