import fs from 'node:fs';
import { execSync } from 'node:child_process';

function parseXmlEntries(xmlText) {
  const entries = new Map();
  const regex = /<entry\s+key=['"]([^'"]+)['"]\s*>([\s\S]*?)<\/entry>/gi;
  let match;
  while ((match = regex.exec(xmlText)) !== null) {
    entries.set(match[1].trim(), match[2].trim());
  }
  return entries;
}

function writeXmlEntries(xmlText, entriesMap) {
  let updated = xmlText;

  for (const [key, value] of entriesMap.entries()) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const entryPattern = new RegExp(
      `(<entry\\s+key=['"]${escapedKey}['"]\\s*>)([\\s\\S]*?)(<\\/entry>)`,
      'i'
    );

    if (entryPattern.test(updated)) {
      updated = updated.replace(entryPattern, `$1${value}$3`);
    } else {
      const closingTag = '</properties>';
      const newEntry = `    <entry key='${key}'>${value}</entry>\n`;
      updated = updated.includes(closingTag)
        ? updated.replace(closingTag, `${newEntry}${closingTag}`)
        : `${updated}\n${newEntry}`;
    }
  }

  return updated;
}

export function syncPortsToXml({ xmlPath, portsList = [], restartCommand = '' }) {
  if (!xmlPath || !fs.existsSync(xmlPath)) {
    throw new Error('Configuration file was not found.');
  }

  const originalXml = fs.readFileSync(xmlPath, 'utf8');
  const entries = parseXmlEntries(originalXml);

  for (const item of portsList) {
    const protocol = String(item?.name || item?.protocol || '').trim();
    const mainPort = Number(item?.port);
    const isActive = item?.active !== false;

    if (!protocol) continue;

    if (isActive && Number.isInteger(mainPort) && mainPort >= 1 && mainPort <= 65535) {
      entries.set(`${protocol}.port`, String(mainPort));
    } else {
      entries.delete(`${protocol}.port`);
    }

    for (const key of Array.from(entries.keys())) {
      if (key.startsWith(`${protocol}.childPort.`) || key.startsWith(`${protocol}.subPort.`)) {
        entries.delete(key);
      }
    }

    const childPorts = Array.isArray(item?.childPorts) ? item.childPorts : [];
    childPorts.forEach((child, index) => {
      const childPort = Number(child?.port);
      if (isActive && Number.isInteger(childPort) && childPort >= 1 && childPort <= 65535) {
        entries.set(`${protocol}.childPort.${index + 1}`, String(childPort));
      }
    });
  }

  const updatedXml = writeXmlEntries(originalXml, entries);
  fs.writeFileSync(xmlPath, updatedXml, 'utf8');

  if (restartCommand && restartCommand.trim()) {
    execSync(restartCommand.trim(), { stdio: 'ignore' });
  }

  return { ok: true, message: 'Port settings saved to configuration file.' };
}

if (process.argv[1] && process.argv[1].endsWith('sync-ports-xml.js')) {
  const [, , xmlArg, jsonArg, restartArg] = process.argv;
  if (!xmlArg || !jsonArg) {
    console.log('Usage: node sync-ports-xml.js <path-to-xml> <path-to-ports-json> [restart-command]');
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(jsonArg, 'utf8'));
  const list = Array.isArray(parsed) ? parsed : parsed?.ports || [];
  const result = syncPortsToXml({
    xmlPath: xmlArg,
    portsList: list,
    restartCommand: restartArg || '',
  });
  console.log(result.message);
}
