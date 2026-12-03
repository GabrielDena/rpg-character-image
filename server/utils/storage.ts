export function getPublicUrl(storagePath: string): string {
    return supabaseAdmin().storage.from(STORAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

/** Uploads a file to the storage bucket, throwing a 500 on failure. */
export async function uploadToStorage(
    storagePath: string,
    data: Buffer,
    contentType: string | undefined,
    options: { upsert?: boolean } = {}
): Promise<void> {
    const { error } = await supabaseAdmin()
        .storage.from(STORAGE_BUCKET)
        .upload(storagePath, data, { contentType: contentType ?? 'image/jpeg', ...options });
    if (error) throw createError({ statusCode: 500, message: error.message });
}

/** Removes files from the storage bucket. Best-effort: a failure is logged, not thrown. */
export async function removeFromStorage(storagePaths: (string | null | undefined)[]): Promise<void> {
    const paths = storagePaths.filter((p): p is string => !!p);
    if (!paths.length) return;
    const { error } = await supabaseAdmin().storage.from(STORAGE_BUCKET).remove(paths);
    if (error) console.warn('[storage] Could not remove files:', error.message, paths);
}

/**
 * A storage-safe version of an uploaded file's name. Supabase rejects keys with non-ASCII characters
 * ("dragão.png" → "Invalid key") and the client cuts a key at `#` or `?`, so keep only ASCII word
 * characters, dots and dashes.
 */
export function storageFileName(filename: string | undefined, fallback: string): string {
    const cleaned = (filename ?? '')
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^\w.-]+/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^[-.]+|-+$/g, '');
    return cleaned || fallback;
}

/**
 * The files one request uploads. If the request fails afterwards (a DB write, a second upload), `rollback`
 * deletes what was uploaded so nothing is orphaned; once the DB points at the new files, `commit` deletes
 * the files they replaced.
 */
export function storageTransaction() {
    const uploaded: string[] = [];
    const replaced: (string | null | undefined)[] = [];
    return {
        async upload(storagePath: string, data: Buffer, contentType: string | undefined) {
            await uploadToStorage(storagePath, data, contentType);
            uploaded.push(storagePath);
        },
        /** Marks a file for deletion once the request succeeds. */
        replace(storagePath: string | null | undefined) {
            replaced.push(storagePath);
        },
        rollback: () => removeFromStorage(uploaded),
        commit: () => removeFromStorage(replaced),
    };
}
