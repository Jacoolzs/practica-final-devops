'use strict';

const http = require('node:http');

const DEFAULT_PORT = 3000;

const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
  'Cache-Control': 'no-store'
});

const HOME_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hola Mundo - Practica Final DevOps</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #f8fafc;
      padding: 1.5rem;
    }
    main {
      max-width: 540px;
      width: 100%;
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 16px;
      padding: 2.5rem 2rem;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    }
    .badge {
      display: inline-block;
      padding: 0.3rem 0.75rem;
      border-radius: 9999px;
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: rgba(56, 189, 248, 0.15);
      color: #38bdf8;
      margin-bottom: 1rem;
    }
    h1 {
      font-size: 2.25rem;
      margin-bottom: 0.75rem;
      color: #ffffff;
    }
    p {
      font-size: 1.05rem;
      line-height: 1.6;
      color: #cbd5e1;
    }
  </style>
</head>
<body>
  <main>
    <span class="badge">Practica Final DevOps CI/CD</span>
    <h1>Hola Mundo</h1>
    <p>Aplicacion web Node.js desplegada automaticamente con GitHub Actions, Docker Hub y Render.</p>
  </main>
</body>
</html>
`;

/**
 * Parsea y valida el puerto TCP de escucha desde la variable de entorno.
 * @param {string|undefined} rawPort
 * @returns {number}
 */
function resolvePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return DEFAULT_PORT;
  }
  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    return DEFAULT_PORT;
  }
  return parsed;
}

/**
 * Normaliza una ruta HTTP eliminando query strings y caracteres de control para logs seguros.
 * @param {string|undefined} rawUrl
 * @returns {{ path: string, safeLogPath: string }}
 */
function parseRequestPath(rawUrl) {
  try {
    const url = new URL(rawUrl || '/', 'http://localhost');
    const safeLogPath = url.pathname.replace(/[\r\n\t\x00-\x1f\x7f]/g, '');
    return { path: url.pathname, safeLogPath };
  } catch {
    return { path: '', safeLogPath: '<invalid>' };
  }
}

/**
 * Envia una respuesta HTTP con cabeceras de seguridad estandar.
 * @param {http.ServerResponse} res
 * @param {number} statusCode
 * @param {string} contentType
 * @param {string} body
 * @param {boolean} headOnly
 */
function sendResponse(res, statusCode, contentType, body, headOnly) {
  const buffer = Buffer.from(body, 'utf8');
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    'Content-Type': contentType,
    'Content-Length': buffer.length
  });
  res.end(headOnly ? undefined : buffer);
}

/**
 * Manejador principal de peticiones HTTP.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
function handleRequest(req, res) {
  try {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      req.resume();
      res.setHeader('Allow', 'GET, HEAD');
      sendResponse(
        res,
        405,
        'application/json; charset=utf-8',
        JSON.stringify({ error: 'Metodo no permitido' }),
        false
      );
      return;
    }

    const headOnly = method === 'HEAD';
    const { path } = parseRequestPath(req.url);

    if (path === '/') {
      sendResponse(res, 200, 'text/html; charset=utf-8', HOME_HTML, headOnly);
      return;
    }

    if (path === '/health') {
      sendResponse(
        res,
        200,
        'application/json; charset=utf-8',
        JSON.stringify({ status: 'ok' }),
        headOnly
      );
      return;
    }

    sendResponse(
      res,
      404,
      'application/json; charset=utf-8',
      JSON.stringify({ error: 'Recurso no encontrado' }),
      headOnly
    );
  } catch (err) {
    console.error('Error procesando solicitud:', err && err.message ? err.message : 'Error interno');
    if (!res.headersSent) {
      sendResponse(
        res,
        500,
        'application/json; charset=utf-8',
        JSON.stringify({ error: 'Error interno del servidor' }),
        false
      );
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

/**
 * Crea y configura la instancia del servidor HTTP con limites de tiempo seguros.
 * @returns {http.Server}
 */
function createServer() {
  const server = http.createServer(handleRequest);
  server.requestTimeout = 10000;
  server.headersTimeout = 5000;
  server.keepAliveTimeout = 5000;
  return server;
}

if (require.main === module) {
  const port = resolvePort(process.env.PORT);
  const host = '0.0.0.0';
  const server = createServer();

  server.on('error', (err) => {
    console.error('No se pudo iniciar el servidor:', err.message);
    process.exitCode = 1;
  });

  server.listen(port, host, () => {
    console.log(`Servidor escuchando en http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { createServer, resolvePort, parseRequestPath };
