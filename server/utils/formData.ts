import type { H3Event, MultiPartData } from 'h3';

export function findField(formData: MultiPartData[], name: string) {
    return formData.find((f) => f.name === name);
}

/** Text value of a multipart field, or `undefined` when the field is absent. */
export function fieldText(formData: MultiPartData[], name: string) {
    return findField(formData, name)?.data.toString();
}

/** Parses the multipart body or throws a 400 when the request has none. */
export async function readFormDataOrThrow(event: Parameters<typeof readMultipartFormData>[0]) {
    const formData = await readMultipartFormData(event);
    if (!formData) throw createError({ statusCode: 400, message: 'No form data' });
    return formData;
}

/**
 * Where an upload is stored in the bucket. The DM's client says so; a player's is pinned to their
 * room's adventure so a phone can't write elsewhere.
 */
export function storageScope(event: H3Event, formData: MultiPartData[]) {
    const auth = event.context.auth;
    if (auth?.role === 'player') return { adventureId: auth.adventureId, systemId: auth.systemId };
    return { adventureId: fieldText(formData, 'adventureId'), systemId: fieldText(formData, 'systemId') };
}
