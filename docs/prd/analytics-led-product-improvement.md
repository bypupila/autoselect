# PRD — Mejora de conversión y activación guiada por analítica

## Problem Statement

AutoSelect Pro demuestra uso recurrente de su función principal, pero la actividad reciente está concentrada en una sola instalación y no existe una señal confiable de conversión. La extensión registra copias exitosas, aunque el recorrido hacia las funciones Pro, el checkout y la activación tiene poca visibilidad. En el visor PDF, una función bloqueada termina en un aviso temporal sin una acción clara. Además, la interfaz muestra una versión antigua y expone un Measurement ID de GA4 que ya no debería configurarse desde cada instalación.

## Solution

Mejorar el recorrido de conversión sin interrumpir el uso gratuito:

1. Mostrar un paywall contextual reutilizable cuando el usuario intente una función Pro bloqueada, con explicación breve, beneficio y CTA principal hacia Lifetime.
2. Mantener un CTA persistente y discreto en popup y Options; el trial queda como alternativa secundaria.
3. Registrar los hitos del embudo desde los puntos de interacción existentes, con sesión, plan, contexto y versión, sin enviar contenido sensible.
4. Hacer que GA4 sea una configuración gestionada por backend y visible solo como estado informativo en la extensión.
5. Renderizar la versión desde el manifest para eliminar discrepancias entre UI y paquete.
6. Generar un paquete reproducible y verificar que los cambios de extensión están contenidos en el ZIP antes de publicarlo.

## User Stories

1. Como usuario Free, quiero seguir usando la copia automática sin interrupciones innecesarias, para que la oferta Pro no degrade el valor gratuito.
2. Como usuario Free, quiero entender qué beneficio obtengo al desbloquear una función PDF, para decidir si Pro resuelve mi necesidad.
3. Como usuario Free, quiero poder iniciar la compra Lifetime desde el aviso de función bloqueada, para no tener que buscar la sección de licencia.
4. Como usuario Free, quiero ver el trial como alternativa secundaria, para probar funciones Pro si todavía no estoy listo para comprar.
5. Como usuario Free, quiero ver una invitación discreta a Pro en el popup, para descubrir las capacidades premium sin que aparezca un modal intrusivo.
6. Como usuario Free, quiero ver una invitación discreta a Pro en Options, para poder comparar planes cuando estoy configurando la extensión.
7. Como usuario que alcanza el límite diario, quiero recibir un mensaje accionable, para saber por qué se detuvo la copia y cómo continuar.
8. Como usuario Pro, quiero que no aparezcan CTAs de compra que contradigan mi estado activo, para confiar en la información de mi licencia.
9. Como usuario Trial, quiero distinguir claramente el tiempo restante y la compra Lifetime, para elegir el siguiente paso.
10. Como usuario que inicia un checkout, quiero que la sesión se cree solo después de pulsar el CTA, para evitar sesiones huérfanas.
11. Como usuario cuyo checkout no está disponible, quiero recibir un error claro y recuperable, para poder intentarlo de nuevo sin perder la configuración.
12. Como usuario que vuelve de Polar, quiero instrucciones claras para activar mi licencia, para completar el recorrido sin soporte manual.
13. Como usuario, quiero que los PDFs y textos copiados permanezcan locales, para conservar privacidad.
14. Como usuario, quiero que la extensión no me pida configurar GA4, para no enfrentar opciones técnicas innecesarias.
15. Como usuario, quiero que la versión visible coincida con la instalada, para saber qué build estoy utilizando.
16. Como responsable de producto, quiero medir el intento de una función Pro, el CTA, el checkout y la activación, para identificar dónde se pierde el embudo.
17. Como responsable de producto, quiero distinguir eventos de uso real de pruebas QA, para no tomar decisiones con cifras infladas.
18. Como responsable de producto, quiero que el backend sea la única fuente de envío a GA4, para evitar duplicados y secretos en el cliente.
19. Como responsable de producto, quiero que los pagos provengan de Polar y no de eventos de interfaz, para conciliar ingresos correctamente.
20. Como responsable de release, quiero generar un ZIP con una lista de archivos y versión verificables, para no subir accidentalmente un paquete incompleto.

## Implementation Decisions

- Reutilizar los canales existentes `GET_RUNTIME_STATE`, `TRACK_EVENT` y `CREATE_CHECKOUT`; no introducir un sistema paralelo de mensajería.
- Centralizar el contenido del paywall en una vista reutilizable para los bloqueos de modo PDF, filtros, selección múltiple, borrador y límite diario.
- El paywall debe aceptar el contexto y el motivo del bloqueo, emitir un evento de exposición y exponer una acción primaria de checkout Lifetime y una acción secundaria de trial.
- Mantener el checkout server-side bajo demanda. El cliente solo recibe una URL HTTPS validada y no recibe secretos.
- Emitir eventos mínimos y agregados: exposición del paywall, CTA de compra, CTA de trial, checkout abierto/creado/fallido, intento de activación y activación exitosa/fallida. No enviar texto, contenido de PDF, claves ni emails sin consentimiento.
- Mantener a Polar como fuente de verdad de compra, reembolso, expiración y beneficios; no considerar un click o una página de retorno como compra.
- Mantener el Measurement ID fuera de la configuración editable del usuario. El backend conserva el ID y el secreto; la extensión puede mostrar un estado informativo de telemetría.
- Derivar el texto de versión de `chrome.runtime.getManifest().version` en popup y Options. No duplicar el número en HTML.
- Mantener Lifetime como CTA primario y el trial como alternativa secundaria. No cambiar precios ni reactivar Early Bird en esta iteración.
- Conservar el fallback estático solo cuando el backend entregue una URL HTTPS válida y registrar el motivo del fallback.
- Añadir checks reproducibles con Node.js y smoke tests HTTP; no introducir una dependencia de test runner para esta iteración.

## Testing Decisions

- Verificar externamente que el popup y Options rendericen la versión del manifest y que los estados Free, Trial y Pro muestren el CTA correcto.
- Verificar externamente que cada motivo de bloqueo del PDF abra el paywall contextual, que el CTA Lifetime invoque `CREATE_CHECKOUT` y que un backend no disponible muestre un error recuperable.
- Verificar que `TRACK_EVENT` agregue sesión y versión, y que no incluya texto copiado, contenido PDF, email sin consentimiento ni secretos.
- Ejecutar smoke tests contra producción para `/health`, `/api/checkout-links`, páginas legales y webhook inválido; no crear una compra real durante la prueba.
- Ejecutar un check de paquete que compare el ZIP con el conjunto permitido de archivos de extensión, confirme la versión y falle si contiene `.env`, backend, `node_modules` o archivos internos.
- Comparar hashes del ZIP generado con el workspace y documentar cualquier diferencia esperada agregada por Chrome Web Store (`update_url` y metadata interna).
- Ejecutar lint/sintaxis con Node para todos los scripts JavaScript modificados y el servidor backend.

## Out of Scope

- Subir automáticamente una nueva versión a Chrome Web Store.
- Comprar un plan real o ejecutar una transacción financiera.
- Cambiar precios, reactivar Early Bird o lanzar experimentos A/B.
- Crear una landing SEO completa, campañas, afiliados o recuperación de emails.
- Integrar un dashboard externo de Chrome Web Store o GA4 que requiera OAuth adicional.
- Migrar Neon, Polar o el proveedor de hosting.

## Execution amendment — 11-09-2026

La solicitud posterior del usuario amplió el alcance para incluir publicación. Como resultado, el backend y la migración de deduplicación fueron desplegados en producción, se generó y verificó el ZIP v1.1.3, y el paquete se subió y envió a revisión en Chrome Web Store con publicación automática habilitada. La revisión de Google sigue siendo una dependencia externa; la ficha pública continuará mostrando v1.1.2 hasta que Google apruebe la nueva versión.

## Further Notes

- El PRD se deriva de la telemetría persistida en Neon y del catálogo/checkouts actuales de Polar.
- El workspace genera ahora el paquete v1.1.3 y Chrome Web Store lo tiene enviado a revisión. La ficha pública todavía puede declarar v1.1.2 mientras Google procesa la revisión.
- No hay issue tracker configurado en el repositorio; este PRD queda guardado localmente y no se publicó externamente.
