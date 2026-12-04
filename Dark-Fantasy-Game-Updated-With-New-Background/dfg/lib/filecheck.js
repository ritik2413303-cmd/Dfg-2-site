// Detects real file type from magic bytes so a renamed/forged Content-Type cannot sneak through.
function sniff(buf) {
  const b = Buffer.from(buf);
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 12 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.length > 5 && b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  return null;
}
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const MAX = 5 * 1024 * 1024;
async function checkUpload(file) { // returns {mime, ext, buf} or null
  if (!file || typeof file.arrayBuffer !== "function" || file.size > MAX || file.size < 16) return null;
  const buf = Buffer.from(await file.arrayBuffer()); const mime = sniff(buf);
  if (!mime || mime !== file.type) return null;
  return { mime, ext: EXT[mime], buf };
}
module.exports = { sniff, checkUpload, MAX };
