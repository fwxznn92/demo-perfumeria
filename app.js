// Lógica principal del catálogo: carga desde Google Sheets (CSV), filtros,
// estados/ofertas, selector en línea (+/-), carrito en memoria y checkout a WhatsApp.

// ===== Referencias al DOM =====
const grilla = document.getElementById("productos");
const inputBuscador = document.getElementById("buscador");
const botonesCategoria = document.querySelectorAll(".categoria-btn");

const btnCarrito = document.getElementById("btn-carrito");
const btnCerrarCarrito = document.getElementById("cerrar-carrito");
const panelCarrito = document.getElementById("panel-carrito");
const overlay = document.getElementById("overlay");
const contenedorItems = document.getElementById("carrito-items");
const contadorCarrito = document.getElementById("carrito-contador");
const totalCarrito = document.getElementById("carrito-total");
const btnConfirmar = document.getElementById("btn-confirmar");

// ===== Estado de la aplicación =====
let catalogo = []; // se llena al iniciar desde Google Sheets o con productos.js como respaldo
let categoriaActiva = "Todos";
let textoBusqueda = "";
// Carrito en memoria: cada ítem tiene { id, cantidad } (se reinicia al recargar)
let carrito = [];

// ===== Utilidades =====

// Formatea un número como pesos chilenos, ej: 39990 -> "$39.990"
function formatearPrecio(valor) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: CONFIG.moneda,
    maximumFractionDigits: 0
  }).format(valor);
}

// Normaliza texto: minúsculas y sin tildes, para búsquedas y comparaciones tolerantes
function normalizar(texto) {
  return String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Escapa caracteres especiales para insertar texto de forma segura en HTML
function escaparHTML(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Convierte un texto de precio (ej. "39990" o "$39.990") a número, o null si está vacío/inválido
function parsearPrecio(valor) {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  const limpio = texto.replace(/[$\s.]/g, "").replace(",", ".");
  const numero = Number(limpio);
  return Number.isFinite(numero) ? numero : null;
}

// ===== Reglas de precios y estados =====

// Verdadero si precio_oferta es un número válido mayor a 0 y menor que precio normal
function tieneOferta(p) {
  return typeof p.precioOferta === "number" && p.precioOferta > 0 && p.precioOferta < p.precio;
}

// Devuelve el precio vigente (oferta si aplica, si no el precio normal)
function obtenerPrecioFinal(p) {
  return tieneOferta(p) ? p.precioOferta : p.precio;
}

// Helpers de estado de disponibilidad (insensibles a mayúsculas y tildes)
function esAgotado(p) {
  return normalizar(p.estado).trim() === "agotado";
}

function esUltimasUnidades(p) {
  return normalizar(p.estado).trim() === "ultimas unidades";
}

// =====================================================================
// ETAPA 1 MVP: Carga dinámica desde Google Sheets (CSV) + respaldo local
// =====================================================================

// Parsea texto CSV respetando campos entre comillas (con comas o comillas escapadas ""),
// saltos de línea \r\n o \n, e ignorando filas vacías.
function parsearCSV(texto) {
  const sinBom = texto.replace(/^\uFEFF/, ""); // quita BOM UTF-8 si viene al inicio
  const filas = [];
  let filaActual = [];
  let campoActual = "";
  let enComillas = false;

  for (let i = 0; i < sinBom.length; i++) {
    const ch = sinBom[i];
    const siguiente = sinBom[i + 1];

    if (enComillas) {
      if (ch === '"' && siguiente === '"') {
        campoActual += '"';
        i++;
      } else if (ch === '"') {
        enComillas = false;
      } else {
        campoActual += ch;
      }
    } else if (ch === '"') {
      enComillas = true;
    } else if (ch === ",") {
      filaActual.push(campoActual);
      campoActual = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && siguiente === "\n") i++;
      filaActual.push(campoActual);
      if (filaActual.some((celda) => celda.trim() !== "")) {
        filas.push(filaActual);
      }
      filaActual = [];
      campoActual = "";
    } else {
      campoActual += ch;
    }
  }

  // Agrega la última fila si no terminó con salto de línea
  if (campoActual !== "" || filaActual.length > 0) {
    filaActual.push(campoActual);
    if (filaActual.some((celda) => celda.trim() !== "")) {
      filas.push(filaActual);
    }
  }

  return filas;
}

// Convierte el texto CSV en el arreglo normalizado de productos usando los encabezados
function convertirCsvAProductos(textoCsv) {
  const filas = parsearCSV(textoCsv);
  if (filas.length < 2) return [];

  const encabezados = filas[0].map((h) => h.trim().toLowerCase());

  return filas
    .slice(1)
    .map((fila, indice) => {
      const registro = {};
      encabezados.forEach((columna, i) => {
        registro[columna] = (fila[i] ?? "").trim();
      });

      // Ignora filas sin nombre ni id válidos
      if (!registro.nombre && !registro.id) return null;

      return {
        id: String(registro.id || indice + 1),
        marca: registro.marca || "",
        nombre: registro.nombre || "",
        formato: registro.formato || "",
        categoria: registro.categoria || "",
        notas: registro.notas || "",
        precio: parsearPrecio(registro.precio) ?? 0,
        precioOferta: parsearPrecio(registro.precio_oferta),
        estado: registro.estado || "Disponible",
        imagen: registro.imagen_url || ""
      };
    })
    .filter(Boolean);
}

// Adapta el arreglo local PRODUCTOS (productos.js) al mismo formato que el CSV
function adaptarRespaldoLocal() {
  if (typeof PRODUCTOS === "undefined" || !Array.isArray(PRODUCTOS)) return [];

  return PRODUCTOS.map((p) => ({
    id: String(p.id),
    marca: p.marca || "",
    nombre: p.nombre || "",
    formato: p.formato || (p.ml ? `Frasco ${p.ml}ml` : ""),
    categoria: p.categoria || "",
    notas: p.notas || "",
    precio: parsearPrecio(p.precio) ?? 0,
    precioOferta: parsearPrecio(p.precio_oferta),
    estado: p.estado || "Disponible",
    imagen: p.imagen_url || p.imagen || ""
  }));
}

// Descarga el catálogo desde Google Sheets; si falla, usa productos.js como respaldo
async function cargarCatalogo() {
  grilla.innerHTML = `<p class="cargando">Cargando catálogo...</p>`;

  try {
    if (!CONFIG.googleSheetCsvUrl) {
      throw new Error("No se configuró googleSheetCsvUrl en config.js");
    }

    const respuesta = await fetch(CONFIG.googleSheetCsvUrl);
    if (!respuesta.ok) {
      throw new Error(`Error HTTP ${respuesta.status} al descargar el CSV`);
    }

    const textoCsv = await respuesta.text();
    const productosCsv = convertirCsvAProductos(textoCsv);

    if (productosCsv.length === 0) {
      throw new Error("El CSV no contiene productos válidos");
    }

    catalogo = productosCsv;
  } catch (error) {
    console.warn("No se pudo cargar el catálogo desde Google Sheets. Usando respaldo local (productos.js).", error);
    catalogo = adaptarRespaldoLocal();
  }

  renderizarProductos();
  renderizarCarrito();
}

// =====================================================================
// Catálogo, filtros y tarjetas
// =====================================================================

// Devuelve los productos que cumplen categoría Y texto de búsqueda a la vez
function obtenerProductosFiltrados() {
  const busqueda = normalizar(textoBusqueda.trim());
  const categoriaNormalizada = normalizar(categoriaActiva);

  return catalogo.filter((p) => {
    const coincideCategoria =
      categoriaActiva === "Todos" || normalizar(p.categoria) === categoriaNormalizada;
    const textoProducto = normalizar(`${p.nombre} ${p.marca} ${p.notas} ${p.formato}`);
    const coincideBusqueda = textoProducto.includes(busqueda);
    return coincideCategoria && coincideBusqueda;
  });
}

// Busca un producto en el catálogo activo por su id
function obtenerProducto(id) {
  return catalogo.find((p) => p.id === String(id));
}

// Devuelve la cantidad actual de un perfume en el carrito (0 si no está)
function obtenerCantidadEnCarrito(id) {
  const item = carrito.find((i) => i.id === String(id));
  return item ? item.cantidad : 0;
}

// Genera el botón "Agregar al carrito", botón deshabilitado si está Agotado, o selector compacto (- cantidad +)
function crearControlTarjeta(id) {
  const producto = obtenerProducto(id);
  if (producto && esAgotado(producto)) {
    return `<button class="tarjeta-btn" type="button" disabled>Agotado</button>`;
  }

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

// Genera las etiquetas visuales de oferta o estado sobre la imagen de la tarjeta
function crearEtiquetasTarjeta(p) {
  const etiquetas = [];

  if (esAgotado(p)) {
    etiquetas.push(`<span class="etiqueta etiqueta-agotado">Agotado</span>`);
  } else {
    if (tieneOferta(p)) {
      etiquetas.push(`<span class="etiqueta etiqueta-oferta">Oferta</span>`);
    }
    if (esUltimasUnidades(p)) {
      etiquetas.push(`<span class="etiqueta etiqueta-urgencia">Últimas unidades</span>`);
    }
  }

  if (etiquetas.length === 0) return "";
  return `<div class="tarjeta-etiquetas">${etiquetas.join("")}</div>`;
}

// Genera el bloque de precio (tachando el precio normal si hay oferta vigente)
function crearPrecioTarjeta(p) {
  if (tieneOferta(p)) {
    return `
      <div class="tarjeta-precios">
        <span class="tarjeta-precio-anterior">${formatearPrecio(p.precio)}</span>
        <span class="tarjeta-precio tarjeta-precio-oferta">${formatearPrecio(p.precioOferta)}</span>
      </div>`;
  }
  return `<div class="tarjeta-precios"><span class="tarjeta-precio">${formatearPrecio(p.precio)}</span></div>`;
}

// Genera el HTML de una tarjeta de producto
function crearTarjeta(p) {
  const claseAgotado = esAgotado(p) ? " agotado" : "";
  const formatoHtml = p.formato ? `<span class="tarjeta-formato">${escaparHTML(p.formato)}</span>` : "";

  return `
    <article class="tarjeta${claseAgotado}" data-id="${escaparHTML(p.id)}">
      <div class="tarjeta-imagen">
        <img src="${escaparHTML(p.imagen)}" alt="${escaparHTML(p.nombre)} de ${escaparHTML(p.marca)}" loading="lazy">
        ${crearEtiquetasTarjeta(p)}
      </div>
      <div class="tarjeta-info">
        <span class="tarjeta-marca">${escaparHTML(p.marca)}</span>
        <h3 class="tarjeta-nombre">${escaparHTML(p.nombre)}</h3>
        ${formatoHtml}
        <p class="tarjeta-notas">${escaparHTML(p.notas)}</p>
        ${crearPrecioTarjeta(p)}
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

// =====================================================================
// Carrito en memoria (se pierde al recargar la página)
// =====================================================================

// Agrega un producto disponible; si ya existe, suma 1 a su cantidad
function agregarAlCarrito(id) {
  const idTexto = String(id);
  const producto = obtenerProducto(idTexto);
  if (!producto || esAgotado(producto)) return;

  const item = carrito.find((i) => i.id === idTexto);
  if (item) {
    item.cantidad++;
  } else {
    carrito.push({ id: idTexto, cantidad: 1 });
  }
  renderizarCarrito();
}

// Cambia la cantidad de un ítem (+1 o -1); si llega a 0 se elimina
function cambiarCantidad(id, delta) {
  const idTexto = String(id);
  const item = carrito.find((i) => i.id === idTexto);
  if (!item) return;
  item.cantidad += delta;
  if (item.cantidad <= 0) {
    eliminarDelCarrito(idTexto);
    return;
  }
  renderizarCarrito();
}

// Elimina un ítem del carrito
function eliminarDelCarrito(id) {
  const idTexto = String(id);
  carrito = carrito.filter((i) => i.id !== idTexto);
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
    const id = tarjeta.dataset.id;
    const contenedor = tarjeta.querySelector(".tarjeta-accion");
    if (contenedor) {
      contenedor.innerHTML = crearControlTarjeta(id);
    }
  });
}

// Pinta el panel, el contador, el total, el botón de confirmar y las tarjetas
function renderizarCarrito() {
  const cantidadTotal = carrito.reduce((suma, i) => suma + i.cantidad, 0);
  const total = carrito.reduce((suma, i) => {
    const p = obtenerProducto(i.id);
    return p ? suma + obtenerPrecioFinal(p) * i.cantidad : suma;
  }, 0);

  contadorCarrito.textContent = cantidadTotal;
  totalCarrito.textContent = formatearPrecio(total);
  btnConfirmar.disabled = carrito.length === 0;
  // Mantiene sincronizadas las tarjetas visibles aunque el cambio venga del panel lateral
  sincronizarTarjetas();

  if (carrito.length === 0) {
    contenedorItems.innerHTML = `<p class="carrito-vacio">Tu carrito está vacío 🌸<br>Agrega tu perfume favorito.</p>`;
    return;
  }

  contenedorItems.innerHTML = carrito
    .map((i) => {
      const p = obtenerProducto(i.id);
      if (!p) return "";
      const precioUnitario = obtenerPrecioFinal(p);
      const subtitulo = [p.marca, p.formato].filter(Boolean).join(" · ");
      const precioUnitarioHtml = tieneOferta(p)
        ? `<span class="carrito-precio"><s class="tarjeta-precio-anterior">${formatearPrecio(p.precio)}</s> <span class="tarjeta-precio-oferta">${formatearPrecio(precioUnitario)}</span> c/u</span>`
        : `<span class="carrito-precio">${formatearPrecio(precioUnitario)} c/u</span>`;

      return `
        <div class="carrito-item" data-id="${escaparHTML(p.id)}">
          <img src="${escaparHTML(p.imagen)}" alt="${escaparHTML(p.nombre)}">
          <div class="carrito-item-info">
            <strong>${escaparHTML(p.nombre)}</strong>
            <span class="carrito-item-marca">${escaparHTML(subtitulo)}</span>
            ${precioUnitarioHtml}
            <div class="carrito-cantidad">
              <button type="button" data-accion="restar" aria-label="Restar uno">−</button>
              <span>${i.cantidad}</span>
              <button type="button" data-accion="sumar" aria-label="Sumar uno">+</button>
            </div>
            <span class="carrito-subtotal">Subtotal: ${formatearPrecio(precioUnitario * i.cantidad)}</span>
          </div>
          <button type="button" class="carrito-eliminar" data-accion="eliminar" aria-label="Eliminar ${escaparHTML(p.nombre)}">🗑</button>
        </div>`;
    })
    .join("");
}

// =====================================================================
// Checkout a WhatsApp
// =====================================================================

// Arma el texto del pedido con saludo, detalle de cada perfume (con formato y precio vigente) y total en CLP
function construirMensajeWhatsapp() {
  const lineas = carrito
    .map((i) => {
      const p = obtenerProducto(i.id);
      if (!p) return null;
      const precioUnitario = obtenerPrecioFinal(p);
      const detalleFormato = p.formato ? ` (${p.formato})` : "";
      return `• ${i.cantidad} x ${p.nombre}${detalleFormato} - ${formatearPrecio(precioUnitario * i.cantidad)}`;
    })
    .filter(Boolean);

  const total = carrito.reduce((suma, i) => {
    const p = obtenerProducto(i.id);
    return p ? suma + obtenerPrecioFinal(p) * i.cantidad : suma;
  }, 0);

  return `${CONFIG.mensajeSaludo}\n\n${lineas.join("\n")}\n\n*Total: ${formatearPrecio(total)}*`;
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

// Controles de las tarjetas: agregar, sumar (+) y restar (-) en línea
grilla.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton || boton.disabled) return;
  const id = boton.closest(".tarjeta").dataset.id;
  const accion = boton.dataset.accion;

  if (accion === "agregar") agregarAlCarrito(id);
  else if (accion === "sumar") cambiarCantidad(id, 1);
  else if (accion === "restar") cambiarCantidad(id, -1);
});

// Botones +, - y eliminar dentro del panel
contenedorItems.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton) return;
  const id = boton.closest(".carrito-item").dataset.id;
  const accion = boton.dataset.accion;
  if (accion === "sumar") cambiarCantidad(id, 1);
  else if (accion === "restar") cambiarCantidad(id, -1);
  else if (accion === "eliminar") eliminarDelCarrito(id);
});

// Abrir/cerrar el panel (botón flotante alterna; también cierra la X y el fondo)
btnCarrito.addEventListener("click", () => mostrarPanel(panelCarrito.hidden));
btnCerrarCarrito.addEventListener("click", () => mostrarPanel(false));
overlay.addEventListener("click", () => mostrarPanel(false));

// Confirmar pedido por WhatsApp
btnConfirmar.addEventListener("click", () => {
  if (carrito.length === 0) return;
  const texto = encodeURIComponent(construirMensajeWhatsapp());
  const url = `https://wa.me/${CONFIG.telefonoWhatsapp}?text=${texto}`;
  window.open(url, "_blank", "noopener");
});

// ===== Inicio =====
cargarCatalogo();
