export type UploadProgress = (share: number) => void;

/**
 * Sends a file and tells how much of it is there. `fetch` cannot say that. The answer looks like the one of `fetch`, so
 * the rest of the client stays the same.
 */
export function sendFile(path: string, headers: Readonly<Record<string, string>>, file: Blob, onProgress: UploadProgress, timeoutMs: number): Promise<Response> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open('POST', path);
    request.timeout = timeoutMs;
    Object.entries(headers).forEach(([name, value]) => request.setRequestHeader(name, value));
    request.upload.addEventListener('progress', ({ loaded, total }) => onProgress(total === 0 ? 0 : loaded / total));
    request.addEventListener('load', () => resolve(new Response(request.responseText, { status: request.status })));
    request.addEventListener('error', () => reject(new TypeError('The connection was lost')));
    request.addEventListener('timeout', () => reject(new DOMException('The server did not answer', 'TimeoutError')));
    request.send(file);
  });
}
