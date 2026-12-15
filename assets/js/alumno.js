const tabla = d => `<h2>${esc(d.anio)}</h2><div class="tabla"><table><tr><th>Competencia</th>${[1,2,3,4].map(n => `<th>Bim. ${n}</th>`).join('')}</tr>${
  d.competencias.map(c => `<tr><th>${esc(c.nombre)}</th>${c.bimestres.map(b => `<td>${b.calificacion
    ? `<span class="n ${esc(b.calificacion)}">${esc(b.calificacion)}</span>` : 'Pendiente'}${b.conclusion ? `<br><small>${esc(b.conclusion)}</small>` : ''}</td>`).join('')}</tr>`).join('')}</table></div>`;
hacer(async () => {
  if (!await exigir('ALUMNO')) return;
  const p = await api('alumno.perfil');
  $('#perfil').innerHTML = `<h1>${esc(p.nombres)} ${esc(p.apellidos)}</h1><p>Código ${esc(p.codigo)}<br>Grado ${esc(p.grado)}, sección ${esc(p.seccion)}, ${esc(p.grupo)}</p>`;
  const actual = await api('alumno.notas');
  $('#notas').innerHTML = tabla(actual) + '<p>AD: logro destacado. A: logro esperado. B: en proceso. C: en inicio.</p>';
  const previos = (await api('alumno.historial')).filter(h => h.anio !== actual.anio);
  $('#historial').innerHTML = previos.map(tabla).join('');
});
