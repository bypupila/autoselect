# Mejora guiada por analítica: primer uso y conversión

## Status

Implemented — v1.1.3 publicada para revisión; backend en producción

## Problem

La telemetría de la versión 1.1.2 confirma uso recurrente de la función principal, pero concentrado en una sola instalación. No hay señal reciente suficiente para medir el recorrido completo desde instalación y primer uso hasta paywall, checkout, pago y activación. La configuración visible de GA4 también puede quedar desactualizada respecto del backend server-side.

## Desired Behavior

La extensión debe hacer más evidente el valor de las funciones Pro en el momento adecuado, conducir al usuario hacia un checkout trazable cuando corresponda y registrar de forma confiable los hitos del embudo sin enviar contenido copiado ni secretos.

## Evidence

- 173 copias exitosas y 41 sesiones recientes de uso.
- 1 instalación activa en los últimos 7 días; 2 instalaciones identificables de la versión 1.1.2.
- 0 compras atribuibles y solo 2 checkouts de QA expirados en Polar.
- Sin eventos recientes de `page_view`, `paywall_shown`, `checkout_opened` o `purchase`.
- El paquete público coincide con el workspace salvo por el Measurement ID visible en `background.js`.
- El smoke test de producción confirmó inserción idempotente: el primer `event_id` se guarda y el reintento devuelve `inserted:false`.

## Resolved Language

- **Uso básico:** copia automática de texto y funciones gratuitas que el usuario puede utilizar sin activar Pro.
- **Funciones Pro:** capacidades premium (PDF avanzado, filtros, selección múltiple, personalización y límites ampliados).
- **Embudo:** instalación → primer uso → exposición de valor/limitación → checkout → pago → activación.

## Decisions

- Priorizar mejoras que aumenten señal y conversión del embudo antes de experimentar con precios o campañas.
- Mantener Polar como fuente de verdad de pagos y el backend como único emisor de eventos hacia GA4.
- Excluir cualquier envío de texto copiado, contenido de PDF, claves de licencia o secretos.
- Presentar Pro de forma contextual al intentar una función bloqueada y mantener un CTA persistente, discreto y no intrusivo en popup/options.
- Tratar Lifetime como CTA principal; dejar el trial como alternativa secundaria.
- Gestionar el Measurement ID de GA4 desde el backend y mostrarlo como información no editable en la extensión.

## Constraints

- Debe seguir funcionando si el backend está temporalmente caído.
- No crear checkouts al cargar Options; solo después de una acción explícita.
- Mantener la extensión compatible con Manifest V3 y con el paquete actual de Chrome Web Store.
- Verificar responsive, accesibilidad básica y estados de error de la UI de Options/paywall.

## Open Questions

Ninguna decisión bloqueante identificada. El grill fue confirmado y el PRD quedó redactado localmente.

## Release amendment (11-09-2026)

El alcance se amplió explícitamente para publicar. Se desplegó el backend actualizado en Vercel, se aplicó la migración de `event_id` en Neon y se cargó `dist/autoselect-pro-1.1.3.zip` en Chrome Web Store. La versión quedó enviada a revisión con publicación automática activada; la publicación pública final depende del proceso de revisión de Google.

## PRD

Ver [docs/prd/analytics-led-product-improvement.md](../prd/analytics-led-product-improvement.md).
