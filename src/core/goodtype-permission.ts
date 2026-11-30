/* ━━ Goodtype: Firefox data-collection permission ━━━━━━━━━━━━━━━
 * Mozilla counts handing data to a local program as transmission
 * (Add-on Policies §6), so on Firefox "An Goodtype senden" also needs
 * the optional `websiteContent` data-collection permission
 * (manifest-firefox.json). Chrome and Firefox versions without
 * data-collection permissions skip this check entirely.
 * Extension pages and the background only: content scripts have no
 * permissions API in Firefox.
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

type DataCollection = { data_collection: string[] };
interface FirefoxPermissions {
    getAll(): Promise<{ data_collection?: string[] }>;
    contains(p: DataCollection): Promise<boolean>;
    request(p: DataCollection): Promise<boolean>;
    onRemoved: { addListener(fn: (p: { data_collection?: string[] }) => void): void };
}

export const GOODTYPE_DATA_COLLECTION: DataCollection = { data_collection: ['websiteContent'] };

function firefoxPermissions(): FirefoxPermissions | null {
    const api = (globalThis as { browser?: { permissions?: FirefoxPermissions } }).browser?.permissions;
    return api && typeof api.request === 'function' ? api : null;
}

let supported: Promise<boolean> | null = null;
/** True only on a Firefox that knows data-collection permissions (getAll reports the field). */
export function dataCollectionSupported(): Promise<boolean> {
    supported ??= (async () => {
        const api = firefoxPermissions();
        if (!api) return false;
        try { return Array.isArray((await api.getAll()).data_collection); } catch { return false; }
    })();
    return supported;
}

/** Granted, or not needed on this browser. */
export async function hasGoodtypePermission(): Promise<boolean> {
    const api = firefoxPermissions();
    if (!api || !await dataCollectionSupported()) return true;
    try { return await api.contains(GOODTYPE_DATA_COLLECTION); } catch { return false; }
}

/** Must start inside the click that confirms: Firefox shows its own prompt only for user input.
 *  The support check is cached at page load, so the request starts without an await before it. */
export function requestGoodtypePermission(): Promise<boolean> {
    const api = firefoxPermissions();
    if (!api) return Promise.resolve(true);
    // Start the request synchronously when support is already known; Firefox needs the user gesture.
    return dataCollectionSupported().then(ok => ok ? api.request(GOODTYPE_DATA_COLLECTION).catch(() => false) : true);
}

/** Calls `fn` when the user revokes the permission (about:addons). */
export function onGoodtypePermissionRemoved(fn: () => void): void {
    firefoxPermissions()?.onRemoved.addListener(p => { if (p.data_collection?.includes('websiteContent')) fn(); });
}
