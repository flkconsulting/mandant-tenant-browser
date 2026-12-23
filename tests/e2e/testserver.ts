import http from 'node:http';
import type { AddressInfo } from 'node:net';

/** Lokaler Testserver auf 127.0.0.1: /setze?w=X setzt Cookie t=X, /sitzung?w=X setzt Sitzungs-Cookie s=X, /zeige gibt das Cookie aus. */
export async function starteTestserver(): Promise<{ basis: string; stop: () => Promise<void> }> {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (url.pathname === '/setze') {
      const wert = encodeURIComponent(url.searchParams.get('w') ?? '');
      res.setHeader('Set-Cookie', `t=${wert}; Max-Age=3600; Path=/`);
      res.end('<html><body>gesetzt</body></html>');
      return;
    }
    if (url.pathname === '/sitzung') {
      const wert = encodeURIComponent(url.searchParams.get('w') ?? '');
      res.setHeader('Set-Cookie', `s=${wert}; Path=/`);
      res.end('<html><body>sitzung gesetzt</body></html>');
      return;
    }
    if (url.pathname === '/zeige') {
      res.end(`<html><head><title>Zeigeseite</title></head><body>cookie:${req.headers.cookie ?? ''}</body></html>`);
      return;
    }
    if (url.pathname === '/link') {
      res.end('<html><head><title>Linkseite</title></head><body style="margin:0"><a href="/zeige" style="display:block;height:50px">Link</a><input id="feld" value="abc" style="display:block;height:40px;width:200px"></body></html>');
      return;
    }
    if (url.pathname === '/lang') {
      res.end('<html><head><title>Lang</title></head><body style="height:5000px"><input id="text"><input id="pw" type="password"></body></html>');
      return;
    }
    // Antwortet nie; der Aufrufer bricht ab oder beendet den Server.
    if (url.pathname === '/wartet') return;
    if (url.pathname === '/titel') {
      const t = (url.searchParams.get('t') ?? '').replace(/[<>&]/g, '');
      res.end(`<html><head><title>${t}</title></head><body>${t}</body></html>`);
      return;
    }
    if (url.pathname === '/datei.txt') {
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', 'attachment; filename="datei.txt"');
      res.end('synthetischer Inhalt');
      return;
    }
    if (url.pathname === '/feld') {
      if (url.searchParams.get('innen') === '1') {
        res.end('<html><body><input id="c"></body></html>');
      } else {
        res.end('<html><body><input id="a"><input id="b" type="password"><iframe id="f" src="/feld?innen=1" width="300" height="80"></iframe></body></html>');
      }
      return;
    }
    if (url.pathname === '/anmeldung') {
      res.end('<html><body><input id="name" type="text"><input id="pw" type="password"><input id="pwoffen" type="text"><textarea id="bereich"></textarea></body></html>');
      return;
    }
    if (url.pathname === '/rahmen') {
      const port = (req.headers.host ?? '').split(':')[1] ?? '';
      res.end(
        `<html><body><iframe id="r1" src="http://localhost:${port}/anmeldung" width="300" height="120"></iframe><iframe id="r2" src="http://www.localhost:${port}/anmeldung" width="300" height="120"></iframe></body></html>`,
      );
      return;
    }
    if (url.pathname === '/srcdoc') {
      // Rahmen ohne eigene Adresse (D-16): srcdoc mit der Herkunft der Seite; data: und Sandbox mit undurchsichtiger Herkunft.
      const art = url.searchParams.get('art');
      const rahmen =
        art === 'data'
          ? `src="data:text/html,<input id='pw' type='password'>"`
          : `${art === 'sandbox' ? 'sandbox="allow-scripts" ' : ''}srcdoc="<input id='pw' type='password'>"`;
      res.end(`<html><body><iframe id="s" ${rahmen} width="300" height="80"></iframe></body></html>`);
      return;
    }
    if (url.pathname === '/popup') {
      res.end("<html><body><button id=\"o\" onclick=\"window.open('/anmeldung','p','width=400,height=300')\">auf</button></body></html>");
      return;
    }
    if (url.pathname === '/xss') {
      res.end('<html><head><title>&lt;img src=x onerror=window.__xss=1&gt;</title></head><body>xss</body></html>');
      return;
    }
    res.statusCode = 404;
    res.end('<html><body>nicht gefunden</body></html>');
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const port = (server.address() as AddressInfo).port;
  return {
    basis: `http://127.0.0.1:${port}`,
    stop: () => new Promise<void>((ok) => server.close(() => ok())),
  };
}
