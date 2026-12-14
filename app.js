// Lógica del catálogo (Fase 2): renderizado de tarjetas, buscador y filtro por categoría.
// El carrito y WhatsApp se programan en fases posteriores.

// ===== Referencias al DOM =====
const grilla = document.getElementById("productos");
const inputBuscador = document.getElementById("buscador");
const botonesCategoria = document.querySelectorAll(".categoria-btn");

// ===== Estado de los filtros =====
let categoriaActiva = "Todos";
let textoBusqueda = "";

// Formatea un número como pesos chilenos, ej: 39990 -> "$39.990"
function formatearPrecio(valor) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: CONFIG.moneda,
    maximumFractionDigits: 0
  }).format(valor);
}

// Normaliza texto: minúsculas y sin tildes, para búsquedas más tolerantes
function normalizar(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Escapa caracteres especiales para insertar texto de forma segura en HTML
function escaparHTML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Devuelve los productos que cumplen categoría Y texto de búsqueda a la vez
function obtenerProductosFiltrados() {
  const busqueda = normalizar(textoBusqueda.trim());

  return PRODUCTOS.filter((p) => {
    const coincideCategoria = categoriaActiva === "Todos" || p.categoria === categoriaActiva;
    const textoProducto = normalizar(`${p.nombre} ${p.marca} ${p.notas}`);
    const coincideBusqueda = textoProducto.includes(busqueda);
    return coincideCategoria && coincideBusqueda;
  });
}

// Genera el HTML de una tarjeta de producto
function crearTarjeta(p) {
  return `
    <article class="tarjeta" data-id="${p.id}">
      <img src="${escaparHTML(p.imagen)}" alt="${escaparHTML(p.nombre)} de ${escaparHTML(p.marca)}" loading="lazy">
      <div class="tarjeta-info">
        <span class="tarjeta-marca">${escaparHTML(p.marca)}</span>
        <h3 class="tarjeta-nombre">${escaparHTML(p.nombre)} · ${p.ml} ml</h3>
        <p class="tarjeta-notas">${escaparHTML(p.notas)}</p>
        <span class="tarjeta-precio">${formatearPrecio(p.precio)}</span>
        <!-- Sin acción por ahora: se conectará en la Fase 3 -->
        <button class="tarjeta-btn" type="button">Agregar al carrito</button>
      </div>
    </article>`;
}

// Pinta en la grilla los productos filtrados (o un mensaje si no hay resultados)
function renderizarProductos() {
  const productos = obtenerProductosFiltrados();

  if (productos.length === 0) {
    grilla.innerHTML = `
      <p class="sin-resultados">
        No encontramos perfumes con esa búsqueda 🌸<br>
        Prueba con otra palabra o cambia de categoría.
      </p>`;
    return;
  }

  grilla.innerHTML = productos.map(crearTarjeta).join("");
}

// ===== Eventos =====

// Buscador en tiempo real
inputBuscador.addEventListener("input", (e) => {
  textoBusqueda = e.target.value;
  renderizarProductos();
});

// Botones de categoría
botonesCategoria.forEach((boton) => {
  boton.addEventListener("click", () => {
    categoriaActiva = boton.dataset.categoria;
    botonesCategoria.forEach((b) => b.classList.toggle("activo", b === boton));
    renderizarProductos();
  });
});

// Render inicial al cargar la página
renderizarProductos();
