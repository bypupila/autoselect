# Despliegue sin cargos ocultos

## Decisión actual

El backend está publicado en el proyecto Vercel existente y responde en `https://autoselect-pro.vercel.app`. El dominio `autoselect.bypupila.com` todavía apunta a un hostname de Railway que responde `404 Application not found`; para activarlo hay que cambiar su DNS a `A autoselect.bypupila.com 76.76.21.21`.

Railway no cumple el criterio de coste cero permanente: su nivel Free publicado es un trial de 30 días y después indica USD 1/mes. Vercel Hobby es gratuito, pero restringe el uso comercial. Render ofrece instancias Free, aunque documenta límites de horas y posibles cargos suplementarios de bandwidth. Se reutilizó el proyecto Vercel existente sin crear una tarjeta ni un servicio adicional.

Cloudflare Workers Free es el candidato más seguro para una API de bajo volumen porque corta las solicitudes al alcanzar el límite diario en vez de convertirlas automáticamente en consumo facturable. Requiere una cuenta Cloudflare conectada y un adaptador compatible con Neon HTTP; el backend Express actual se conserva como referencia Node portable hasta contar con esa autorización.

## Variables de producción

Configurar como secretos/variables del proveedor:

- `DATABASE_URL`
- `POLAR_ACCESS_TOKEN`
- `POLAR_SERVER=production`
- `POLAR_ORGANIZATION_ID`
- `POLAR_WEBHOOK_SECRET`
- `POLAR_EARLY_BIRD_BENEFIT_ID`
- `POLAR_LIFETIME_BENEFIT_ID`
- `POLAR_ANNUAL_BENEFIT_ID`
- `GA4_MEASUREMENT_ID`
- `GA4_API_SECRET`

Configurar como variables públicas del servicio:

- `PUBLIC_BASE_URL=https://autoselect-pro.vercel.app`
- `ALLOWED_EXTENSION_ORIGINS=chrome-extension://ahnblmmfonlofbdojmnglmglopjnjona`
- `EARLY_BIRD_ENDS_AT=2026-06-15T03:00:00.000Z`
- `PROMO_COUPON_ENABLED=false`

## Checklist de publicación

1. Autenticar un proveedor Free compatible sin añadir un plan de pago.
2. Desplegar `scripts/backend` y comprobar `/health`, `/privacy`, `/terms` y `/activate`.
3. Opcional: actualizar el DNS de `autoselect.bypupila.com` a `A 76.76.21.21` y cambiar `PUBLIC_BASE_URL` cuando el proveedor DNS esté disponible.
4. Ejecutar un único checkout controlado y confirmar en Polar `metadata`, `external_customer_id`, producto canónico y beneficio `license_keys`.
5. Crear en Polar el webhook `/api/polar/webhook` para `order.paid`, `order.refunded`, `checkout.expired`, cambios de suscripción y revocaciones; guardar su secreto en `POLAR_WEBHOOK_SECRET`.
6. Configurar el secreto GA4 en el backend, validar eventos y dejar `GA4_DEBUG=false`.
7. Ejecutar `node scripts/package-extension.mjs`, cargar el ZIP generado (`dist/autoselect-pro-<manifest-version>.zip`) en Chrome Web Store y revisar el formulario de divulgación de datos.
