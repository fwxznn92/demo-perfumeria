# Plan del Proyecto: Catálogo Web de Perfumería (Plantilla Reutilizable)

## Objetivo
Construir un catálogo web mobile-first para una perfumería demo ("Aroma Austral") que permita buscar productos, filtrar por categoría, armar un carrito y enviar el pedido formateado directo a WhatsApp. Debe ser fácil de clonar para futuros clientes cambiando solo los archivos de datos.

## Stack Tecnológico
- HTML5 semántico
- CSS3 puro (diseño mobile-first, sin frameworks externos)
- JavaScript Vanilla (ES6+, sin dependencias, listo para deploy estático en Vercel/Netlify)

## Arquitectura de Archivos (Separación de Datos y Vista)
- `PLAN.md`: Documento de control y estado de fases.
- `config.js`: Objeto de configuración única del negocio (`nombreTienda`, `telefonoWhatsapp`, `moneda`, `mensajeSaludo`).
- `productos.js`: Base de datos en memoria (arreglo de objetos; cada perfume tiene `id`, `nombre`, `marca`, `ml`, `categoria`, `notas`, `precio`, `imagen`).
- `index.html`: Estructura principal (header, buscador, botones de categoría, contenedor vacío de productos, botón flotante del carrito y panel lateral/modal del carrito).
- `styles.css`: Estilos visuales elegantes (paleta crema/marfil, negro carbón y acentos dorados) adaptados primero a pantalla de celular.
- `app.js`: Lógica de renderizado dinámico, filtrado, gestión del carrito y generación del enlace `https://wa.me/`.

## Reglas para los Agentes IA
- Trabajar **una sola fase por vez**, sin adelantarse a las siguientes.
- No instalar librerías externas ni cambiar el stack a React/Tailwind.
- Mantener comentarios claros en español dentro del código.
- Actualizar los checkboxes de este archivo al completar cada fase.

## Fases de Desarrollo
- [x] **Fase 1 (Maqueta y Datos):** Crear `config.js`, `productos.js` (con 8 perfumes variados de ejemplo) y la estructura visual estática en `index.html` y `styles.css` (sin lógica JS todavía).
- [ ] **Fase 2 (Catálogo Dinámico y Filtros):** Crear `app.js` para pintar las tarjetas desde `productos.js` y activar el buscador en tiempo real + filtro por categorías (`Todos`, `Hombre`, `Mujer`, `Unisex`, `Árabes`).
- [ ] **Fase 3 (Carrito en Memoria):** Programar en `app.js` la apertura/cierre del panel del carrito, agregar productos, sumar/restar cantidades, eliminar ítems y calcular el total en CLP.
- [ ] **Fase 4 (Checkout a WhatsApp y Pulido):** Conectar el botón de confirmar pedido para armar el texto resumen con los productos y total, codificarlo con `encodeURIComponent` y abrir WhatsApp usando los datos de `config.js`.
