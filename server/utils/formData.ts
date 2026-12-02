import type { MultiPartData } from 'h3';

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
