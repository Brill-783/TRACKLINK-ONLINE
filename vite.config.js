import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

const DEFAULT_BACKEND_URL = 'http://89.167.117.37:8082';
const DEFAULT_BACKEND_WS_URL = 'ws://89.167.117.37:8082';

function parseXmlEntries(xmlText) {
  const entries = new Map();
  const regex = /<entry\s+key=['"]([^'"]+)['"]\s*>([\s\S]*?)<\/entry>/gi;
  let match;
  while ((match = regex.exec(xmlText)) !== null) {
    entries.set(match[1].trim(), match[2].trim());
  }
  return entries;
}

function serializeXmlEntries(xmlText, entriesMap) {
  let updated = xmlText;
  for (const [key, value] of entriesMap.entries()) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const entryRegex = new RegExp(
      `(<entry\\s+key=['"]${escapedKey}['"]\\s*>)[\\s\\S]*?(<\\/entry>)`,
      'i'
    );
    if (entryRegex.test(updated)) {
      updated = updated.replace(entryRegex, `$1${value}$2`);
    } else {
      const closingTag = '</properties>';
      const newLine = `    <entry key='${key}'>${value}</entry>\n`;
      if (updated.includes(closingTag)) {
        updated = updated.replace(closingTag, `${newLine}${closingTag}`);
      } else {
        updated += `\n${newLine}`;
      }
    }
  }
  return updated;
}

function buildPortsFromEntries(entries) {
  const portMap = new Map();
  for (const [key, val] of entries.entries()) {
    const mainMatch = key.match(/^([a-zA-Z0-9_-]+)\.port$/);
    if (mainMatch) {
      const protocol = mainMatch[1];
      const portNum = Number(val);
      if (!portMap.has(protocol)) {
        portMap.set(protocol, {
          id: protocol,
          name: protocol,
          port: Number.isFinite(portNum) ? portNum : 0,
          active: Number.isFinite(portNum) && portNum > 0,
          extra: [],
          childPorts: [],
          allowInvalidCoordinates: false,
        });
      } else {
        const existing = portMap.get(protocol);
        existing.port = Number.isFinite(portNum) ? portNum : existing.port;
        existing.active = Number.isFinite(portNum) && portNum > 0;
      }
    }
  }
  for (const [key, val] of entries.entries()) {
    const childMatch = key.match(/^([a-zA-Z0-9_-]+)\.(?:childPort|subPort)\.(\d+)$/);
    if (childMatch) {
      const [, protocol, idxStr] = childMatch;
      const portNum = Number(val);
      if (portMap.has(protocol) && Number.isFinite(portNum) && portNum > 0) {
        portMap.get(protocol).childPorts.push({
          name: `${protocol}-sub-${idxStr}`,
          port: portNum,
        });
      }
    }
  }
  return Array.from(portMap.values());
}

function portsApiPlugin(xmlPath, restartCmd) {
  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        try {
          resolve(raw ? JSON.parse(raw) : {});
        } catch {
          reject(new Error('Invalid request data.'));
        }
      });
      req.on('error', reject);
    });
  const triggerRestart = () =>
    new Promise((resolve) => {
      if (!restartCmd) return resolve();
      exec(restartCmd, () => resolve());
    });
  const handler = async (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];
    if (!urlPath.startsWith('/api/ports')) {
      return next();
    }
    res.setHeader('Content-Type', 'application/json');
    try {
      if (!xmlPath || !fs.existsSync(xmlPath)) {
        res.statusCode = 404;
        return res.end(JSON.stringify({ message: 'Port configuration file was not found.' }));
      }
      const xmlContent = fs.readFileSync(xmlPath, 'utf8');
      const entries = parseXmlEntries(xmlContent);
      if (req.method === 'GET') {
        const ports = buildPortsFromEntries(entries);
        res.statusCode = 200;
        return res.end(JSON.stringify({ ports }));
      }
      if (req.method === 'POST' || req.method === 'PUT') {
        const body = await readBody(req);
        const protocol = String(body.name || body.protocol || '').trim();
        const portNum = Number(body.port);
        if (!protocol || !Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ message: 'Please provide a valid name and port number.' }));
        }
        if (body.active === false) {
          entries.delete(`${protocol}.port`);
        } else {
          entries.set(`${protocol}.port`, String(portNum));
        }
        for (const key of Array.from(entries.keys())) {
          if (key.startsWith(`${protocol}.childPort.`) || key.startsWith(`${protocol}.subPort.`)) {
            entries.delete(key);
          }
        }
        const children = Array.isArray(body.childPorts) ? body.childPorts : [];
        children.forEach((child, idx) => {
          const childPort = Number(child?.port);
          if (Number.isInteger(childPort) && childPort >= 1 && childPort <= 65535) {
            entries.set(`${protocol}.childPort.${idx + 1}`, String(childPort));
          }
        });
        const nextXml = serializeXmlEntries(xmlContent, entries);
        fs.writeFileSync(xmlPath, nextXml, 'utf8');
        await triggerRestart();
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: true, message: 'Port settings saved.' }));
      }
      res.statusCode = 405;
      return res.end(JSON.stringify({ message: 'Method not allowed.' }));
    } catch (err) {
      res.statusCode = 500;
      return res.end(
        JSON.stringify({
          message: String(err?.message || 'Unable to update port settings.').replace(/traccar/gi, 'port service'),
        })
      );
    }
  };
  return {
    name: 'ports-xml-api',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

function mediaAssetsPlugin() {
  const mediaDir = path.resolve(process.cwd(), 'public', 'assets', 'media');
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }
  const PREFIX_MAP = {
    frontpageLogo: 'header-logo',
    headerLogo: 'header-logo',
    favicon: 'favicon',
    loginLogo: 'login-logo',
    backgroundImage: 'login-wallpaper',
    loginWallpaper: 'login-wallpaper',
  };
  const MAX_SIZES = {
    favicon: 512 * 1024,
    frontpageLogo: 3 * 1024 * 1024,
    headerLogo: 3 * 1024 * 1024,
    loginLogo: 3 * 1024 * 1024,
    backgroundImage: 8 * 1024 * 1024,
    loginWallpaper: 8 * 1024 * 1024,
  };
  const detectTypeAndExtension = (buffer, filename = '') => {
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { mime: 'image/png', ext: 'png' };
    }
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return { mime: 'image/jpeg', ext: 'jpg' };
    }
    if (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return { mime: 'image/webp', ext: 'webp' };
    }
    if (
      buffer.length >= 4 &&
      ((buffer[0] === 0x00 &&
        buffer[1] === 0x00 &&
        buffer[2] === 0x01 &&
        buffer[3] === 0x00) ||
        (buffer[0] === 0x00 &&
          buffer[1] === 0x00 &&
          buffer[2] === 0x02 &&
          buffer[3] === 0x00))
    ) {
      return { mime: 'image/x-icon', ext: 'ico' };
    }
    if (buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'GIF8') {
      return { mime: 'image/gif', ext: 'gif' };
    }
    const textSample = buffer
      .subarray(0, 1024)
      .toString('utf8')
      .trim()
      .toLowerCase();
    if (textSample.includes(String.fromCharCode(60) + 'svg') && !textSample.includes(String.fromCharCode(60) + 'script')) {
      return { mime: 'image/svg+xml', ext: 'svg' };
    }
    const extFromFilename = path
      .extname(filename || '')
      .toLowerCase()
      .replace('.', '');
    if (['png', 'jpg', 'jpeg', 'webp', 'ico', 'svg'].includes(extFromFilename)) {
      const mimeExtension = extFromFilename === 'jpg' ? 'jpeg' : extFromFilename;
      return {
        mime: `image/${mimeExtension}`,
        ext: extFromFilename === 'jpeg' ? 'jpg' : extFromFilename,
      };
    }
    return null;
  };
  const parseBody = (req) =>
    new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 20 * 1024 * 1024) {
          reject(new Error('File exceeds maximum upload threshold.'));
        }
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch {
          reject(new Error('Invalid JSON upload payload.'));
        }
      });
      req.on('error', reject);
    });
  const middlewareHandler = async (req, res, next) => {
    const url = req.url || '';
    if (url.startsWith('/api/media/upload') && req.method === 'POST') {
      try {
        const body = await parseBody(req);
        const { key, fileData, filename } = body;
        if (!key || !PREFIX_MAP[key]) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          return res.end(
            JSON.stringify({ error: `Invalid media asset key: ${key}` })
          );
        }
        if (!fileData || typeof fileData !== 'string') {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          return res.end(
            JSON.stringify({ error: 'No image file payload provided.' })
          );
        }
        const base64Index = fileData.indexOf('base64,');
        const rawBase64 =
          base64Index !== -1 ? fileData.slice(base64Index + 7) : fileData;
        const fileBuffer = Buffer.from(rawBase64, 'base64');
        const maxAllowed = MAX_SIZES[key] || 3 * 1024 * 1024;
        if (fileBuffer.length > maxAllowed) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ error: 'Image size exceeds limit.' }));
        }
        const typeInfo = detectTypeAndExtension(fileBuffer, filename);
        if (!typeInfo) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          return res.end(
            JSON.stringify({ error: 'Invalid or unsupported image file format.' })
          );
        }
        const prefix = PREFIX_MAP[key];
        const timestamp = Date.now();
        const newFilename = `${prefix}-${timestamp}.${typeInfo.ext}`;
        const newFilePath = path.join(mediaDir, newFilename);
        fs.writeFileSync(newFilePath, fileBuffer);
        const publicUrl = `/assets/media/${newFilename}?v=${timestamp}`;
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        return res.end(
          JSON.stringify({
            success: true,
            url: publicUrl,
            filename: newFilename,
          })
        );
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        return res.end(
          JSON.stringify({ error: err.message || 'Server failed.' })
        );
      }
    }
    next();
  };
  return {
    name: 'media-assets-handler',
    configureServer(server) {
      server.middlewares.use(middlewareHandler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middlewareHandler);
    },
  };
}

const proxyCommon = {
  changeOrigin: true,
  secure: false,
  cookieDomainRewrite: '',
  configure: (proxy) => {
    proxy.on('error', (err, _req, res) => {
      console.error('[vite-proxy] error:', err.message);
      if (
        res &&
        !res.headersSent &&
        typeof res.writeHead === 'function'
      ) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Backend proxy error',
            detail: err.message,
          })
        );
      }
    });
  },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendUrl = env.VITE_BACKEND_URL || DEFAULT_BACKEND_URL;
  const backendWsUrl = env.VITE_BACKEND_WS_URL || DEFAULT_BACKEND_WS_URL;
  const portsXmlPath = env.PORTS_XML_PATH || '';
  const portsRestartCmd = env.PORTS_RESTART_CMD || '';
  const extraHosts = (env.VITE_ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);
  return {
    define: {
      'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': JSON.stringify(
        env.VITE_GOOGLE_MAPS_API_KEY || ''
      ),
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      watch: {
        usePolling: true,
        interval: 500,
      },
      hmr: {
        overlay: true,
      },
      allowedHosts: ['localhost', '127.0.0.1', ...extraHosts],
      proxy: {
        '/api/mail/send': {
          ...proxyCommon,
          target: 'https://portal.tracclink.online',
          secure: true,
        },
        '/api/alert-log': {
          ...proxyCommon,
          target: 'https://portal.tracclink.online',
          secure: true,
        },
        '/api/socket': {
          ...proxyCommon,
          target: backendWsUrl,
          ws: true,
        },
        '/api': {
          ...proxyCommon,
          target: backendUrl,
        },
      },
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      allowedHosts: ['localhost', '127.0.0.1', ...extraHosts],
      proxy: {
        '/api/mail/send': {
          ...proxyCommon,
          target: 'https://portal.tracclink.online',
          secure: true,
        },
        '/api/alert-log': {
          ...proxyCommon,
          target: 'https://portal.tracclink.online',
          secure: true,
        },
        '/api/socket': {
          ...proxyCommon,
          target: backendWsUrl,
          ws: true,
        },
        '/api': {
          ...proxyCommon,
          target: backendUrl,
        },
      },
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1100,
    },
    plugins: [
      portsApiPlugin(portsXmlPath, portsRestartCmd),
      mediaAssetsPlugin(),
      svgr(),
      react(),
      VitePWA({
        workbox: {
          navigateFallbackDenylist: [/^\/api/],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        },
      }),
      viteStaticCopy({
        targets: [
          {
            src: 'node_modules/@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js',
            dest: '',
          },
        ],
      }),
    ],
  };
});