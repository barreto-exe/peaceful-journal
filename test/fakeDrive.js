/** In-memory stand-in for the parts of the Drive API the app uses. */
export function createFakeDrive() {
  const files = new Map();
  const calls = [];
  const failures = [];
  let nextId = 1;

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

  function parseMultipart(init) {
    const boundary = init.headers['Content-Type'].match(/boundary=(.+)$/u)[1];
    const [, metadata, media] = init.body.split(`--${boundary}`);
    const content = (part) => part.slice(part.indexOf('\r\n\r\n') + 4).replace(/\r\n$/u, '');
    return { metadata: JSON.parse(content(metadata)), html: content(media) };
  }

  async function fetchImpl(url, init = {}) {
    const { pathname, searchParams } = new URL(url);
    const method = init.method || 'GET';
    calls.push(`${method} ${pathname}`);
    if (failures.length) return failures.shift();

    if (pathname === '/drive/v3/files' && method === 'GET') {
      const uid = searchParams.get('q').match(/value='([^']+)'/u)[1];
      const found = [...files.values()].filter((f) => !f.trashed && f.appProperties.pjUid === uid);
      // One file per page, so pagination is always exercised.
      const index = Number(searchParams.get('pageToken') || 0);
      return json({
        files: found.slice(index, index + 1),
        ...(index + 1 < found.length ? { nextPageToken: String(index + 1) } : null),
      });
    }

    const id = pathname.split('/')[pathname.startsWith('/upload') ? 5 : 4];
    const { metadata, html } = pathname.startsWith('/upload')
      ? parseMultipart(init)
      : { metadata: JSON.parse(init.body) };

    if (method === 'POST') {
      const file = { id: `f${nextId}`, webViewLink: `https://drive.test/f${nextId}`, ...metadata, html };
      nextId += 1;
      files.set(file.id, file);
      return json(file);
    }

    const file = files.get(id);
    Object.assign(file, metadata, {
      appProperties: { ...file.appProperties, ...metadata.appProperties },
      ...(html === undefined ? null : { html }),
    });
    return json(file);
  }

  return {
    fetchImpl,
    files,
    /** Writes since the last call to this function. */
    takeWrites: () => calls.splice(0).filter((call) => !call.startsWith('GET')),
    failNext: (status, reason = '') => {
      failures.push(json({ error: { message: `fail ${status}`, errors: [{ reason }] } }, status));
    },
    docs: () => [...files.values()].filter((f) => f.appProperties.pjMonth && !f.trashed),
  };
}
