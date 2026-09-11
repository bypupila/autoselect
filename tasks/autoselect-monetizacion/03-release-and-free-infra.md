# Tarea 03 — Release y proveedor sin coste oculto

## Alcance

- Mantener el backend como servicio Node portable con healthcheck.
- El backend ya está desplegado en el proyecto Vercel existente y funciona en `https://autoselect-pro.vercel.app`; revisar el plan del equipo antes de escalar uso comercial.
- Elegir solo un proveedor free tier que no facture automáticamente al superar el límite; si requiere conexión OAuth, dominio o secreto del usuario, detenerse antes de crear recursos y pedir esa conexión.
- Configurar `PUBLIC_BASE_URL=https://autoselect-pro.vercel.app`, las dos procedencias de extensión durante QA y solo la procedencia publicada para producción.
- Mantener `POLAR_WEBHOOK_SECRET` como secreto de servidor; el endpoint `/api/polar/webhook` ya está registrado y activo en `AutoSelect Pro — BY PUPILA`.

## Verificación

- Respuesta HTTPS 200 en `/health`, `/privacy`, `/terms`.
- Ejecutar un checkout real controlado de bajo riesgo y confirmar que el producto y beneficio pertenecen al catálogo canónico.
- Validar la extensión cargada/desempaquetada antes de subir un nuevo paquete a Chrome Web Store.
- Confirmar en Polar una entrega `order.paid` y en la base de datos un único `purchase_succeeded` para el mismo pedido cuando se ejecute la primera compra real.
