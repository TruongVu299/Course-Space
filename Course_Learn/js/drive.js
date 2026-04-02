import { DRIVE_API_KEY } from './firebase-config.js';

const BASE = 'https://www.googleapis.com/drive/v3';

// List files/folders trong 1 folder
async function listFolderContents(folderId, mimeTypeFilter = null) {
  let q = `'${folderId}' in parents and trashed = false`;
  if (mimeTypeFilter) q += ` and mimeType = '${mimeTypeFilter}'`;
  const params = new URLSearchParams({
    q,
    key: DRIVE_API_KEY,
    fields: 'files(id,name,mimeType,size,videoMediaMetadata)',
    orderBy: 'name',
    pageSize: 1000
  });
  const res = await fetch(`${BASE}/files?${params}`);
  if (!res.ok) throw new Error(`Drive API error: ${res.status}`);
  const data = await res.json();
  return data.files || [];
}

// Lấy metadata 1 file
async function getFileMetadata(fileId) {
  const params = new URLSearchParams({ key: DRIVE_API_KEY, fields: 'id,name,mimeType,size' });
  const res = await fetch(`${BASE}/files/${fileId}?${params}`);
  if (!res.ok) throw new Error(`Drive API error: ${res.status}`);
  return res.json();
}

// Fetch nội dung text của file (dùng cho .srt)
async function getFileContent(fileId) {
  const params = new URLSearchParams({ key: DRIVE_API_KEY, alt: 'media' });
  const res = await fetch(`${BASE}/files/${fileId}?${params}`);
  if (!res.ok) throw new Error(`Cannot fetch file: ${res.status}`);
  return res.text();
}

// URL embed iframe cho video
function buildEmbedUrl(fileId) {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

// URL download trực tiếp
function buildDownloadUrl(fileId) {
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

// Group files theo prefix số trong 1 section — hỗ trợ tùy chỉnh pattern
function groupLessonFiles(files, opts = {}) {
  const srtEn   = opts.srtEn   || ['_en'];
  const srtVi   = opts.srtVi   || ['_vi'];
  const srtViEn = opts.srtViEn || ['_vi-en', '_vi_en'];
  const resExts = new Set(opts.resExts || ['pdf', 'html', 'doc', 'docx', 'pptx', 'zip']);

  const groups = {};
  const unmatched = []; // files không nhận diện được prefix

  for (const file of files) {
    const match = file.name.match(/^(\d+)/); // match bất kỳ số đứng đầu
    if (!match) { unmatched.push(file); continue; }

    const prefix = match[1].padStart(3, '0'); // chuẩn hóa về 3 chữ số
    if (!groups[prefix]) groups[prefix] = { prefix, video: null, srtEn: null, srtVi: null, srtViEn: null, resources: [], rawName: '', duration: 0 };

    const lower  = file.name.toLowerCase();
    const ext    = lower.split('.').pop();
    const noExt  = lower.replace(/\.[^.]+$/, '');

    if (ext === 'mp4') {
      groups[prefix].video = file;
      groups[prefix].rawName = file.name.replace(/^\d+\s*[-_.]?\s*/, '').replace(/\.mp4$/i, '').trim();
      const ms = file.videoMediaMetadata?.durationMillis;
      if (ms) groups[prefix].duration = Math.round(Number(ms) / 1000);
    } else if (ext === 'srt') {
      if      (srtViEn.some(s => noExt.includes(s))) groups[prefix].srtViEn = file;
      else if (srtVi  .some(s => noExt.includes(s))) groups[prefix].srtVi   = file;
      else if (srtEn.length === 0 || srtEn.some(s => s === '' || noExt.includes(s))) groups[prefix].srtEn = file;
      // srtEn là fallback: bất kỳ .srt nào không khớp vi/vi-en đều là EN
    } else if (resExts.has(ext)) {
      groups[prefix].resources.push(file);
    } else {
      unmatched.push(file);
    }
  }

  // Fallback: nếu không có MP4, lấy tên từ file resource đầu tiên (html/pdf/...)
  for (const g of Object.values(groups)) {
    if (!g.rawName && g.resources.length > 0) {
      const first = g.resources[0];
      g.rawName = first.name
        .replace(/^\d+\s*[-_.]?\s*/, '')   // bỏ prefix số
        .replace(/\.[^.]+$/, '')            // bỏ extension
        .trim();
    }
  }

  const lessons = Object.values(groups).sort((a, b) => a.prefix.localeCompare(b.prefix));
  lessons._unmatched = unmatched;
  return lessons;
}

// Scan toàn bộ course folder → trả về cấu trúc cây
async function scanCourseFolder(courseFolderId, opts = {}) {
  const FOLDER_MIME = 'application/vnd.google-apps.folder';
  const sections = await listFolderContents(courseFolderId, FOLDER_MIME);
  const result = [];
  for (const section of sections) {
    const files = await listFolderContents(section.id);
    const lessons = groupLessonFiles(files, opts);
    result.push({ id: section.id, name: section.name, lessons });
  }
  return result;
}

// Scan 1 section folder đơn lẻ → trả về danh sách lessons
async function scanSectionFolder(folderId, opts = {}) {
  const files = await listFolderContents(folderId);
  return groupLessonFiles(files, opts);
}

export {
  listFolderContents,
  getFileMetadata,
  getFileContent,
  buildEmbedUrl,
  buildDownloadUrl,
  scanCourseFolder,
  scanSectionFolder,
  groupLessonFiles
};
