# Discovery — monetización y analítica de AutoSelect Pro

Fecha de auditoría: 2026-08-06 (America/Argentina/Buenos_Aires)

## Tema activo

Restaurar la medición confiable y el embudo de pago de la extensión AutoSelect Pro, usando Polar para checkout/licencias y GA4/telemetría propia para atribución y conversión.

## Estado actual comprobado

### Fuente: código del repositorio

- La extensión es MV3, versión `1.1.2`, con `background.js` como service worker.
- El flujo comercial ofrece Early Bird lifetime USD 14.99, Lifetime USD 19.99 y Anual USD 12/año.
- El código contiene eventos `page_view`, `paywall_shown`, `trial_started`, activación/cupones y cambios de licencia, pero no registra de forma explícita `checkout_opened`, `checkout_started`, `purchase_succeeded` ni una atribución de checkout a instalación.
- `onInstalled` inicializa estado y abre el selector de idioma, pero no emite `install`/`first_run`; tampoco se emite un evento de copia exitosa, por lo que el funnel de uso no puede calcular instalación→activación.
- GA4 está implementado por Measurement Protocol. La propiedad dedicada `AutoSelect Pro — Extension` (ID `550780284`) ya tiene el flujo web `autoselect-pro.vercel.app` (stream `15466622608`) con Measurement ID `G-Z6Q3WCZNKZ`; el API Secret fue creado con consentimiento y está configurado únicamente como variable sensible de producción en Vercel.
- El API Secret se guarda en `chrome.storage.local` desde la página de opciones. Es una credencial extraíble del cliente y no debe ser la arquitectura definitiva.
- El backend está desplegado en el proyecto Vercel existente y responde en `https://autoselect-pro.vercel.app`. `autoselect.bypupila.com` sigue apuntando al Railway anterior hasta corregir su DNS.
- La fecha Early Bird configurada es `2026-06-15T03:00:00.000Z`, ya vencida al momento de esta auditoría.
- El adaptador Vercel está versionado en `scripts/backend/vercel.json`; el proyecto `autoselect-pro` ya tiene un despliegue de producción activo.

### Fuente: endpoint público del backend

- `GET https://autoselect-pro.vercel.app/health`, `/privacy` y `/terms` devuelven HTTP 200.
- `POST /api/checkout-session` crea una sesión Polar real con el producto canónico sin ejecutar un cobro.
- `POST /api/polar/webhook` responde 403 a un payload sin firma, confirmando que la verificación está activa.
- El dominio personalizado aún devuelve 404 de Railway hasta cambiar su DNS a Vercel.

### Fuente: Polar, organización actual `AutoSelect Pro — BY PUPILA`

- La organización fuente de verdad es `53ce1e6a-b45b-4353-bae0-12a06500b087`, slug `autoselect-pro-by-pupila`.
- La API autenticada devuelve exactamente tres productos AutoSelect activos, todos con beneficio `license_keys`: Early Bird `77f8ec01-86cd-4c6b-b2f1-6a7306252db1`, Lifetime `d12180a1-e25a-40de-b707-d45a947ca517` y Anual `898d96cc-edfe-4aad-91c4-e2c5f2eaa6f3`.
- Los beneficios actuales son, respectivamente, `0ae87cbd-8454-431c-af0f-81d86deb20ba`, `40b22dff-b6cb-4d52-9742-661dec6d01f0` y `258f8e9d-9797-4f00-b078-4dc7fdfe3673`.
- El audit histórico de checkouts de la organización anterior `BY PUPILA` (`bea08701-be9d-4943-9fa3-68069d7995ac`) se conserva como evidencia separada; no debe mezclarse con los ingresos ni el catálogo de la organización actual.
- Los precios actuales permanecen en USD 14.99, USD 19.99 y USD 12/año; Polar es la fuente de verdad para pagos y licencias.

### Fuente: Chrome / consola Web Store

- La sesión de Chrome tiene abierta la consola de desarrollador de la extensión y una instalación local de AutoSelect Pro.
- La superficie de Chrome Web Store es una galería protegida y no permite lectura DOM/screenshot automatizada en esta sesión. No se inventan cifras de instalaciones, usuarios, rating o retención; esos datos siguen abiertos y deben verificarse manualmente en la pestaña Analytics/Stats del Developer Console.

## Evidencia y riesgos principales

1. **Bloqueador P0 resuelto:** el backend funciona en Vercel; queda pendiente únicamente el DNS del dominio personalizado.
2. **Bloqueador P0 resuelto:** el Measurement ID y API Secret de GA4 están configurados server-side en Vercel; falta observar eventos reales en DebugView/Realtime después de que usuarios activen la extensión.
3. **Bloqueador P0:** 112 intentos de checkout de AutoSelect expiraron; no existe conversión de pago atribuible.
4. **Riesgo P0:** productos duplicados y tres productos sin beneficio `license_keys` pueden producir compras que no se puedan activar.
5. **Riesgo P1:** la checkout se abre desde enlaces estáticos/dinámicos sin `install_id`, `client_reference_id`, UTM o metadata de campaña; Polar no puede atribuir el pago a instalación, versión o pantalla.
6. **Riesgo P1 mitigado:** el backend envía el `install_id` opaco como `client_id` y el API Secret ya no se empaqueta ni se almacena en la extensión; revisar periódicamente retención, consentimiento y calidad de señal.
7. **Riesgo P1:** la oferta Early Bird está vencida desde el 15 de junio de 2026, pero sigue existiendo en Polar y en el código histórico.
8. **Riesgo P1:** no hay una cola/reintento de eventos; los fallos se ignoran silenciosamente, por lo que una cifra cero no distingue ausencia de uso de fallo de infraestructura.
9. **Riesgo P1 de publicación:** `manifest.json` solicita `<all_urls>`, `scripting` y scripts en todos los frames; debe justificarse y minimizarse antes de una actualización del Web Store.

## Banco completo de preguntas y decisiones

### High

| ID | Pregunta | Impacto | Dependencias | Recomendación | Estado |
|---|---|---|---|---|---|
| H1 | ¿Se autoriza corregir cuentas externas (Railway, Polar y GA4), archivar duplicados y publicar una nueva versión de la extensión? | Define si podemos ejecutar remediación o solo entregar plan. | Todas las demás decisiones. | Autorizar por etapas, con confirmación antes de cada acción irreversible y sin borrar productos históricos. | autorizada; remediación aplicada |
| H2 | ¿Cuáles son los productos canónicos de AutoSelect en Polar? | Define checkout, licencia y soporte. | H3, M2. | Mantener únicamente los tres IDs con `license_keys`; archivar los tres duplicados sin beneficios después de confirmar que no tienen ventas. | resuelta; tres activos canónicos y tres duplicados archivados |
| H3 | ¿Debe mantenerse el modelo Early Bird + Lifetime + Anual? | Cambia precios, copy y estructura de checkout. | H2, M1, M3. | Mantener Lifetime USD 19.99 y Anual USD 12/año; retirar Early Bird vencido o relanzarlo con límite y fecha futura explícitos, nunca dejar una oferta expirada visible. | decidido; Early Bird vencido, Lifetime y Annual activos |
| H4 | ¿Qué cuenta/proyecto será la fuente de verdad para el backend publicado y quién puede desplegarlo? | Sin runtime estable no hay pago ni analítica confiable. | M4, M5. | Usar el proyecto Vercel existente `autoselect-pro` y mantener el dominio Vercel como fallback hasta corregir DNS. | resuelta; producción activa en Vercel |
| H5 | ¿GA4 debe medir solo producto agregado o también marketing/atribución? | Define consentimiento, eventos y retención. | M2, M4. | Producto agregado sin contenido copiado, sin emails y con `non_personalized_ads`; separar GA4 de la telemetría operativa propia. | decidido; proxy server-side listo y API Secret protegido en Vercel |
| H6 | ¿Cómo se atribuirá una compra a una instalación y campaña? | Determina si podemos optimizar conversión real. | H2, H3, M1. | Crear checkout server-side con referencia opaca por instalación, versión, plan y campaña; confirmar la compra con webhook/licencia, no con una pantalla de retorno. | resuelta; checkout y webhook firmado activos |

### Medium

| ID | Pregunta | Impacto | Dependencias | Recomendación | Estado |
|---|---|---|---|---|---|
| M1 | ¿Qué embudo se quiere optimizar primero: instalación→primer uso, paywall→checkout o checkout→activación? | Prioriza trabajo y experimento. | H3, M2. | Primera prioridad: paywall→checkout→activación, porque hoy hay 112 abandonos y cero pagos. | inferida |
| M2 | ¿Qué eventos mínimos deben ser fuente de verdad? | Evita dashboards incompletos o duplicados. | H5, H6. | `install`, `first_run`, `first_copy`, `paywall_shown`, `trial_started`, `checkout_opened`, `checkout_created`, `checkout_expired`, `purchase_succeeded`, `activation_attempted`, `activation_succeeded`, `activation_failed`, `license_revoked`. | instrumentación y webhook de producción activos |
| M3 | ¿Qué experiencia de pago se desea en la extensión? | Cambia CTA, fricción y soporte. | H3, H6. | Un CTA por plan, checkout HTTPS válido, retorno claro a “Activar licencia”, instrucciones y estado de activación; no mostrar botones deshabilitados sin explicación. | recomendada |
| M4 | ¿Dónde se guardará la telemetría operativa y qué SLA tendrá? | Define confiabilidad y costos. | H4, M2. | Neon para eventos operativos mínimos, GA4 solo para producto agregado, reintento con backoff y healthcheck monitorizado. | recomendada |
| M5 | ¿Cómo se validará el despliegue antes de publicar? | Evita repetir 404 en producción. | H4. | Smoke tests para `/health`, `/api/checkout-links`, `/privacy`, `/terms`, licencia inválida y checkout; probar sandbox antes de producción. | recomendada |
| M6 | ¿Qué métricas de Chrome Web Store están disponibles? | Define adquisición y retención. | Acceso manual al Developer Console. | Registrar semanalmente instalaciones, usuarios activos, desinstalaciones, rating, países y versión; no mezclar con GA4. | bloqueada por superficie protegida |
| M7 | ¿Se conservará el cupón `Think2026`/promoción actual? | Puede regalar acceso ilimitado y contaminar conversión. | H3, M4. | Desactivarlo por defecto y crear experimentos con códigos únicos, límite y fecha de vencimiento. | decidido; desactivado por defecto |
| M8 | ¿Qué datos deben figurar en la ficha de Chrome Web Store y política de privacidad? | Impacta aprobación y confianza. | H5, M2. | Alinear declaración de datos con email/licencia/identificador de instalación/eventos técnicos; no declarar contenido de portapapeles como enviado. | recomendada |

### Low

| ID | Pregunta | Impacto | Dependencias | Recomendación | Estado |
|---|---|---|---|---|---|
| L1 | ¿Qué copy y orden de precios se muestra? | Afecta CTR y claridad. | H3, M3. | Lifetime como ancla de valor, Anual como alternativa para equipos, precio y beneficio en la misma línea. | pendiente |
| L2 | ¿Qué idioma debe ser predeterminado en la ficha y checkout? | Afecta conversión regional. | M3, M6. | Mantener inglés como fallback técnico y español en UI/landing; medir `ui_language` como dimensión. | inferida desde código |
| L3 | ¿Qué estados vacíos y errores se muestran? | Afecta recuperación. | H4, M3. | Mostrar “servicio temporalmente no disponible” con reintento y soporte, nunca un CTA silenciosamente deshabilitado. | recomendada |

### Future / roadmap

| ID | Tema futuro | Motivo de postergación | Dependencias |
|---|---|---|---|
| F1 | Experimentos A/B de precio, trial y copy | Primero se necesita instrumentación real. | H4-H6, M1-M5 |
| F2 | Web de adquisición con SEO, tutoriales y comparativas | No conviene enviar tráfico a un checkout roto. | H4, H6 |
| F3 | Recuperación de checkouts expirados y email opt-in | Requiere eventos y consentimiento confiables. | H5, M2, M7 |
| F4 | Programa de afiliados/referrals | Requiere atribución y conciliación de pagos. | H6, M2 |
| F5 | Activación automática post-pago mediante webhook | Reduce fricción de license key; el webhook actual registra y concilia, pero aún requiere que la extensión reciba/introduzca la clave. | H2, H4, M5 |
| F6 | Dashboard interno unificado Chrome Web Store + Polar + GA4 | Evita reportes manuales. | M4, M6 |
| F7 | Portafolio de más extensiones bajo la organización BY PUPILA | Es una expansión, no una solución al funnel roto actual. | F1-F6 |

## Criterio de verdad para las métricas

- **Ingresos y pagos:** Polar (órdenes pagadas y payouts), no GA4.
- **Checkout:** Polar (creado/expirado/sucedido) más referencia opaca de instalación.
- **Activación:** backend + licencia validada contra Polar.
- **Uso del producto:** telemetría propia agregada y/o GA4, con eventos deduplicados.
- **Adquisición/retención de la tienda:** Chrome Web Store Developer Console.
- No se debe presentar una cifra como conversión si proviene de `page_view`, `Checkout Created` o un evento de sistema.

## Restricciones de integración verificadas en documentación oficial

- GA4 describe Measurement Protocol como complemento de tagging automático, no como sustituto universal; los eventos enviados a `/debug/mp/collect` no aparecen en informes. La implementación valida payloads antes de publicar y envía producción únicamente a `/mp/collect`, con un API Secret válido y protegido server-side.
- Polar permite metadata, `external_customer_id` y `success_url` en Checkout Sessions. Eso permite atribuir de forma opaca instalación, plan, versión y campaña sin poner credenciales en la extensión.
- Polar entrega beneficios `license_keys` a compradores de productos/tier activos. Los productos sin ese beneficio no son equivalentes aunque tengan el mismo nombre/precio.
- Polar expone eventos `checkout.expired`, `subscription.*` y cambios de cliente para automatizar recuperación, revocación y conciliación; el backend ya incluye un handler firmado y deduplicado, pero debe conectarse al endpoint público antes de construir un dashboard de conversión.
- Chrome Web Store exige disclosure prominente, consentimiento informado cuando se maneja user data, política de privacidad y permisos mínimos; GA4 y telemetría no deben enviar contenido copiado, PDFs ni URLs innecesarias.

## Próximo punto de decisión

H1 ya fue autorizado y la remediación de código/Polar quedó aplicada. El backend, el webhook y GA4 ya están activos en el proyecto Vercel existente. Falta, si se desea conservar el dominio personalizado, actualizar el DNS y observar tráfico real en GA4.

## Estado después de la ejecución

- Polar conserva tres productos activos —Early Bird, Lifetime y Annual— y cada uno tiene un beneficio `license_keys`. Los tres duplicados sin beneficios fueron archivados mediante la API de productos; no tenían checkouts asociados.
- El script de productos ahora selecciona solo productos activos con `metadata.app=autoselect_pro`, rechaza duplicados activos y adjunta el beneficio antes de considerar una operación exitosa.
- `POST /api/checkout-session` crea sesiones bajo demanda con producto canónico, `metadata`, `external_customer_id`, `success_url` y `return_url`. `GET /api/checkout-links` ya no crea tres checkouts al cargar Options.
- El API Secret de GA4 fue retirado del bundle y del almacenamiento de la extensión. Los eventos se persisten en el backend y solo se reenvían a GA4 cuando `GA4_API_SECRET` existe en el entorno del backend.
- Se generó el paquete [dist/autoselect-pro-1.1.2.zip](/Users/bypupila/.gemini/antigravity/scratch/autoselect-pro/dist/autoselect-pro-1.1.2.zip). La URL de producción operativa es `https://autoselect-pro.vercel.app`; el DNS personalizado continúa pendiente.
