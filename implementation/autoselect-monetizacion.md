# Contrato de implementación: monetización medible de AutoSelect Pro

## Resultado comprometido

Convertir el flujo actual en un embudo verificable:

`instalación → activación → uso → paywall → checkout Polar → pago → licencia → activación`

La extensión no debe guardar secretos de GA4 ni crear checkouts huérfanos. Cada checkout debe quedar asociado a una instalación anónima y a un plan activo.

## Decisiones confirmadas

- Polar utiliza la organización especial `AutoSelect Pro — BY PUPILA` (slug `autoselect-pro-by-pupila`, ID `53ce1e6a-b45b-4353-bae0-12a06500b087`). Los tres productos visibles tienen `app=autoselect_pro`, sus precios correctos y un beneficio `license_keys`.
- El backend y la extensión apuntan a los tres IDs de esa organización; no se mezclan con los productos históricos de `BY PUPILA`.
- Se conservan los precios actuales: Early Bird USD 14.99 (ya finalizado), Lifetime USD 19.99 y Annual USD 12/año.
- GA4 se enviará desde el backend mediante Measurement Protocol. El secreto queda únicamente en el proveedor de backend; la extensión solo conserva el Measurement ID opcional para compatibilidad.
- El backend dejará de generar tres checkouts al consultar `GET /api/checkout-links`. Se añade `POST /api/checkout-session`, que genera una sesión bajo demanda con producto, plan, instalación, fuente y URLs de retorno.
- Se añade `/api/polar/webhook` con verificación de firma Polar y deduplicación para `order.paid`, reembolsos, checkouts expirados y cambios de licencia/suscripción.
- Railway no se usará como “free” permanente: su página oficial indica un trial de 30 días y luego USD 1/mes. El backend quedó desplegado en el proyecto Vercel existente como solución operativa; si el plan no permite uso comercial, debe migrarse a un proveedor con términos comerciales compatibles antes de escalar tráfico.

## Criterios de aceptación

1. Solo los tres IDs canónicos de Polar aparecen en el código y en las sesiones nuevas.
2. Una sesión creada desde la extensión contiene `metadata`, `external_customer_id`, `success_url` y `return_url` seguros.
3. El backend responde `/health`, `/privacy`, `/terms` y `/api/checkout-session` con variables de producción configuradas.
4. La extensión registra `install`, `copy_success`, `checkout_opened`, `checkout_created`, `checkout_failed`, `activation_succeeded` y `activation_failed` sin enviar texto copiado ni secretos; el backend registra el pago real desde el webhook firmado de Polar.
5. GA4 no recibe eventos duplicados por envío directo del cliente y del backend.
6. Annual permanece visible después de finalizar Early Bird; solo se oculta la promoción vencida.
7. La activación se valida contra la organización y beneficios permitidos de Polar.

## Fuera de alcance en esta iteración

- Crear una organización Polar nueva sin un nombre/propietario confirmado.
- Reactivar Early Bird después de su fecha de cierre.
- Migrar la base de datos de Neon o crear una base nueva con cobro.
- Comprar dominios, contratar planes pagos o enviar campañas sin consentimiento.
