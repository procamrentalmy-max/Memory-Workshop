// Photos the customer just uploaded are shown from the browser's own copy, so they appear instantly
// and aren't downloaded again.
const localCopies = new Map<string, string>();
export const rememberLocalPhoto = (file: string, url: string) => localCopies.set(file, url);
export const photoSrc = (file: string) => localCopies.get(file) ?? `/api/photos/${file}`;
