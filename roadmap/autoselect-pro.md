# Roadmap — AutoSelect Pro / BY PUPILA

## En curso

- Mantener el backend operativo en `https://autoselect-pro.vercel.app` y actualizar el DNS de `autoselect.bypupila.com` cuando esté disponible el proveedor del dominio.
- Observar DebugView/Realtime de GA4 con la primera instalación real y ajustar eventos si aparece alguna discrepancia.
- Ejecutar un checkout controlado y confirmar `checkout_created → order paid → license activation`.

## Completado en esta iteración

- Polar quedó alineado con la organización especial `AutoSelect Pro — BY PUPILA` (`autoselect-pro-by-pupila`, ID `53ce1e6a-b45b-4353-bae0-12a06500b087`): tres productos activos con `license_keys`.
- El checkout es server-side y bajo demanda; `metadata` y `external_customer_id` llevan atribución anónima por instalación, plan, fuente y versión.
- El backend incluye webhook Polar firmado y deduplicado para `order.paid`, reembolsos, expiraciones y revocaciones; está conectado a la URL Vercel de producción.
- El API Secret de GA4 salió del bundle de la extensión; la telemetría se almacena en backend y se reenvía solo con secretos de servidor.
- GA4 autenticado quedó validado: propiedad `550780284`, flujo `15466622608`, Measurement ID `G-Z6Q3WCZNKZ`, API Secret sensible en Vercel y payload QA aceptado por `/debug/mp/collect`.
- Se corrigió la visibilidad de Annual después del vencimiento de Early Bird y se generó `dist/autoselect-pro-1.1.2.zip`.

## Más adelante

1. Experimentos de precio, trial y copy con cohortes.
2. Landing pública con SEO, demostración de PDF y comparativa Free/Pro.
3. Recuperación de checkouts expirados solo con consentimiento de email.
4. Webhook Polar para activación automática y conciliación de reembolsos.
5. Afiliados y referrals con referencias opacas y conciliación server-side.
6. Dashboard unificado de Chrome Web Store, Polar y GA4.
7. Portafolio de extensiones de BY PUPILA sobre la misma infraestructura.

Estos puntos no deben desviar la prioridad actual: hay que validar la primera venta atribuible y completar GA4 antes de invertir en tráfico o experimentos de copy.
