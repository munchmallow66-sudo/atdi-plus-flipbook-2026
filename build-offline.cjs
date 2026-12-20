const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const readProjectFile = (name) => fs.readFileSync(path.join(root, name), "utf8");
const assets = new Map();
const mimeTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp"
};
const pages = readProjectFile("pages.js").replace(/(["'])(\.\/assets\/[^"'\r\n]+)\1/g, (_, quote, source) => {
  if (!assets.has(source)) {
    const type = mimeTypes[path.extname(source).toLowerCase()];
    if (!type) throw new Error("Unsupported offline image format: " + source);

    const assetsDirectory = path.join(root, "assets");
    const filename = path.resolve(root, source);
    const relative = path.relative(assetsDirectory, filename);
    if (relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
      throw new Error("Image falls outside the assets folder: " + source);
    }

    const image = fs.readFileSync(filename);
    assets.set(source, "data:" + type + ";base64," + image.toString("base64"));
  }
  return "offlineImages[" + JSON.stringify(source) + "]";
});
if (!assets.size) throw new Error("No images were found in pages.js.");

function substitute(html, marker, replacement) {
  if (html.split(marker).length !== 2) throw new Error("Expected one HTML marker: " + marker);
  return html.replace(marker, () => replacement);
}

let html = readProjectFile("index.html");
const style = readProjectFile("flipbook.css").replace(/<\/style/gi, "<\\/style");
const pdfLink = html.match(/\bid="download-pdf"[^>]*\bhref="(\.\/output\/pdf\/[^"]+\.pdf)"/);
if (!pdfLink) throw new Error("The PDF download link is missing.");
const pdf = fs.readFileSync(path.join(root, pdfLink[1]));
if (pdf.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("The PDF download is not a PDF file.");
const scripts = [
  "const offlinePdfBase64 = " + JSON.stringify(pdf.toString("base64")) + ";",
  "const offlineImages = " + JSON.stringify(Object.fromEntries(assets), null, 2) + ";",
  pages,
  readProjectFile("flipbook.js")
].join("\n\n").replace(/<\/script/gi, "<\\/script");

html = substitute(html, '  <link rel="stylesheet" href="./flipbook.css">', "<style>\n" + style + "\n</style>");
html = substitute(html, '  <script src="./pages.js" defer></script>', "");
html = substitute(html, '  <script src="./flipbook.js" defer></script>', "");
html = substitute(html, 'href="' + pdfLink[1] + '"', 'href="#download-pdf"');
html = substitute(html, "</body>", "<script>\n" + scripts + "\n</script>\n</body>");

const directory = path.join(root, "offline");
const destination = path.join(directory, "ATDI_Plus_Flipbook_Offline.html");
fs.mkdirSync(directory, { recursive: true });
fs.writeFileSync(destination, html, "utf8");
console.log("Built " + path.relative(root, destination) + " with " + assets.size + " embedded original images.");
