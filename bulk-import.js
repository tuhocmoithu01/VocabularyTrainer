import { importVocabularyBatch, normalizeWordKey } from './storage.js?v=20261212-8';
import { getFirestoreHelpers, getVocabularyCollection } from './data-access.js';
import { getCurrentLanguage } from './language-manager.js';

const fileInput = document.getElementById('bulk-import-file');
const previewButton = document.getElementById('bulk-import-preview');
const lesson21Button = document.getElementById('bulk-import-load-lesson21');
const commitButton = document.getElementById('bulk-import-commit');
const status = document.getElementById('bulk-import-status');
const previewTable = document.getElementById('bulk-import-preview-table');
let parsedEntries = [];
let previewSourceName = '';

async function preparePreview(rows, sourceName) {
  if (!rows.length || rows.some((row) => !row.word || !row.meaning)) {
    throw new Error('Tệp trống hoặc có dòng thiếu từ/nghĩa.');
  }
  const language = getCurrentLanguage();
  const { db, collection, getDocs } = await getFirestoreHelpers(language);
  const snapshot = await getDocs(collection(db, getVocabularyCollection(language)));
  if (snapshot.metadata?.fromCache === true) {
    throw new Error('Không xác minh được dữ liệu mới nhất từ Firestore; chưa thể xem trước.');
  }
  const existingWords = snapshot.docs.map((item) => ({ ...item.data(), docId: item.id }));
  parsedEntries = rows;
  previewSourceName = sourceName;
  const counts = renderPreview(rows, existingWords);
  status.classList.remove('is-error');
  status.textContent = `Đã đọc ${sourceName}; Firestore hiện có ${existingWords.length} mục. Xem trước mới nhất đã sẵn sàng.`;
  status.dataset.addCount = String(counts.addCount);
}

function loadBrowserScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-import-library="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', () => reject(new Error(`Không tải được thư viện: ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.importLibrary = src;
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      resolve();
    }, { once: true });
    script.addEventListener('error', () => reject(new Error(`Không tải được thư viện: ${src}`)), { once: true });
    document.head.appendChild(script);
  });
}

async function extractSpreadsheet(file) {
  await loadBrowserScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
  if (!window.XLSX) throw new Error('Không khởi tạo được trình đọc Excel.');
  const workbook = window.XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const rows = [];
  workbook.SheetNames.forEach((sheetName) => {
    const sheetRows = window.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
    sheetRows.forEach((row) => rows.push({ ...row, sheet: sheetName }));
  });
  return normalizeStructuredRows(rows);
}

async function extractDocx(file) {
  await loadBrowserScript('https://cdn.jsdelivr.net/npm/mammoth@1.10.0/mammoth.browser.min.js');
  if (!window.mammoth) throw new Error('Không khởi tạo được trình đọc Word.');
  const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return parsePlainText(result.value, 'docx');
}

async function extractPdf(file) {
  const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str).join(' '));
  }
  return parsePlainText(pages.join('\n'), 'pdf');
}

async function extractPptx(file) {
  await loadBrowserScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');
  if (!window.JSZip) throw new Error('Không khởi tạo được trình đọc PowerPoint.');
  const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => Number(a.match(/(\d+)/)?.[1] || 0) - Number(b.match(/(\d+)/)?.[1] || 0));
  const slides = [];
  for (const slideName of slideNames) {
    const xml = await zip.files[slideName].async('text');
    const texts = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
      .map((match) => match[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim())
      .filter(Boolean);
    slides.push(texts.join(' | '));
  }
  return parsePlainText(slides.join('\n'), 'pptx');
}

function splitCsvLine(line) {
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"' && quoted) { cell += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { cells.push(cell.trim()); cell = ''; }
    else cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

function normalizeStructuredRows(rows) {
  const aliases = {
    term: 'word',
    vocabulary: 'word',
    headword: 'word',
    english: 'word',
    translation: 'meaning',
    vietnamese: 'meaning',
    meaning_vi: 'meaning',
    english_definition: 'definition',
    part_of_speech: 'pos',
    pos: 'pos',
    source_page: 'page',
    lesson_number: 'lesson',
  };

  return rows.map((row) => {
    const normalized = {};
    Object.entries(row).forEach(([key, value]) => {
      const normalizedKey = String(key).toLowerCase().trim().replace(/[\s-]+/g, '_');
      normalized[aliases[normalizedKey] || normalizedKey] = value;
    });
    return {
      ...normalized,
      word: String(normalized.word || normalized.term || normalized.vocabulary || '').trim(),
      meaning: String(normalized.meaning || normalized.translation || normalized.meaning_vi || '').trim(),
      ipa: String(normalized.ipa || '').trim(),
      type: /phrase|collocation|cụm/i.test(String(normalized.type || normalized.pos || '')) ? 'Phrase' : 'Word',
      lesson: Number(normalized.lesson || normalized.lessonNumber || 0) || null,
      page: Number(normalized.page || normalized.sourcePage || 0) || null,
      definition: String(normalized.definition || normalized.english_definition || '').trim(),
      pos: String(normalized.pos || normalized.part_of_speech || '').trim(),
    };
  });
}

function parsePlainText(text, fileName) {
  const extension = String(fileName).split('.').pop()?.toLowerCase() || '';
  if (/^\s*[\[{]/.test(text)) {
    const payload = JSON.parse(text);
    const rows = Array.isArray(payload) ? payload : payload.entries;
    if (!Array.isArray(rows)) throw new Error('JSON cần là một mảng hoặc có thuộc tính entries.');
    return normalizeStructuredRows(rows);
  }

  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];

  if (extension === 'tsv') {
    const hasHeader = isLikelyHeader(lines[0], 'tab');
    const header = hasHeader
      ? splitTsvLine(lines.shift()).map((value) => value.toLowerCase().trim())
      : ['word', 'meaning', 'ipa', 'pos', 'example'];
    return normalizeStructuredRows(lines.map((line) => Object.fromEntries(splitTsvLine(line).map((value, index) => [header[index] || `column${index + 1}`, value]))));
  }

  if (extension === 'scsv') {
    const hasHeader = isLikelyHeader(lines[0], 'semicolon');
    const header = hasHeader
      ? splitScsvLine(lines.shift()).map((value) => value.toLowerCase().trim())
      : ['word', 'meaning', 'ipa', 'pos', 'example'];
    return normalizeStructuredRows(lines.map((line) => Object.fromEntries(splitScsvLine(line).map((value, index) => [header[index] || `column${index + 1}`, value]))));
  }

  if (extension === 'md' && lines.some((line) => line.includes('|'))) {
    const dataLines = lines.filter((line) => line.includes('|') && line.replace(/[|:\s-]/g, '') !== '');
    if (dataLines.length >= 1) {
      const header = dataLines.shift().split('|').map((value) => value.trim()).filter(Boolean);
      return normalizeStructuredRows(dataLines.map((line) => {
        const cleaned = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((value) => value.trim());
        return Object.fromEntries(cleaned.map((value, index) => [header[index] || `column${index + 1}`, value]));
      }));
    }
  }

  if (['csv', 'txt', 'md'].includes(extension)) {
    const hasHeader = isLikelyHeader(lines[0], 'comma');
    const header = hasHeader
      ? splitCsvLine(lines.shift()).map((value) => value.toLowerCase().trim())
      : ['word', 'meaning', 'ipa', 'pos', 'example'];
    if (lines.some((line) => line.includes(','))) {
      return normalizeStructuredRows(lines
        .filter((line) => !/^[-| ]+$/.test(line))
        .map((line) => Object.fromEntries(splitCsvLine(line).map((value, index) => [header[index] || `column${index + 1}`, value.replace(/^\||\|$/g, '')]))));
    }
  }

  return lines.map((line) => {
    let cells = line.includes('|')
      ? line.split('|').map((value) => value.trim())
      : line.includes('\t')
        ? line.split('\t').map((value) => value.trim())
        : line.includes(';')
          ? line.split(';').map((value) => value.trim())
          : [line];
    return normalizeStructuredRows([{
      word: cells[0],
      meaning: cells[1] || '',
      ipa: cells[2] || '',
      pos: cells[3] || '',
      example: cells[4] || '',
      type: /phrase|collocation/i.test(cells[3] || '') ? 'Phrase' : 'Word',
    }])[0];
  });
}

async function parseImportText(textOrFile, fileName) {
  const extension = fileName.split('.').pop()?.toLowerCase() || '';
  if (typeof textOrFile === 'string') return parsePlainText(textOrFile, fileName);
  if (typeof textOrFile !== 'string') {
    if (['xlsx', 'xls'].includes(extension)) return extractSpreadsheet(textOrFile);
    if (extension === 'docx') return extractDocx(textOrFile);
    if (extension === 'pdf') return extractPdf(textOrFile);
    if (extension === 'pptx') return extractPptx(textOrFile);
  }
  return parsePlainText(await textOrFile.text(), fileName);
}

function splitTsvLine(line) {
  return line.split('\t').map((value) => value.trim());
}

function splitScsvLine(line) {
  return line.split(';').map((value) => value.trim());
}

function isLikelyHeader(line, separator) {
  const values = separator === 'tab'
    ? splitTsvLine(line)
    : separator === 'semicolon'
      ? splitScsvLine(line)
      : splitCsvLine(line);
  if (values.length < 2) return false;
  const knownHeaders = new Set([
    'word', 'term', 'vocabulary', 'headword', 'meaning', 'translation',
    'meaning_vi', 'ipa', 'type', 'pos', 'part_of_speech', 'example',
    'definition', 'english_definition', 'topic', 'subtopic', 'sub_topic',
  ]);
  return values.some((value) => knownHeaders.has(String(value).toLowerCase().trim().replace(/[\s-]+/g, '_')));
}

function renderPreview(rows, existingWords) {
  const exact = new Set(existingWords.map((entry) => normalizeWordKey(entry.word)));
  const seen = new Set();
  let addCount = 0;
  let duplicateCount = 0;
  const body = rows.map((row) => {
    const key = normalizeWordKey(row.word);
    const duplicate = exact.has(key) || seen.has(key);
    if (duplicate) duplicateCount += 1;
    else addCount += 1;
    seen.add(key);
    return `<tr><td>${escapeHtml(row.word)}</td><td>${escapeHtml(row.meaning)}</td><td>${escapeHtml(row.ipa || '—')}</td><td>${escapeHtml(row.type || 'Word')}</td><td>${duplicate ? 'Đã có / sẽ bỏ qua' : 'Mục mới'}</td></tr>`;
  }).join('');
  previewTable.innerHTML = `<p><strong>${rows.length}</strong> dòng • <strong>${addCount}</strong> mục mới • <strong>${duplicateCount}</strong> mục trùng sẽ bỏ qua</p><div class="bulk-import-table-wrap"><table><thead><tr><th>Từ/cụm từ</th><th>Nghĩa</th><th>IPA</th><th>Loại</th><th>Trạng thái</th></tr></thead><tbody>${body}</tbody></table></div>`;
  commitButton.disabled = addCount === 0;
  return { addCount, duplicateCount };
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

previewButton?.addEventListener('click', async () => {
  try {
    const file = fileInput.files?.[0];
    if (!file) throw new Error('Chọn tệp JSON, CSV hoặc TXT trước.');
    const rows = await parseImportText(file, file.name);
    await preparePreview(rows, file.name);
  } catch (error) {
    parsedEntries = [];
    commitButton.disabled = true;
    status.classList.add('is-error');
    status.textContent = `Import chưa chạy: ${error.message}`;
  }
});

lesson21Button?.addEventListener('click', async () => {
  lesson21Button.disabled = true;
  previewButton.disabled = true;
  parsedEntries = [];
  commitButton.disabled = true;
  previewTable.innerHTML = '';
  status.classList.remove('is-error');
  status.textContent = 'Đang nạp dữ liệu Lesson 21 từ thư mục Vocabulary Trainer…';
  try {
    const response = await fetch(new URL('./lesson21-import.json', document.baseURI), { cache: 'no-store' });
    if (!response.ok) throw new Error(`Không đọc được JSON Lesson 21 (HTTP ${response.status}).`);
    const payload = await response.text();
    const rows = parsePlainText(payload, 'lesson21-import.json');
    if (rows.some((row) => Number(row.lesson) !== 21)) throw new Error('JSON có mục không thuộc Lesson 21.');
    await preparePreview(rows, 'Lesson 21 · TCL700L_L21_P2_Taxes.pptx');
  } catch (error) {
    parsedEntries = [];
    commitButton.disabled = true;
    status.classList.add('is-error');
    status.textContent = `Chưa thể xem trước: ${error.message}`;
  } finally {
    lesson21Button.disabled = false;
    previewButton.disabled = false;
  }
});

commitButton?.addEventListener('click', async () => {
  if (!parsedEntries.length) return;
  commitButton.disabled = true;
  previewButton.disabled = true;
  status.textContent = `Đang ghi dữ liệu từ ${previewSourceName} qua kết nối Trainer…`;
  try {
    const result = await importVocabularyBatch(parsedEntries);
    status.classList.remove('is-error');
    status.textContent = `Hoàn tất: thêm ${result.added.length}, bỏ qua ${result.skipped.length}; Firestore ${result.beforeCount} → ${result.afterCount}. Đã đọc lại và đối chiếu các trường.`;
    status.dataset.result = JSON.stringify(result);
    parsedEntries = [];
    previewTable.insertAdjacentHTML('beforeend', `<p class="bulk-import-success">Đã xác minh ${result.added.length} bản ghi sau khi ghi. Tải lại trang sẽ đồng bộ danh sách.</p>`);
  } catch (error) {
    status.textContent = `Import thất bại hoặc chưa xác minh được: ${error.message}`;
    status.classList.add('is-error');
    commitButton.disabled = false;
  } finally {
    previewButton.disabled = false;
  }
});

fileInput?.addEventListener('change', () => {
  parsedEntries = [];
  previewTable.innerHTML = '';
  commitButton.disabled = true;
  status.textContent = fileInput.files?.[0] ? `Đã chọn ${fileInput.files[0].name}; nhấn Xem trước để kiểm tra.` : '';
});

const dropzone = document.querySelector('.bulk-import-dropzone');
if (dropzone) {
  for (const eventName of ['dragenter', 'dragover']) {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.add('is-dragging');
    });
  }
  for (const eventName of ['dragleave', 'drop']) {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.remove('is-dragging');
    });
  }
  dropzone.addEventListener('drop', (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (!file || !fileInput) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
