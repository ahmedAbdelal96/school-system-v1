import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const arDir = path.resolve(__dirname, '../messages/ar');
const enDir = path.resolve(__dirname, '../messages/en');

const arFiles = fs.readdirSync(arDir).filter(f => f.endsWith('.json'));

let totalCorruptions = 0;
const results = [];

arFiles.forEach(file => {
  const arContent = fs.readFileSync(path.join(arDir, file), 'utf8');
  let arData, enData;
  try {
    arData = JSON.parse(arContent);
  } catch(e) {
    console.error('JSON parse error in ' + file + ':', e.message);
    totalCorruptions++;
    return;
  }
  
  try {
    enData = JSON.parse(fs.readFileSync(path.join(enDir, file), 'utf8'));
  } catch(e) {
    // optional
  }

  function checkVal(val, keyPath) {
    if (typeof val === 'string') {
      // Check for:
      // 1. Two or more question marks: \?{2,}
      // 2. Question mark inside Arabic letters: [\u0600-\u06FF]\?+[\u0600-\u06FF]
      // 3. String consisting only of question marks and spaces
      // 4. Unicode replacement character \uFFFD
      // 5. UTF-8 mojibake patterns: Ø, Ù, Ã, â, etc.
      const hasDoubleQuestion = /\?{2,}/.test(val);
      const hasQuestionInArabic = /[\u0600-\u06FF]\?+[\u0600-\u06FF]/.test(val);
      const isOnlyQuestions = /^[?\s]+$/.test(val);
      const hasReplacementChar = val.includes('\uFFFD');
      const hasMojibake = /[ØÙÃ][\x80-\xFF]/.test(val);

      if (hasDoubleQuestion || hasQuestionInArabic || isOnlyQuestions || hasReplacementChar || hasMojibake) {
        results.push({
          file,
          key: keyPath,
          value: val,
          reasons: {
            hasDoubleQuestion,
            hasQuestionInArabic,
            isOnlyQuestions,
            hasReplacementChar,
            hasMojibake
          }
        });
        totalCorruptions++;
      }
    } else if (typeof val === 'object' && val !== null) {
      for (const k of Object.keys(val)) {
        checkVal(val[k], keyPath ? keyPath + '.' + k : k);
      }
    }
  }

  checkVal(arData, '');
});

console.log('Deep scan complete. Total corruptions found: ' + totalCorruptions);
if (results.length > 0) {
  console.log(JSON.stringify(results, null, 2));
}
