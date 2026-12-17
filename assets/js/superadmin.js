let clientes = [];
async function cargar() {
  clientes = await api('clientes.listar');
  $('#tClientes').innerHTML = '<tr><th>Cliente</th><th>Código</th><th>Docente</th><th>Vence</th><th>Estado</th><th></th></tr>' +
    (clientes.map(c => `<tr data-id="${esc(c.cliente_id)}"><td>${esc(c.nombre)}</td><td>${esc(c.codigo)}</td><td>${esc(c.docente)}</td><td>${esc(c.vence || 'Sin vencimiento')}</td><td>${esc(c.vencido ? 'VENCIDO' : c.estado)}</td><td><button class="sec" data-x="editar">Editar</button> <button class="sec" data-x="acceso">Usuario/clave del docente</button> <button class="sec" data-x="enlace">Enlace para alumnos</button></td></tr>`).join('')
      || '<tr><td colspan="6">Aún no hay clientes.</td></tr>');
}
$('#nuevo').onclick = e => hacer(async () => {
  const r = await formulario('Nuevo cliente', [['nombre', 'Nombre del cliente'], ['codigo', 'Código (minúsculas, sin espacios)'],
    ['username', 'Usuario del docente'], ['vence', 'Vence (opcional)', '', 'date']]);
  if (!r) return;
  aviso('Creando la base de datos, puede tardar un minuto…');
  const d = await api('clientes.crear', r);
  alert(`Cliente creado.\nCódigo: ${d.codigo}\nUsuario: ${d.username}\nContraseña temporal: ${d.clave}\nAnótalo ahora: no se podrá volver a ver.`);
  await cargar();
}, e.target);
$('#tClientes').onclick = e => {
  const x = e.target.dataset.x; if (!x) return;
  const c = clientes.find(v => v.cliente_id === e.target.closest('tr').dataset.id);
  hacer(async () => {
    if (x === 'enlace') {
      const url = location.href.replace(/[^/]*$/, '') + 'login.html?c=' + c.codigo;
      try { await navigator.clipboard.writeText(url); aviso('Enlace copiado: ' + url); } catch { prompt('Copia el enlace:', url); }
      return;
    }
    if (x === 'editar') {
      const r = await formulario('Editar cliente', [['nombre', 'Nombre', c.nombre], ['vence', 'Vence', c.vence, 'date'],
        ['estado', 'Estado', c.estado, [['ACTIVO', 'Activo'], ['SUSPENDIDO', 'Suspendido']]]]);
      if (!r) return;
      await api('clientes.editar', { ...r, cliente_id: c.cliente_id });
    } else {
      const r = await formularioAcceso('Acceso del docente: ' + c.nombre, c.docente);
      if (!r) return;
      const d = await api('clientes.credenciales', { ...r, cliente_id: c.cliente_id });
      if (d.clave) alert(`Usuario: ${d.username}\nContraseña temporal: ${d.clave}`);
    }
    await cargar(); aviso('Cambios guardados.');
  }, e.target);
};
hacer(async () => { if (!await exigir('SUPERADMIN')) return; await cargar(); });
