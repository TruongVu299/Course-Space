// Parse chuỗi .srt thô → Array<{index, startSec, endSec, startTime, text}>
function parseSRT(raw) {
  const blocks = raw.trim().replace(/\r\n/g, '\n').split(/\n\n+/);
  const result = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 3) continue;

    const index = parseInt(lines[0]);
    const timeLine = lines[1];
    const text = lines.slice(2).join(' ').replace(/<[^>]+>/g, '').trim();

    const timeMatch = timeLine.match(
      /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/
    );
    if (!timeMatch) continue;

    const toSec = (h, m, s, ms) => +h * 3600 + +m * 60 + +s + +ms / 1000;
    const startSec = toSec(timeMatch[1], timeMatch[2], timeMatch[3], timeMatch[4]);
    const endSec   = toSec(timeMatch[5], timeMatch[6], timeMatch[7], timeMatch[8]);

    result.push({ index, startSec, endSec, startTime: formatTime(startSec), text });
  }

  return result;
}

// Giây → "MM:SS"
function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export { parseSRT, formatTime };
