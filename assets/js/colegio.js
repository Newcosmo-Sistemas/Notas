// IDENTIDAD DEL COLEGIO: edita solo este bloque.
const COLEGIO = {
  nombre: 'Nombre del colegio',
  siglas: 'EN',                 // se muestra si no hay logo
  logo: '',                     // por ejemplo 'assets/img/logo.png'
  color1: '#3b5bdb',            // color principal
  color2: '#5f3dc4'             // color secundario (degradados)
};

(() => {
  const estilo = document.documentElement.style;
  estilo.setProperty('--marca', COLEGIO.color1);
  estilo.setProperty('--marca2', COLEGIO.color2);
  document.querySelectorAll('.logo').forEach(l => {
    if (!COLEGIO.logo) return l.textContent = COLEGIO.siglas;
    const img = document.createElement('img');
    img.src = COLEGIO.logo; img.alt = '';
    l.replaceChildren(img);
  });
  document.querySelectorAll('[data-colegio]').forEach(e => e.textContent = COLEGIO.nombre);
  document.title = document.title.replace('Notas de Inglés', COLEGIO.nombre + ' | Notas de Inglés');
})();
