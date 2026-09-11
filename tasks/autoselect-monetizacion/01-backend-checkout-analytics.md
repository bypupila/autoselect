# Tarea 01 — Backend: checkout trazable y GA4 server-side

## Alcance

- Exponer `POST /api/checkout-session` con validación de plan, instalación, origen y URLs.
- Usar únicamente los tres productos Polar activos con beneficios de licencia.
- Pasar a Polar `metadata`, `external_customer_id`, `success_url` y `return_url`.
- Hacer que `GET /api/checkout-links` solo devuelva enlaces estáticos configurados y no cree sesiones como efecto colateral.
- Añadir envío opcional de eventos al Measurement Protocol desde el backend, sin registrar datos copiados.
- Recibir webhook firmado de Polar para distinguir `order.paid`, abandono y reembolsos; deduplicar por recurso antes de enviar a GA4.
- Documentar variables `GA4_MEASUREMENT_ID`, `GA4_API_SECRET`, `PUBLIC_BASE_URL` y `ALLOWED_EXTENSION_ORIGINS`.

## Verificación

- `curl /health` con Neon disponible.
- Crear una sesión de prueba en Polar solo cuando el backend de producción esté listo; no generar sesiones de prueba durante cada carga de opciones.
- Validar el payload con el endpoint de validación de GA4 antes de activar reporting (completado: HTTP 200 y sin mensajes de validación).
- Configurar `POLAR_WEBHOOK_SECRET` solo después de publicar el endpoint HTTPS y comprobar una entrega de prueba.
