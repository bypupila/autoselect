# Polar product setup

This folder contains the operational script used to create the launch products for AutoSelect Pro in Polar.

## Products

- `AutoSelect Pro - Early Bird (Lifetime)`: one-time, USD 14.99, metadata `launch_limit: 100`.
- `AutoSelect Pro - Licencia de por Vida (Lifetime)`: one-time, USD 19.99.
- `AutoSelect Pro - Suscripción Anual`: yearly subscription, USD 12.00/year.

La organización fuente de verdad es `AutoSelect Pro — BY PUPILA` (`autoselect-pro-by-pupila`, ID `53ce1e6a-b45b-4353-bae0-12a06500b087`). Sus tres productos activos tienen el beneficio `license_keys`; no se debe crear otra organización ni mezclar los productos históricos de `BY PUPILA`.

## Required credentials

For the production backend, use an Organization Access Token scoped to `products:read`, `checkouts:write`, `license_keys:read` and `license_keys:write`. The catalog-management script needs a separate elevated token with `products:write` and the required benefit scopes; never reuse that elevated token in the runtime.

Set it in the shell before running:

```sh
export POLAR_ACCESS_TOKEN="polar_oat_..."
```

Optional variables:

```sh
export POLAR_SERVER="sandbox" # Defaults to production.
export POLAR_PRODUCT_VISIBILITY="public" # public, private, or draft.
export POLAR_ORGANIZATION_ID="..." # Optional when the token is scoped to one organization.
export POLAR_EARLY_BIRD_BENEFIT_ID="..."
export POLAR_LIFETIME_BENEFIT_ID="..."
export POLAR_ANNUAL_BENEFIT_ID="..."
```

## Commands

Validate payloads without creating anything:

```sh
node scripts/create-polar-products.mjs --dry-run
```

Create missing products:

```sh
node scripts/create-polar-products.mjs
```

The script matches active products by exact name and `metadata.app=autoselect_pro`, refuses to continue when multiple active duplicates exist, and attaches the corresponding License Keys benefit after creation or repair. Archived duplicates are ignored and are never selected for a new checkout.
