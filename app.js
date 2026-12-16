// Lógica del catálogo (Fase 2): renderizado de tarjetas, buscador y filtro por categoría.
// El carrito y WhatsApp se programan en fases posteriores.

// ===== Referencias al DOM =====
const grilla = document.getElementById("productos");
const inputBuscador = document.getElementById("buscador");
const botonesCategoria = document.querySelectorAll(".categoria-btn");

// ===== Estado de la aplicación =====
let categoriaActiva = "Todos";
let textoBusqueda = "";
// Carrito en memoria: cada ítem tiene { id, cantidad } (se reinicia al recargar)
let carrito = [];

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

// Devuelve la cantidad actual de un perfume en el carrito (0 si no está)
function obtenerCantidadEnCarrito(id) {
  const item = carrito.find((i) => i.id === id);
  return item ? item.cantidad : 0;
}

// Genera el botón "Agregar al carrito" o el selector compacto (- cantidad +)
function crearControlTarjeta(id) {
  const cantidad = obtenerCantidadEnCarrito(id);
  if (cantidad === 0) {
    return `<button class="tarjeta-btn" type="button" data-accion="agregar">Agregar al carrito</button>`;
  }
  return `
    <div class="tarjeta-selector" role="group" aria-label="Cantidad en el carrito">
      <button type="button" class="selector-btn" data-accion="restar" aria-label="Restar una unidad">−</button>
      <span class="selector-cantidad">${cantidad}</span>
      <button type="button" class="selector-btn" data-accion="sumar" aria-label="Sumar una unidad">+</button>
    </div>`;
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
        <div class="tarjeta-accion">${crearControlTarjeta(p.id)}</div>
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

// =====================================================================
// FASE 3: Carrito en memoria (se pierde al recargar la página)
// =====================================================================

// ===== Referencias al DOM del carrito =====
const btnCarrito = document.getElementById("btn-carrito");
const btnCerrarCarrito = document.getElementById("cerrar-carrito");
const panelCarrito = document.getElementById("panel-carrito");
const overlay = document.getElementById("overlay");
const contenedorItems = document.getElementById("carrito-items");
const contadorCarrito = document.getElementById("carrito-contador");
const totalCarrito = document.getElementById("carrito-total");
const btnConfirmar = document.getElementById("btn-confirmar");

// Busca un producto por su id
function obtenerProducto(id) {
  return PRODUCTOS.find((p) => p.id === id);
}

// Agrega un producto; si ya existe, suma 1 a su cantidad
function agregarAlCarrito(id) {
  const item = carrito.find((i) => i.id === id);
  if (item) {
    item.cantidad++;
  } else {
    carrito.push({ id, cantidad: 1 });
  }
  renderizarCarrito();
}

// Cambia la cantidad de un ítem (+1 o -1); si llega a 0 se elimina
function cambiarCantidad(id, delta) {
  const item = carrito.find((i) => i.id === id);
  if (!item) return;
  item.cantidad += delta;
  if (item.cantidad <= 0) {
    eliminarDelCarrito(id);
    return;
  }
  renderizarCarrito();
}

// Elimina un ítem del carrito
function eliminarDelCarrito(id) {
  carrito = carrito.filter((i) => i.id !== id);
  renderizarCarrito();
}

// Abre o cierra el panel lateral
function mostrarPanel(abrir) {
  panelCarrito.hidden = !abrir;
  overlay.hidden = !abrir;
}

// Sincroniza el botón/selector de cada tarjeta visible con el estado del carrito
function sincronizarTarjetas() {
  grilla.querySelectorAll(".tarjeta").forEach((tarjeta) => {
    const id = Number(tarjeta.dataset.id);
    const contenedor = tarjeta.querySelector(".tarjeta-accion");
    if (contenedor) {
      contenedor.innerHTML = crearControlTarjeta(id);
    }
  });
}

// Pinta el panel, el contador, el total, el botón de confirmar y las tarjetas
function renderizarCarrito() {
  const cantidadTotal = carrito.reduce((suma, i) => suma + i.cantidad, 0);
  const total = carrito.reduce((suma, i) => suma + obtenerProducto(i.id).precio * i.cantidad, 0);

  contadorCarrito.textContent = cantidadTotal;
  totalCarrito.textContent = formatearPrecio(total);
  // Deshabilitado si el carrito está vacío
  btnConfirmar.disabled = carrito.length === 0;
  // Mantiene sincronizadas las tarjetas visibles aunque el cambio venga del panel lateral
  sincronizarTarjetas();

  if (carrito.length === 0) {
    contenedorItems.innerHTML = `<p class="carrito-vacio">Tu carrito está vacío 🌸<br>Agrega tu perfume favorito.</p>`;
    return;
  }

  contenedorItems.innerHTML = carrito.map((i) => {
    const p = obtenerProducto(i.id);
    return `
      <div class="carrito-item" data-id="${p.id}">
        <img src="${escaparHTML(p.imagen)}" alt="${escaparHTML(p.nombre)}">
        <div class="carrito-item-info">
          <strong>${escaparHTML(p.nombre)}</strong>
          <span class="carrito-item-marca">${escaparHTML(p.marca)} · ${p.ml} ml</span>
          <span>${formatearPrecio(p.precio)} c/u</span>
          <div class="carrito-cantidad">
            <button type="button" data-accion="restar" aria-label="Restar uno">−</button>
            <span>${i.cantidad}</span>
            <button type="button" data-accion="sumar" aria-label="Sumar uno">+</button>
          </div>
          <span class="carrito-subtotal">Subtotal: ${formatearPrecio(p.precio * i.cantidad)}</span>
        </div>
        <button type="button" class="carrito-eliminar" data-accion="eliminar" aria-label="Eliminar ${escaparHTML(p.nombre)}">🗑</button>
      </div>`;
  }).join("");
}

// ===== Eventos del carrito =====

// Controles de las tarjetas: agregar, sumar (+) y restar (-) en línea
grilla.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton) return;
  const id = Number(boton.closest(".tarjeta").dataset.id);
  const accion = boton.dataset.accion;

  if (accion === "agregar") agregarAlCarrito(id);
  else if (accion === "sumar") cambiarCantidad(id, 1);
  else if (accion === "restar") cambiarCantidad(id, -1);
});

// Botones +, - y eliminar dentro del panel
contenedorItems.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton) return;
  const id = Number(boton.closest(".carrito-item").dataset.id);
  const accion = boton.dataset.accion;
  if (accion === "sumar") cambiarCantidad(id, 1);
  else if (accion === "restar") cambiarCantidad(id, -1);
  else if (accion === "eliminar") eliminarDelCarrito(id);
});

// Abrir/cerrar el panel (botón flotante alterna; también cierra la X y el fondo)
btnCarrito.addEventListener("click", () => mostrarPanel(panelCarrito.hidden));
btnCerrarCarrito.addEventListener("click", () => mostrarPanel(false));
overlay.addEventListener("click", () => mostrarPanel(false));

// Estado inicial del carrito
renderizarCarrito();

// =====================================================================
// FASE 4: Checkout a WhatsApp
// =====================================================================

// Arma el texto del pedido con saludo, detalle de cada perfume y total en CLP
function construirMensajeWhatsapp() {
  const lineas = carrito.map((i) => {
    const p = obtenerProducto(i.id);
    return `• ${i.cantidad} x ${p.nombre} (${p.ml} ml) - ${formatearPrecio(p.precio * i.cantidad)}`;
  });
  const total = carrito.reduce((suma, i) => suma + obtenerProducto(i.id).precio * i.cantidad, 0);

  return `${CONFIG.mensajeSaludo}\n\n${lineas.join("\n")}\n\n*Total: ${formatearPrecio(total)}*`;
}

// Al confirmar, abre WhatsApp en una pestaña nueva con el mensaje codificado
btnConfirmar.addEventListener("click", () => {
  if (carrito.length === 0) return; // seguridad extra: el botón ya está deshabilitado
  const texto = encodeURIComponent(construirMensajeWhatsapp());
  const url = `https://wa.me/${CONFIG.telefonoWhatsapp}?text=${texto}`;
  window.open(url, "_blank", "noopener");
});
