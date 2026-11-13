import fs from 'fs';
import path from 'path';

const arDir = 'messages/ar';
const enDir = 'messages/en';
const arFiles = fs.readdirSync(arDir).filter(f => f.endsWith('.json'));

const fullInventory = [];

for (const file of arFiles) {
  const arPath = path.join(arDir, file);
  const enPath = path.join(enDir, file);
  let arJson = {}, enJson = {};
  try { arJson = JSON.parse(fs.readFileSync(arPath, 'utf8')); } catch (e) { console.error('Error AR:', file, e.message); }
  if (fs.existsSync(enPath)) {
    try { enJson = JSON.parse(fs.readFileSync(enPath, 'utf8')); } catch (e) { console.error('Error EN:', file, e.message); }
  }

  const fileIssues = [];

  function analyze(arObj, enObj, prefix = '') {
    // Check all keys in AR
    for (const k of Object.keys(arObj)) {
      const arVal = arObj[k];
      const enVal = enObj ? enObj[k] : undefined;
      const keyPath = prefix ? `${prefix}.${k}` : k;

      if (typeof arVal === 'string') {
        // Condition 1: Corrupted question marks (multiple ? or ? alone)
        const hasCorruptQ = /\?{2,}/.test(arVal) || (/^[?\s\.,;:!]+$/.test(arVal.trim()) && arVal.trim().length > 1);
        // Condition 2: Replacement char \uFFFD
        const hasFffd = arVal.includes('\uFFFD');
        // Condition 3: Latin-1 Mojibake (e.g. Ø§Ù„)
        const hasMojibake = /[ØÙÚÛÃÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ]{2,}/.test(arVal);
        // Condition 4: Completely English text in Arabic file (when EN is string and AR equals EN and has English words)
        const isEnglish = typeof enVal === 'string' && arVal === enVal && /[a-zA-Z]{3,}/.test(arVal) && !arVal.includes('http') && !arVal.includes('@');

        if (hasCorruptQ || hasFffd || hasMojibake || isEnglish) {
          fileIssues.push({
            key: keyPath,
            ar: arVal,
            en: typeof enVal === 'string' ? enVal : '',
            reason: hasCorruptQ ? 'CORRUPT_QUESTION_MARKS' : hasFffd ? 'REPLACEMENT_CHAR' : hasMojibake ? 'MOJIBAKE' : 'ENGLISH_IN_ARABIC'
          });
        }
      } else if (typeof arVal === 'object' && arVal !== null) {
        analyze(arVal, typeof enVal === 'object' && enVal !== null ? enVal : {}, keyPath);
      }
    }

    // Check if any keys are missing in AR that exist in EN
    if (enObj && typeof enObj === 'object') {
      for (const k of Object.keys(enObj)) {
        if (arObj[k] === undefined) {
          const enVal = enObj[k];
          const keyPath = prefix ? `${prefix}.${k}` : k;
          if (typeof enVal === 'string') {
            fileIssues.push({
              key: keyPath,
              ar: undefined,
              en: enVal,
              reason: 'MISSING_IN_AR'
            });
          }
        }
      }
    }
  }

  analyze(arJson, enJson);
  if (fileIssues.length > 0) {
    fullInventory.push({ file, count: fileIssues.length, issues: fileIssues });
  }
}

console.log(`TOTAL AFFECTED ARABIC FILES: ${fullInventory.length}`);
for (const item of fullInventory) {
  console.log(`- ${item.file}: ${item.count} issues (${item.issues.map(i => i.reason).filter((v, i, a) => a.indexOf(v) === i).join(', ')})`);
}

fs.writeFileSync('scripts/full-translation-issues.json', JSON.stringify(fullInventory, null, 2), 'utf8');
