import fs from 'fs';
import path from 'path';

const arDir = 'messages/ar';
const enDir = 'messages/en';
const arFiles = fs.readdirSync(arDir).filter(f => f.endsWith('.json'));

const fileList = [];

for (const file of arFiles) {
  const arPath = path.join(arDir, file);
  const enPath = path.join(enDir, file);
  const arContent = fs.readFileSync(arPath, 'utf8');
  let enJson = {};
  if (fs.existsSync(enPath)) {
    try { enJson = JSON.parse(fs.readFileSync(enPath, 'utf8')); } catch (e) {}
  }

  try {
    const arJson = JSON.parse(arContent);
    const brokenKeys = [];

    function findBroken(obj, enObj, prefix = '') {
      for (const k of Object.keys(obj)) {
        const v = obj[k];
        const enV = enObj ? enObj[k] : null;
        const keyPath = prefix ? `${prefix}.${k}` : k;

        if (typeof v === 'string') {
          // Check for question marks corruption:
          // 1. Literal ??? or ?? (2 or more ? in a row)
          // 2. Only ? and spaces
          // 3. \uFFFD replacement char
          // 4. Mojibake Latin-1
          const isQCorrupt = /\?{2,}/.test(v) || /^[?\s\.,;:!]+$/.test(v.trim()) && v.trim().length > 1;
          const isFffd = v.includes('\uFFFD');
          const isMojibake = /[ØÙÚÛÃÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ]{2,}/.test(v);
          
          if (isQCorrupt || isFffd || isMojibake) {
            brokenKeys.push({
              key: keyPath,
              ar: v,
              en: typeof enV === 'string' ? enV : ''
            });
          }
        } else if (typeof v === 'object' && v !== null) {
          findBroken(v, enV, keyPath);
        }
      }
    }

    findBroken(arJson, enJson);

    if (brokenKeys.length > 0) {
      fileList.push({ file, count: brokenKeys.length, brokenKeys });
    }
  } catch (e) {
    console.error('JSON parse error in', file, e.message);
  }
}

console.log('SUMMARY OF FILES WITH CORRUPTED ARABIC:');
console.log('Total affected files:', fileList.length);
for (const item of fileList) {
  console.log(`- ${item.file}: ${item.count} broken keys`);
}

fs.writeFileSync('scripts/broken-keys.json', JSON.stringify(fileList, null, 2), 'utf8');
console.log('Wrote details to scripts/broken-keys.json');
