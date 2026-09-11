# Analytics (GA4) en AutoSelect Pro (MV3)

La extensión envía eventos de producto al endpoint propio `/api/event`. El backend puede reenviarlos a Google Analytics 4 mediante Measurement Protocol.

## Configuración segura

1. En GA4, crear o confirmar el flujo web y su `Measurement ID` (`G-Z6Q3WCZNKZ` para AutoSelect Pro).
2. Crear un `API Secret` en Admin > Data Streams > Measurement Protocol.
3. Guardar `GA4_MEASUREMENT_ID` y `GA4_API_SECRET` únicamente en el entorno del backend.
4. Mantener `GA4_DEBUG=false` después de validar los eventos.
5. Configurar `ALLOWED_EXTENSION_ORIGINS` con el origen publicado de la extensión.

Options muestra únicamente un estado informativo de analytics; el Measurement ID y el API Secret viven en el backend y no se empaquetan en Chrome Web Store.

No se instala el snippet `gtag.js` mostrado por GA4 en la extensión ni en las páginas legales del backend. Ese snippet es para etiquetado directo de un sitio web; AutoSelect Pro usa el flujo server-side `/api/event` → Measurement Protocol. Por eso GA4 puede mostrar “Todavía no se han recibido datos de tu sitio web” aunque la configuración del flujo y del backend sea válida.

Estado de producción (11-09-2026): propiedad `550780284`, flujo `15466622608`, Measurement ID `G-Z6Q3WCZNKZ` y API Secret configurado como variable sensible `GA4_API_SECRET` en Vercel. El backend mantiene Neon como fuente canónica y reenvía a GA4 de forma server-side.

Smoke test de publicación (11-09-2026): `/api/event` respondió `inserted:true` para el primer envío y `inserted:false` para el reintento con el mismo `event_id`, confirmando deduplicación en producción.

## Eventos enviados

- `page_view` desde popup, options y PDF viewer.
- `install` al instalar o actualizar la extensión y `first_run` en la primera instalación.
- `copy_attempted`, `copy_success` y `copy_failed` con contexto (`web` o `pdf`), disparador, método, motivo y rango de longitud, nunca el texto copiado; `first_copy` se emite una sola vez cuando el backend acepta el primer uso.
- `feature_attempted`, `feature_used`, `pdf_opened`, `pdf_loaded`, `pdf_no_text`, `pdf_load_failed` y `pdf_render_failed` para entender adopción y errores sin enviar nombres de archivo ni contenido.
- `paywall_shown`, `paywall_cta_clicked`, `quota_limit_reached`, `trial_started` y `trial_start_failed`.
- `checkout_opened`, `checkout_created` y `checkout_failed`.
- `purchase` (pago real), `refund` y `checkout_expired` desde el webhook firmado de Polar; Polar sigue siendo la fuente de verdad de ingresos.
- `activation_attempted`, `activation_succeeded` y `activation_failed`.

Cada evento usa un `event_id` idempotente y un identificador opaco de instalación como `client_id`. Si el backend no responde, la extensión conserva hasta 200 eventos en una cola local y los reintenta cuando vuelve a tener conectividad. No se envían textos copiados, contenido de PDF, nombres de archivo, license keys ni emails de marketing. La atribución de checkout se guarda además en Polar mediante `metadata` y `external_customer_id`, con el mismo identificador anónimo y el producto canónico.

La fuente canónica para uso de producto es `license_events` en Neon, filtrando por `event_type`, `extension_version`, contexto y sesión. Las consultas canónicas excluyen IDs de QA con prefijo `codex_qa`. GA4 es una capa de análisis agregada y puede tener una demora o una entrega incompleta; la tabla conserva el evento aunque el reenvío a GA4 falle. `scripts/backend/analytics-queries.sql` contiene consultas reproducibles para uso, embudo y retención.

El contador visible de popup y Options ahora se llama “Copias exitosas” y se incrementa después de una escritura de portapapeles confirmada. Sigue siendo un contador local de la instalación; no debe usarse como total global.

Measurement Protocol es una capa complementaria de medición; antes de usar los datos para decisiones de negocio, validar los payloads con el endpoint de validación de GA4 y revisar DebugView/Realtime.

Los eventos de pago no se deducen de clicks ni de páginas de retorno: la fuente de verdad es `order.paid` de Polar. El webhook se deduplica por recurso y solo acepta productos canónicos de AutoSelect.
