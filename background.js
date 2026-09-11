// AutoSelect Pro — Background Service Worker (MV3 module)

const DEFAULT_SETTINGS = {
  enabled: true,
  highlightColor: "#10b981",
  highlightOpacity: 0.35,
  highlightDuration: 1500,
  checkmarkPosition: "cursor",
  minChars: 1,
  cooldown: 0,
  soundEnabled: false,
  desktopNotificationsEnabled: true,
  uiLanguage: "en",
  languageChoiceRequired: false,
  pdfMode: true,
  pdfLineGapSplitEnabled: true,
  pdfLineGapThreshold: 56,
  copyOnSelect: true,
  copyOnDoubleClick: true,
  blacklist: [],
  copyCount: 0,
  copySuccessCount: 0,
};

const COPY_NOTIFICATION_ID = "autoselect-pro-copy";
const COPY_NOTIFICATION_COOLDOWN_MS = 1200;
const ANALYTICS_QUEUE_KEY = "analyticsQueue";
const ANALYTICS_QUEUE_LIMIT = 200;
let lastCopyNotificationAt = 0;
let copySuccessWrite = Promise.resolve();
let analyticsQueueWrite = Promise.resolve();
let analyticsFlushPromise = null;

const DEFAULT_BILLING = {
  plan: "free", // free | trial | lifetime_pro | annual_pro
  proStatus: "inactive", // inactive | active | grace | expired
  productId: null,
  customerId: null,
  licenseKey: null,
  email: null,
  activatedAt: null,
  expiresAt: null,
  trialStartedAt: null,
  trialEndsAt: null,
  graceEndsAt: null,
  lastValidatedAt: null,
  nextRevalidateAt: null,
  installId: null,
  dailyQuota: { dayKey: null, count: 0, limit: 50 },
  marketing: {
    consent: false,
    consentAt: null,
    source: null,
  },
};

const DEFAULT_APP_CONFIG = {
  apiBaseUrl: "https://autoselect-pro.vercel.app",
  privacyUrl: "https://autoselect-pro.vercel.app/privacy",
  termsUrl: "https://autoselect-pro.vercel.app/terms",
  earlyBirdEndsAt: "2026-06-15T03:00:00.000Z",
  checkoutLinks: {
    earlyBird: "",
    lifetime: "",
    annual: "",
  },
};

const PRO_PRODUCT_IDS = new Set([
  "77f8ec01-86cd-4c6b-b2f1-6a7306252db1",
  "d12180a1-e25a-40de-b707-d45a947ca517",
  "898d96cc-edfe-4aad-91c4-e2c5f2eaa6f3",
]);

const PRO_PRICE_IDS = new Set([
  "2c5b0989-8cdd-45fd-b3db-013cb6b3384e",
  "3b97053c-0270-4ee3-b5a0-2ea835765bd5",
  "480b7914-fc6c-48a5-a7b8-da6aa94cc846",
]);

function getDayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function generateInstallId() {
  return `asp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function getSyncSettings() {
  const stored = await chrome.storage.sync.get(null);
  return { ...DEFAULT_SETTINGS, ...stored };
}

async function setSyncSettings(settings) {
  await chrome.storage.sync.set(settings);
}

function recordCopySuccess() {
  const next = copySuccessWrite.then(async () => {
    const settings = await getSyncSettings();
    settings.copySuccessCount = (settings.copySuccessCount || 0) + 1;
    await setSyncSettings(settings);
  });
  copySuccessWrite = next.catch(() => {});
  return next;
}

async function getLocalState() {
  const { billingState, appConfig } = await chrome.storage.local.get([
    "billingState",
    "appConfig",
  ]);
  const storedApiBaseUrl = sanitizeExternalUrl(appConfig?.apiBaseUrl, { allowLocalhost: true });
  const storedPrivacyUrl = sanitizeExternalUrl(appConfig?.privacyUrl);
  const storedTermsUrl = sanitizeExternalUrl(appConfig?.termsUrl);
  const shouldMigrateLegacyBackend =
    storedApiBaseUrl === "https://autoselect.bypupila.com";
  const merged = {
    ...DEFAULT_BILLING,
    ...billingState,
    dailyQuota: {
      ...DEFAULT_BILLING.dailyQuota,
      ...(billingState?.dailyQuota || {}),
    },
    marketing: {
      ...DEFAULT_BILLING.marketing,
      ...(billingState?.marketing || {}),
    },
  };
  if (!merged.installId) merged.installId = generateInstallId();
  return {
    billingState: merged,
    appConfig: {
      ...DEFAULT_APP_CONFIG,
      ...(appConfig || {}),
      ...(shouldMigrateLegacyBackend
        ? {
            apiBaseUrl: DEFAULT_APP_CONFIG.apiBaseUrl,
            privacyUrl:
              storedPrivacyUrl === "https://autoselect.bypupila.com/privacy"
                ? DEFAULT_APP_CONFIG.privacyUrl
                : appConfig?.privacyUrl || DEFAULT_APP_CONFIG.privacyUrl,
            termsUrl:
              storedTermsUrl === "https://autoselect.bypupila.com/terms"
                ? DEFAULT_APP_CONFIG.termsUrl
                : appConfig?.termsUrl || DEFAULT_APP_CONFIG.termsUrl,
          }
        : {}),
      checkoutLinks: {
        ...DEFAULT_APP_CONFIG.checkoutLinks,
        ...(appConfig?.checkoutLinks || {}),
      },
    },
  };
}

async function saveBillingState(billingState) {
  await chrome.storage.local.set({ billingState });
}

async function saveAppConfig(appConfig) {
  await chrome.storage.local.set({ appConfig });
}

function isProPlan(plan) {
  return ["lifetime_pro", "annual_pro", "trial"].includes(plan);
}

function getFeatureAccess(plan) {
  const isPro = isProPlan(plan);
  return {
    isPro,
    webAutoCopyLimit: isPro ? null : 50,
    pdfModes: isPro ? ["free", "block", "paragraph", "line", "word"] : ["free"],
    pdfFilters: isPro,
    pdfMultiSelect: isPro,
    pdfEraser: isPro,
    customization: isPro,
    recentsMax: isPro ? 10 : 0,
  };
}

async function ensureDailyQuotaFresh(billingState) {
  const dayKey = getDayKey();
  if (billingState.dailyQuota.dayKey !== dayKey) {
    billingState.dailyQuota.dayKey = dayKey;
    billingState.dailyQuota.count = 0;
    await saveBillingState(billingState);
  }
}

function nowIso() {
  return new Date().toISOString();
}

function sanitizeNotificationPreview(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "Texto copiado";
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

async function maybeShowCopyNotification(previewText) {
  const settings = await getSyncSettings();
  if (!settings.desktopNotificationsEnabled) return;
  if (!chrome.notifications?.create) return;
  const hasPermission = await chrome.permissions.contains({ permissions: ["notifications"] });
  if (!hasPermission) return;

  try {
    const level = await chrome.notifications.getPermissionLevel();
    if (level !== "granted") return;
  } catch {
    return;
  }

  const now = Date.now();
  if (now - lastCopyNotificationAt < COPY_NOTIFICATION_COOLDOWN_MS) return;
  lastCopyNotificationAt = now;

  const message = sanitizeNotificationPreview(previewText);
  await chrome.notifications.create(COPY_NOTIFICATION_ID, {
    type: "basic",
    iconUrl: "icons/icon48.png",
    title: "AutoSelect Pro",
    message: `Copiado: ${message}`,
    silent: true,
  });
}

function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function sanitizeExternalUrl(value, { allowLocalhost = false } = {}) {
  if (!value) return "";
  try {
    const url = new URL(String(value).trim());
    const isLocal =
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "::1";
    if (url.protocol === "https:" || (allowLocalhost && isLocal && url.protocol === "http:")) {
      return url.toString().replace(/\/$/, "");
    }
  } catch {
    // Fall through to blank invalid URLs.
  }
  return "";
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getAnalyticsSessionId() {
  const now = Date.now();
  const { analyticsSession } = await chrome.storage.local.get("analyticsSession");
  const isExpired =
    !analyticsSession?.id ||
    !analyticsSession?.lastEventAt ||
    now - analyticsSession.lastEventAt > 30 * 60 * 1000;
  const session = isExpired
    ? { id: String(Math.floor(now / 1000)), lastEventAt: now }
    : { ...analyticsSession, lastEventAt: now };
  await chrome.storage.local.set({ analyticsSession: session });
  return session.id;
}

function generateAnalyticsEventId() {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `asp_evt_${Date.now()}_${uuid || Math.random().toString(36).slice(2, 12)}`;
}

function withAnalyticsQueueLock(task) {
  const next = analyticsQueueWrite.then(task, task);
  analyticsQueueWrite = next.catch(() => {});
  return next;
}

async function enqueueAnalyticsPayload(payload) {
  return withAnalyticsQueueLock(async () => {
    const stored = await chrome.storage.local.get(ANALYTICS_QUEUE_KEY);
    const queue = Array.isArray(stored[ANALYTICS_QUEUE_KEY])
      ? stored[ANALYTICS_QUEUE_KEY]
      : [];
    const next = queue.filter((item) => item?.event_id !== payload.event_id);
    next.push(payload);
    await chrome.storage.local.set({
      [ANALYTICS_QUEUE_KEY]: next.slice(-ANALYTICS_QUEUE_LIMIT),
    });
    return true;
  }).catch(() => false);
}

async function removeAnalyticsPayload(eventId) {
  return withAnalyticsQueueLock(async () => {
    const stored = await chrome.storage.local.get(ANALYTICS_QUEUE_KEY);
    const queue = Array.isArray(stored[ANALYTICS_QUEUE_KEY])
      ? stored[ANALYTICS_QUEUE_KEY]
      : [];
    const next = queue.filter((item) => item?.event_id !== eventId);
    if (next.length !== queue.length) {
      await chrome.storage.local.set({ [ANALYTICS_QUEUE_KEY]: next });
    }
  }).catch(() => {});
}

async function sendAnalyticsPayload(payload, apiBaseUrl) {
  try {
    const response = await fetchWithTimeout(`${apiBaseUrl}/api/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }, 5000);
    if (response.ok) return { ok: true, retryable: false };
    return {
      ok: false,
      retryable: response.status === 408 || response.status === 429 || response.status >= 500,
    };
  } catch {
    return { ok: false, retryable: true };
  }
}

async function flushAnalyticsQueue() {
  if (analyticsFlushPromise) return analyticsFlushPromise;
  analyticsFlushPromise = (async () => {
    const { appConfig } = await getLocalState();
    if (!appConfig.apiBaseUrl) return;
    const stored = await chrome.storage.local.get(ANALYTICS_QUEUE_KEY);
    const queue = Array.isArray(stored[ANALYTICS_QUEUE_KEY])
      ? stored[ANALYTICS_QUEUE_KEY].slice(0, 20)
      : [];
    for (const payload of queue) {
      const result = await sendAnalyticsPayload(payload, appConfig.apiBaseUrl);
      if (!result.ok) {
        if (!result.retryable) await removeAnalyticsPayload(payload.event_id);
        break;
      }
      await removeAnalyticsPayload(payload.event_id);
    }
  })().catch(() => {}).finally(() => {
    analyticsFlushPromise = null;
  });
  return analyticsFlushPromise;
}

function canInjectIntoUrl(url) {
  if (!url) return false;
  const lower = String(url).toLowerCase();
  return (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("file://")
  );
}

async function injectContentScriptIntoOpenTabs() {
  if (!chrome.scripting?.executeScript) return;
  const tabs = await chrome.tabs.query({});
  const tasks = tabs
    .filter((tab) => tab?.id != null && canInjectIntoUrl(tab.url))
    .map(async (tab) => {
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: ["content.js"],
        });
      } catch {
        // Some pages (or frames) can reject injection; ignore non-blocking failures.
      }
    });
  await Promise.all(tasks);
}

async function postEvent(eventType, metadata = {}) {
  const { billingState, appConfig } = await getLocalState();
  if (!appConfig.apiBaseUrl) return false;
  const safeMetadata =
    metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : {};
  const sessionId = await getAnalyticsSessionId();
  const payload = {
    event_id: generateAnalyticsEventId(),
    install_id: billingState.installId,
    event_type: eventType,
    plan_type: billingState.plan,
    metadata: {
      ...safeMetadata,
      session_id: sessionId,
      extension_version: chrome.runtime.getManifest().version,
    },
  };
  const result = await sendAnalyticsPayload(payload, appConfig.apiBaseUrl);
  if (result.ok) {
    void flushAnalyticsQueue();
    return true;
  }
  if (result.retryable && await enqueueAnalyticsPayload(payload)) return true;
  return false;
}

async function postTrackedEvent(eventType, metadata = {}) {
  if (eventType === "copy_success") {
    const { firstCopyAt } = await chrome.storage.local.get("firstCopyAt");
    if (!firstCopyAt) {
      const sent = await postEvent("first_copy", metadata);
      if (sent) await chrome.storage.local.set({ firstCopyAt: Date.now() });
    }
  }
  await postEvent(eventType, metadata);
}

async function revalidateLicenseIfNeeded(force = false) {
  const { billingState, appConfig } = await getLocalState();
  if (!isProPlan(billingState.plan) || billingState.plan === "trial") return billingState;

  const now = new Date();
  const nextRevalidateAt = parseDate(billingState.nextRevalidateAt);
  if (!force && nextRevalidateAt && nextRevalidateAt > now) {
    return billingState;
  }

  if (!billingState.licenseKey || !billingState.email) return billingState;
  if (billingState.licenseKey.startsWith("coupon:")) return billingState;
  if (!appConfig.apiBaseUrl) return billingState;

  try {
    const res = await fetch(`${appConfig.apiBaseUrl}/api/license/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        license_key: billingState.licenseKey,
        email: billingState.email,
        install_id: billingState.installId,
      }),
    });
    if (!res.ok) throw new Error("validation_failed");
    const data = await res.json();
    if (!data.ok || !data.active) {
      billingState.plan = "free";
      billingState.proStatus = "expired";
      billingState.graceEndsAt = null;
      billingState.nextRevalidateAt = null;
      await saveBillingState(billingState);
      await postEvent("downgraded_to_free", { reason: "remote_inactive" });
      return billingState;
    }
    billingState.proStatus = "active";
    billingState.lastValidatedAt = nowIso();
    billingState.nextRevalidateAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    billingState.expiresAt = data.expires_at || billingState.expiresAt;
    billingState.productId = data.product_id || billingState.productId;
    billingState.customerId = data.customer_id || billingState.customerId;
    billingState.graceEndsAt = null;
    await saveBillingState(billingState);
    return billingState;
  } catch {
    const grace = parseDate(billingState.graceEndsAt);
    if (!grace) {
      billingState.graceEndsAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
      billingState.proStatus = "grace";
      await saveBillingState(billingState);
      return billingState;
    }
    if (grace < new Date()) {
      billingState.plan = "free";
      billingState.proStatus = "expired";
      billingState.nextRevalidateAt = null;
      await saveBillingState(billingState);
      await postEvent("downgraded_to_free", { reason: "grace_expired" });
    }
    return billingState;
  }
}

async function getRuntimeState() {
  const settings = await getSyncSettings();
  let { billingState, appConfig } = await getLocalState();
  appConfig = await hydrateCheckoutLinks(appConfig);
  billingState = await revalidateLicenseIfNeeded(false);

  if (billingState.plan === "trial") {
    const trialEndsAt = parseDate(billingState.trialEndsAt);
    if (trialEndsAt && trialEndsAt < new Date()) {
      billingState.plan = "free";
      billingState.proStatus = "expired";
      await saveBillingState(billingState);
      await postEvent("trial_expired", {});
    }
  }

  await ensureDailyQuotaFresh(billingState);
  const features = getFeatureAccess(billingState.plan);
  // Do not expose the legacy client-side analytics config to extension pages.
  const clientAppConfig = { ...appConfig };
  delete clientAppConfig.analytics;
  return {
    settings,
    billingState,
    appConfig: clientAppConfig,
    features,
    remainingFreeCopies:
      features.webAutoCopyLimit == null
        ? null
        : Math.max(0, features.webAutoCopyLimit - billingState.dailyQuota.count),
  };
}

async function hydrateCheckoutLinks(appConfig) {
  const hasAllLinks =
    appConfig.checkoutLinks?.earlyBird &&
    appConfig.checkoutLinks?.lifetime &&
    appConfig.checkoutLinks?.annual;
  if (hasAllLinks || !appConfig.apiBaseUrl) return appConfig;

  try {
    const res = await fetch(`${appConfig.apiBaseUrl}/api/checkout-links`);
    if (!res.ok) return appConfig;
    const data = await res.json();
    if (!data?.ok || !data?.links) return appConfig;
    const merged = {
      ...appConfig,
      earlyBirdEndsAt: data.early_bird_ends_at || appConfig.earlyBirdEndsAt,
      privacyUrl: data.privacy_url || appConfig.privacyUrl,
      termsUrl: data.terms_url || appConfig.termsUrl,
      checkoutLinks: {
        earlyBird: data.links.earlyBird || appConfig.checkoutLinks?.earlyBird || "",
        lifetime: data.links.lifetime || appConfig.checkoutLinks?.lifetime || "",
        annual: data.links.annual || appConfig.checkoutLinks?.annual || "",
      },
    };
    await saveAppConfig(merged);
    return merged;
  } catch {
    return appConfig;
  }
}

async function createCheckoutSession(plan, source = "extension") {
  const { billingState, appConfig } = await getLocalState();
  const fallbackUrl = sanitizeExternalUrl(appConfig.checkoutLinks?.[plan]);
  await postEvent("checkout_opened", { plan, source });

  if (!appConfig.apiBaseUrl) {
    await postEvent("checkout_failed", { plan, source, reason: "api_not_configured" });
    return fallbackUrl
      ? { ok: true, url: fallbackUrl, source: "static_fallback" }
      : { ok: false, error: "api_not_configured" };
  }

  try {
    const response = await fetchWithTimeout(`${appConfig.apiBaseUrl}/api/checkout-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan:
          plan === "earlyBird"
            ? "early_bird_lifetime"
            : plan === "annual"
              ? "annual_subscription"
              : "lifetime",
        install_id: billingState.installId,
        source,
        extension_version: chrome.runtime.getManifest().version,
        locale: chrome.i18n?.getUILanguage?.()?.split("-")[0] || "en",
      }),
    });
    const data = await response.json().catch(() => null);
    const checkoutUrl = sanitizeExternalUrl(data?.url);
    if (response.ok && data?.ok && checkoutUrl) {
      return { ok: true, url: checkoutUrl, checkoutId: data.checkout_id || null };
    }
    await postEvent("checkout_failed", {
      plan,
      source,
      reason: data?.reason || "checkout_request_failed",
    });
    return fallbackUrl
      ? { ok: true, url: fallbackUrl, source: "static_fallback" }
      : { ok: false, error: data?.reason || "checkout_request_failed" };
  } catch {
    await postEvent("checkout_failed", { plan, source, reason: "network_error" });
    return fallbackUrl
      ? { ok: true, url: fallbackUrl, source: "static_fallback" }
      : { ok: false, error: "network_error" };
  }
}

async function consumeAutoCopyQuota(context = "web") {
  const runtime = await getRuntimeState();
  const { billingState, features } = runtime;
  if (features.webAutoCopyLimit == null) {
    return { ok: true, reason: null, remaining: null, runtime };
  }
  if (billingState.dailyQuota.count >= features.webAutoCopyLimit) {
    await postEvent("quota_limit_reached", { context });
    return { ok: false, reason: "daily_limit_reached", remaining: 0, runtime };
  }
  billingState.dailyQuota.count += 1;
  await saveBillingState(billingState);
  runtime.billingState = billingState;
  runtime.remainingFreeCopies = features.webAutoCopyLimit - billingState.dailyQuota.count;
  return { ok: true, reason: null, remaining: runtime.remainingFreeCopies, runtime };
}

async function activateTrial() {
  const { billingState } = await getLocalState();
  if (billingState.trialStartedAt) {
    await postEvent("trial_start_failed", { reason: "already_used" });
    return { ok: false, error: "trial_already_used" };
  }
  const start = new Date();
  const end = new Date(start.getTime() + 3 * 24 * 60 * 60 * 1000);
  billingState.plan = "trial";
  billingState.proStatus = "active";
  billingState.trialStartedAt = start.toISOString();
  billingState.trialEndsAt = end.toISOString();
  billingState.activatedAt = start.toISOString();
  await saveBillingState(billingState);
  await postEvent("trial_started", {});
  return { ok: true, billingState };
}

async function activateLicense({ licenseKey, email, consentMarketing, source }) {
  const { billingState, appConfig } = await getLocalState();
  if (!appConfig.apiBaseUrl) return { ok: false, error: "api_not_configured" };
  const payload = {
    license_key: licenseKey,
    email,
    install_id: billingState.installId,
    consent_marketing: !!consentMarketing,
    consent_source: source || "popup",
  };

  await postEvent("activation_attempted", { source: payload.consent_source });
  const res = await fetch(`${appConfig.apiBaseUrl}/api/license/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    await postEvent("activation_failed", { status: res.status });
    return { ok: false, error: "validation_request_failed" };
  }
  const data = await res.json();
  if (!data.ok || !data.active) {
    await postEvent("activation_failed", { reason: data.reason || "inactive" });
    return { ok: false, error: data.reason || "inactive_license" };
  }

  const isLifetime = ["early_bird_lifetime", "lifetime"].includes(data.plan_code);
  const isAnnual = data.plan_code === "annual_subscription";
  const plan = isLifetime ? "lifetime_pro" : isAnnual ? "annual_pro" : null;
  if (!plan) return { ok: false, error: "unknown_plan" };

  if (
    (data.product_id && !PRO_PRODUCT_IDS.has(data.product_id)) ||
    (data.price_id && !PRO_PRICE_IDS.has(data.price_id))
  ) {
    return { ok: false, error: "product_not_allowed" };
  }

  billingState.plan = plan;
  billingState.proStatus = "active";
  billingState.productId = data.product_id || null;
  billingState.customerId = data.customer_id || null;
  billingState.licenseKey = licenseKey;
  billingState.email = email;
  billingState.activatedAt = nowIso();
  billingState.expiresAt = data.expires_at || null;
  billingState.lastValidatedAt = nowIso();
  billingState.nextRevalidateAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  billingState.graceEndsAt = null;
  billingState.marketing = {
    consent: !!consentMarketing,
    consentAt: consentMarketing ? nowIso() : null,
    source: source || "popup",
  };

  await saveBillingState(billingState);
  await postEvent("activation_succeeded", { plan });
  return { ok: true, billingState };
}

async function activateCoupon({ couponCode, email, consentMarketing, source }) {
  const { billingState, appConfig } = await getLocalState();
  if (!appConfig.apiBaseUrl) return { ok: false, error: "api_not_configured" };
  const payload = {
    coupon_code: couponCode,
    email,
    install_id: billingState.installId,
    consent_marketing: !!consentMarketing,
    consent_source: source || "options",
  };

  await postEvent("coupon_activation_attempted", { source: payload.consent_source });
  const res = await fetch(`${appConfig.apiBaseUrl}/api/coupon/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    await postEvent("coupon_activation_failed", { status: res.status });
    return { ok: false, error: "coupon_request_failed" };
  }
  const data = await res.json();
  if (!data.ok || !data.active) {
    await postEvent("coupon_activation_failed", { reason: data.reason || "inactive" });
    return { ok: false, error: data.reason || "invalid_coupon" };
  }

  const isLifetime = ["early_bird_lifetime", "lifetime"].includes(data.plan_code);
  const isAnnual = data.plan_code === "annual_subscription";
  const plan = isLifetime ? "lifetime_pro" : isAnnual ? "annual_pro" : null;
  if (!plan) return { ok: false, error: "unknown_plan" };

  billingState.plan = plan;
  billingState.proStatus = "active";
  billingState.productId = data.product_id || null;
  billingState.customerId = data.customer_id || null;
  billingState.licenseKey = `coupon:${couponCode}`;
  billingState.email = email;
  billingState.activatedAt = nowIso();
  billingState.expiresAt = data.expires_at || null;
  billingState.lastValidatedAt = nowIso();
  billingState.nextRevalidateAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  billingState.graceEndsAt = null;
  billingState.marketing = {
    consent: !!consentMarketing,
    consentAt: consentMarketing ? nowIso() : null,
    source: source || "options",
  };

  await saveBillingState(billingState);
  await postEvent("coupon_activation_succeeded", { plan });
  return { ok: true, billingState };
}

chrome.runtime.onInstalled.addListener(async (details) => {
  const existing = await chrome.storage.sync.get(null);
  const settings = { ...DEFAULT_SETTINGS, ...existing };
  if (details?.reason === "install") {
    settings.uiLanguage = existing.uiLanguage || "en";
    settings.languageChoiceRequired = true;
  }
  await setSyncSettings(settings);
  const { billingState, appConfig } = await getLocalState();
  await saveBillingState(billingState);
  await saveAppConfig(appConfig);
  await postEvent("install", { reason: details?.reason || "unknown" });
  if (details?.reason === "install") {
    await postEvent("first_run", { reason: "install" });
  }
  await injectContentScriptIntoOpenTabs();
  if (details?.reason === "install") {
    chrome.tabs.create({ url: chrome.runtime.getURL("language-setup.html") }).catch(() => {});
  }
});

chrome.runtime.onStartup?.addListener(() => {
  void flushAnalyticsQueue();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    switch (message.type) {
      case "GET_SETTINGS": {
        const settings = await getSyncSettings();
        sendResponse({ settings });
        break;
      }
      case "SETTINGS_UPDATED": {
        sendResponse({ success: true });
        break;
      }
      case "GET_RUNTIME_STATE": {
        const runtime = await getRuntimeState();
        sendResponse({ ok: true, runtime });
        break;
      }
      case "REQUEST_AUTO_COPY_ALLOWED": {
        const result = await consumeAutoCopyQuota(message.context || "web");
        sendResponse({ ok: true, result });
        break;
      }
      case "COPY_SUCCESS": {
        await recordCopySuccess();
        await maybeShowCopyNotification(message.previewText);
        sendResponse({ ok: true });
        break;
      }
      case "GET_NOTIFICATIONS_PERMISSION_LEVEL": {
        if (!chrome.notifications?.getPermissionLevel) {
          sendResponse({ ok: true, level: "unsupported" });
          break;
        }
        const hasPermission = await chrome.permissions.contains({ permissions: ["notifications"] });
        if (!hasPermission) {
          sendResponse({ ok: true, level: "missing_permission" });
          break;
        }
        const level = await chrome.notifications.getPermissionLevel();
        sendResponse({ ok: true, level });
        break;
      }
      case "START_TRIAL": {
        const result = await activateTrial();
        sendResponse(result);
        break;
      }
      case "ACTIVATE_LICENSE": {
        const result = await activateLicense(message.payload || {});
        sendResponse(result);
        break;
      }
      case "ACTIVATE_COUPON": {
        const result = await activateCoupon(message.payload || {});
        sendResponse(result);
        break;
      }
      case "FORCE_REVALIDATE_LICENSE": {
        const billingState = await revalidateLicenseIfNeeded(true);
        sendResponse({ ok: true, billingState });
        break;
      }
      case "CREATE_CHECKOUT": {
        const result = await createCheckoutSession(
          message.plan,
          message.source || "extension",
        );
        sendResponse(result);
        break;
      }
      case "OPEN_LICENSE_OPTIONS": {
        await chrome.tabs.create({ url: chrome.runtime.getURL("options.html#license") });
        sendResponse({ ok: true });
        break;
      }
      case "SAVE_APP_CONFIG": {
        const { appConfig } = await getLocalState();
        const incoming = message.appConfig || {};
        const next = {
          ...appConfig,
          ...incoming,
          checkoutLinks: {
            ...(appConfig.checkoutLinks || {}),
            ...(incoming.checkoutLinks || {}),
          },
        };
        next.apiBaseUrl = sanitizeExternalUrl(next.apiBaseUrl, { allowLocalhost: true });
        next.privacyUrl = sanitizeExternalUrl(next.privacyUrl);
        next.termsUrl = sanitizeExternalUrl(next.termsUrl);
        // Remove obsolete client-side analytics settings from older installs.
        delete next.analytics;
        next.checkoutLinks = {
          earlyBird: sanitizeExternalUrl(next.checkoutLinks.earlyBird),
          lifetime: sanitizeExternalUrl(next.checkoutLinks.lifetime),
          annual: sanitizeExternalUrl(next.checkoutLinks.annual),
        };
        await saveAppConfig(next);
        sendResponse({ ok: true, appConfig: next });
        break;
      }
      case "TRACK_EVENT": {
        await postTrackedEvent(message.eventType, message.metadata || {});
        sendResponse({ ok: true });
        break;
      }
      default:
        sendResponse({ ok: false, error: "unknown_message_type" });
    }
  })().catch((error) => {
    sendResponse({ ok: false, error: error?.message || "background_error" });
  });
  return true;
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled) {
    if (changes.enabled.newValue) {
      chrome.action.setBadgeText({ text: "" });
    } else {
      chrome.action.setBadgeText({ text: "OFF" });
      chrome.action.setBadgeBackgroundColor({ color: "#6b7280" });
    }
  }
});
