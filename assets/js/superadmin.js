let clientes = [], pagos = [], vista = 'vResumen', graf;
const soles = n => 'S/ ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ETQ = { ACTIVA: 'Activa', POR_VENCER: 'Por vencer', VENCIDA: 'Vencida', SUSPENDIDA: 'Suspendida' };
const insignia = l => `<span class="insignia lic-${esc(l)}">${esc(ETQ[l])}</span>`;
const diasTxt = c => c.dias === null ? '' : c.dias >= 0 ? ` (${c.dias} d)` : ` (hace ${-c.dias} d)`;
const fila = (celdas, t = 'td') => `<tr>${celdas.map(v => `<${t}>${v}</${t}>`).join('')}</tr>`;
const norma = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const hoy = () => new Date().toLocaleDateString('en-CA');
const ciclos = [['MENSUAL', 'Mensual'], ['ANUAL', 'Anual']];

async function cargarResumen() {
  const r = await api('admin.resumen');
  $('#tarjetas').innerHTML = [['Clientes', r.clientes], ['Licencias activas', r.activas], ['Por vencer (15 d)', r.porVencer], ['Vencidas', r.vencidas],
    ['Suspendidas', r.suspendidas], ['Alumnos (último conteo)', r.alumnos], ['Ingresos del mes', soles(r.ingresosMes)], ['Ingresos del año', soles(r.ingresosAnio)],
    ['Ingreso mensual estimado', soles(r.ingresoMensualEstimado)]].map(([t, v]) => `<div>${t}<b>${esc(v)}</b></div>`).join('');
  graf?.destroy();
  graf = new Chart($('#gIng'), { type: 'bar', data: { labels: r.porMes.map(m => m.mes), datasets: [{ label: 'Ingresos (S/)', backgroundColor: '#3b5bdb', data: r.porMes.map(m => m.total) }] },
    options: { plugins: { legend: { display: false } } } });
  $('#tVencer').innerHTML = fila(['Cliente', 'Vence', 'Licencia', 'Teléfono', ''], 'th') + (r.porVencer_.map(c => fila([esc(c.nombre), esc(c.vence),
    insignia(c.licencia) + esc(diasTxt(c)), esc(c.telefono), `<button class="sec" data-x="pago" data-id="${esc(c.cliente_id)}">Registrar pago</button>`])).join('') || '<tr><td colspan="5">Todo al día.</td></tr>');
  $('#tTop').innerHTML = fila(['Cliente', 'Total del año'], 'th') + (r.porCliente.map(c => fila([esc(c.cliente), soles(c.total)])).join('') || '<tr><td colspan="2">Aún no hay pagos este año.</td></tr>');
}

function pintarClientes() {
  const q = norma($('#fBuscar').value), l = $('#fLic').value;
  const ver = clientes.filter(c => (!l || c.licencia === l) && (!q || norma(c.nombre + c.codigo + c.docente).includes(q)));
  $('#tClientes').innerHTML = fila(['Cliente', 'Docente', 'Plan', 'Licencia', 'Alumnos', 'Último ingreso', ''], 'th') + (ver.map(c => `<tr data-id="${esc(c.cliente_id)}">` + [
    `<b>${esc(c.nombre)}</b><br><small>${esc(c.codigo)}${c.telefono ? ' · ' + esc(c.telefono) : ''}</small>`, esc(c.docente),
    `${esc(c.plan || '-')}<br><small>${soles(c.precio)} / ${c.ciclo === 'ANUAL' ? 'año' : 'mes'}</small>`,
    `${insignia(c.licencia)}<br><small>${esc(c.vence || 'Sin vencimiento')}${esc(diasTxt(c))}</small>`,
    c.alumnos === null ? '-' : `${c.alumnos}${c.max_alumnos ? ' / ' + c.max_alumnos : ''}`, esc((c.ultimo_acceso || '-').slice(0, 10)),
    ['editar:Editar', 'pago:Registrar pago', 'acceso:Usuario/clave', 'enlace:Enlace alumnos', 'uso:Actualizar uso'].map(a => { const [x, t] = a.split(':'); return `<button class="sec" data-x="${x}">${t}</button>`; }).join(' ')
  ].map(v => `<td>${v}</td>`).join('') + '</tr>').join('') || '<tr><td colspan="7">No hay clientes con esos filtros.</td></tr>');
}
async function cargarClientes() { clientes = await api('clientes.listar'); pintarClientes(); }

async function cargarPagos() {
  if (!clientes.length) clientes = await api('clientes.listar');
  const elegido = $('#pCli').value;
  $('#pCli').innerHTML = '<option value="">Todos</option>' + opciones(clientes, 'cliente_id', c => c.nombre); $('#pCli').value = elegido;
  pagos = await api('pagos.listar', { cliente_id: $('#pCli').value, desde: $('#pDesde').value, hasta: $('#pHasta').value });
  $('#pTotal').textContent = `${pagos.length} pago(s) · Total ${soles(pagos.reduce((s, p) => s + p.monto, 0))}`;
  $('#tPagos').innerHTML = fila(['Fecha', 'Cliente', 'Monto', 'Método', 'Concepto', 'Meses', 'Nota'], 'th') +
    (pagos.map(p => fila([esc(p.fecha), esc(p.cliente), soles(p.monto), esc(p.metodo), esc(p.concepto), esc(p.meses), esc(p.nota)])).join('') || '<tr><td colspan="7">Sin pagos.</td></tr>');
}

const VISTAS = { vResumen: cargarResumen, vClientes: cargarClientes, vPagos: cargarPagos };
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
  vista = b.dataset.v;
  document.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('activo', x === b));
  Object.keys(VISTAS).forEach(v => $('#' + v).hidden = v !== vista);
  hacer(VISTAS[vista]);
});
['#fLic', '#fBuscar'].forEach(s => $(s).oninput = pintarClientes);
['#pCli', '#pDesde', '#pHasta'].forEach(s => $(s).onchange = () => hacer(cargarPagos));

const camposPlan = c => [['plan', 'Plan (nombre)', c.plan], ['precio', 'Precio (S/)', c.precio ?? ''], ['ciclo', 'Cobro', c.ciclo || 'MENSUAL', ciclos],
  ['max_alumnos', 'Máximo de alumnos (0 = sin límite)', c.max_alumnos ?? 0], ['contacto', 'Contacto', c.contacto], ['telefono', 'Teléfono', c.telefono]];

$('#nuevo').onclick = e => hacer(async () => {
  const r = await formulario('Nuevo cliente', [['nombre', 'Nombre del cliente'], ['codigo', 'Código (minúsculas, sin espacios)'], ['username', 'Usuario del docente'],
    ['vence', 'Licencia vence (opcional)', '', 'date'], ...camposPlan({})]);
  if (!r) return;
  aviso('Creando la base de datos, puede tardar un minuto…');
  const d = await api('clientes.crear', r);
  alert(`Cliente creado.\nCódigo: ${d.codigo}\nUsuario: ${d.username}\nContraseña temporal: ${d.clave}\nAnótalo ahora: no se podrá volver a ver.`);
  await cargarClientes();
}, e.target);

$('#usoTodos').onclick = e => hacer(async () => {
  let desde = 0;
  while (desde !== null) { aviso('Contando alumnos… ' + desde); desde = (await api('clientes.actualizarUso', { desde })).siguiente; }
  await cargarClientes(); aviso('Uso actualizado.');
}, e.target);

const descargar = (nombre, hoja, filas) => {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), hoja);
  XLSX.writeFile(libro, nombre);
};
$('#xCli').onclick = () => descargar('clientes.xlsx', 'Clientes', [['Cliente', 'Código', 'Docente', 'Plan', 'Precio', 'Cobro', 'Licencia', 'Vence', 'Máx. alumnos', 'Alumnos', 'Aulas', 'Contacto', 'Teléfono', 'Último ingreso'],
  ...clientes.map(c => [c.nombre, c.codigo, c.docente, c.plan, c.precio, c.ciclo, ETQ[c.licencia], c.vence, c.max_alumnos, c.alumnos, c.aulas, c.contacto, c.telefono, c.ultimo_acceso])]);
$('#xPag').onclick = () => descargar('pagos.xlsx', 'Pagos', [['Fecha', 'Cliente', 'Monto', 'Método', 'Concepto', 'Meses', 'Nota'],
  ...pagos.map(p => [p.fecha, p.cliente, p.monto, p.metodo, p.concepto, p.meses, p.nota])]);

async function registrarPago(c) {
  const r = await formulario('Registrar pago: ' + c.nombre, [['fecha', 'Fecha', hoy(), 'date'], ['monto', 'Monto (S/)', c.precio || ''],
    ['metodo', 'Método', 'Yape', [['Yape', 'Yape'], ['Plin', 'Plin'], ['Transferencia', 'Transferencia'], ['Efectivo', 'Efectivo'], ['Otro', 'Otro']]],
    ['concepto', 'Concepto', 'Licencia'], ['meses', 'Meses que extiende la licencia (0 = no extiende)', c.ciclo === 'ANUAL' ? 12 : 1], ['nota', 'Nota', '']]);
  if (!r) return;
  const d = await api('pagos.registrar', { ...r, cliente_id: c.cliente_id });
  aviso('Pago registrado. La licencia vence: ' + (d.vence || 'sin vencimiento'));
}

document.addEventListener('click', e => {
  const b = e.target.closest('button[data-x]'); if (!b) return;
  const x = b.dataset.x, id = b.dataset.id || b.closest('tr')?.dataset.id, c = clientes.find(v => v.cliente_id === id);
  if (!c && x !== 'pago') return;
  hacer(async () => {
    const cli = c || (await api('clientes.listar')).find(v => v.cliente_id === id);
    if (x === 'enlace') {
      const url = location.href.replace(/[^/]*$/, '') + 'login.html?c=' + cli.codigo;
      try { await navigator.clipboard.writeText(url); aviso('Enlace copiado: ' + url); } catch { prompt('Copia el enlace:', url); }
      return;
    }
    if (x === 'uso') { await api('clientes.actualizarUso', { cliente_id: cli.cliente_id }); }
    else if (x === 'pago') await registrarPago(cli);
    else if (x === 'editar') {
      const r = await formulario('Editar cliente', [['nombre', 'Nombre', cli.nombre], ['estado', 'Estado', cli.estado, [['ACTIVO', 'Activo'], ['SUSPENDIDO', 'Suspendido']]],
        ['vence', 'Licencia vence', cli.vence, 'date'], ...camposPlan(cli), ['notas', 'Notas internas', cli.notas]]);
      if (!r) return;
      await api('clientes.editar', { ...r, cliente_id: cli.cliente_id });
    } else if (x === 'acceso') {
      const r = await formularioAcceso('Acceso del docente: ' + cli.nombre, cli.docente);
      if (!r) return;
      const d = await api('clientes.credenciales', { ...r, cliente_id: cli.cliente_id });
      if (d.clave) alert(`Usuario: ${d.username}\nContraseña temporal: ${d.clave}`);
    }
    await VISTAS[vista](); if (vista !== 'vClientes') clientes = await api('clientes.listar');
    if (!['enlace', 'pago'].includes(x)) aviso('Listo.');
  }, b);
});
hacer(async () => { if (!await exigir('SUPERADMIN')) return; await cargarResumen(); });
