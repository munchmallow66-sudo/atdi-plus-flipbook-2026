const byId = (id) => document.getElementById(id);
const reader = byId("reader");
const viewport = byId("viewport");
const book = byId("book");
const contents = byId("contents");
const imageViewer = byId("image-viewer");
const narrow = matchMedia("(max-width: 760px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const pages = publication.pages;
const zoomLevels = [1, 1.25, 1.5, 2];
let active = 0;
let zoomIndex = 0;
let animation;
let swipe;
let mouseDrag;
let suppressDragClick = false;
let viewportWidth = 0;
let viewportHeight = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function addressBlock(lines) {
  const node = element("address");
  for (const line of lines) node.append(element("span", "", line));
  return node;
}

function linkList(items) {
  const links = element("p", "links");
  for (const { label, url } of items) {
    const link = element("a", "", label);
    link.href = url;
    if (url.startsWith("https://")) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    links.append(link);
  }
  return links;
}

function imageView(source, title) {
  const image = byId("viewer-image");
  image.src = source.src;
  image.alt = source.alt;
  byId("image-viewer-title").textContent = title;
  setImageSize(false);
  imageViewer.showModal();
}

function setImageSize(actualSize) {
  const frame = byId("image-viewer-frame");
  frame.classList.toggle("actual-size", actualSize);
  frame.scrollTo(0, 0);
  const control = byId("image-size");
  control.setAttribute("aria-pressed", String(actualSize));
  control.textContent = actualSize ? "Fit image" : "Actual size";
}

function buildPage(index, interactive = false) {
  const data = pages[index];
  const page = element("article", "page");
  const inner = element("div", "page-inner");
  page.append(inner);
  page.setAttribute("aria-label", `Page ${index + 1}, ${data.title}`);

  if (data.kind) {
    page.classList.add("cover", data.kind);
if (publication.logo) {
      const { src, alt, crop } = publication.logo;
      const logo = element("img", crop ? "" : "logo");
      Object.assign(logo, { src, alt, draggable: false });
      if (crop) {
        const mark = element("div", "logo-mark");
        logo.style.width = `${100 * crop.sourceWidth / crop.size}%`;
        logo.style.left = `${-100 * crop.left / crop.size}%`;
        logo.style.top = `${-100 * crop.top / crop.size}%`;
        mark.append(logo);
        inner.append(mark);
      } else {
        inner.append(logo);
      }
    }
    if (data.kind === "cover") inner.append(element("p", "edition", "Company Profile"));
    const heading = element("h2", "", "ATDI Plus");
    heading.append(element("span", "", "Institute"));
    inner.append(heading);
    if (data.kind === "cover") inner.append(element("p", "cover-year", publication.year));
    if (data.address) inner.append(addressBlock(data.address));
    if (data.links?.length) inner.append(linkList(data.links));
    return page;
  }

  if (data.tone === "dark") page.classList.add("dark");
  const header = element("header", "page-header");
  header.append(element("h2", "", data.title));
  const story = element("div", "story");
  const copy = element("div", "copy");
  if (data.byline) copy.append(element("p", "byline", data.byline));
  for (const paragraph of data.text ?? []) {
    const text = element("p", "", paragraph);
    if (data.textLanguage) text.lang = data.textLanguage;
    copy.append(text);
  }
  if (data.text?.length > 1) copy.classList.add("dense");
  if (data.figure) {
    copy.append(element("p", "figure", data.figure), element("p", "", data.figureLabel));
  }
  if (data.address) copy.append(addressBlock(data.address));
  if (data.links?.length) copy.append(linkList(data.links));
  const images = data.images ?? [];
  const placeholder = data.awaiting && (!images.length || data.address && !data.links?.length);
  if (copy.hasChildNodes()) {
    story.append(copy);
    if (images.length || placeholder) story.classList.add("split");
  }
  if (images.length) {
    const media = element("div", "media");
    if (images.length === 2) media.classList.add("pair");
    if (images.length > 2) media.classList.add("multiple");
    for (const source of images) {
      const image = element("img");
      image.src = source.src;
      image.alt = source.alt;
      image.draggable = false;
if (interactive) {
        const control = element("button", "media-control");
        control.type = "button";
        control.setAttribute("aria-label", `View image: ${source.alt}`);
        control.setAttribute("aria-haspopup", "dialog");
        control.addEventListener("click", () => imageView(source, data.title));
        control.append(image, element("span", "view-image-label", "View image"));
        media.append(control);
      } else {
        media.append(image);
      }
    }
    story.append(media);
  } else if (placeholder) {
    story.append(element("div", "media pending", data.awaiting));
  }

  if (data.address) page.classList.add("contact-page");
  if (!images.length && !placeholder) page.classList.add("text-page");
  if (images.length === 1 && !copy.hasChildNodes()) page.classList.add("poster-page");

  const folio = element("footer", "folio");
  folio.append(element("span", "", publication.name), element("span", "", String(index + 1).padStart(2, "0")));
  inner.append(header, story, folio);
  return page;
}

function visiblePages(index) {
  const last = pages.length - 1;
  if (narrow.matches || index === 0 || index === last) return [index];
  const left = index % 2 ? index : index - 1;
  return left + 1 >= last ? [left] : [left, left + 1];
}

function stopAnimation() {
  releaseMouseDrag();
  book.querySelector(".drag-preview")?.remove();
  if (animation) animation.cancel();
  animation = undefined;
  book.querySelector(".turn")?.remove();
}

function sizeBook() {
  viewportWidth = viewport.clientWidth;
  viewportHeight = viewport.clientHeight;
  const count = Number(book.dataset.count);
  const availableWidth = Math.max(1, viewportWidth - 32);
  const availableHeight = Math.max(1, viewportHeight - 36);
  const width = Math.min(800, availableWidth / count, availableHeight * 210 / 297);
  book.style.setProperty("--count", count);
  book.style.setProperty("--sheet", `${width * zoomLevels[zoomIndex]}px`);
  viewport.classList.toggle("can-swipe", zoomIndex === 0);
}

function createTurn(oldPages, newPages, direction) {
  const forward = direction > 0;
  const spread = oldPages.length === 2 && newPages.length === 2;
  const outgoing = forward ? oldPages.at(-1) : oldPages[0];
  const incoming = forward ? newPages[0] : newPages.at(-1);
  const sheet = element("div", `turn ${forward ? "forward" : "backward"} ${spread ? "spread" : "single"}`);
  sheet.setAttribute("aria-hidden", "true");
  sheet.inert = true;
  const front = buildPage(outgoing);
  front.classList.add("sheet-face");
  sheet.append(front);
  if (spread) {
    const reverse = buildPage(incoming);
    reverse.classList.add("sheet-face", "backface");
    sheet.append(reverse);
  }
  book.append(sheet);
  return sheet;
}

function rotation(angle) {
  return `rotateY(${angle}deg)`;
}

function turnAngle(sheet, direction) {
  return -direction * (sheet.classList.contains("spread") ? 180 : 87);
}

function playTurn(sheet, from, to, duration, finish) {
  const motion = sheet.animate(
    [{ transform: rotation(from) }, { transform: rotation(to) }],
    { duration, easing: "cubic-bezier(.35,.06,.22,.98)", fill: "both" }
  );
  animation = motion;
  motion.onfinish = () => {
    sheet.remove();
    if (animation === motion) animation = undefined;
    finish?.();
  };
}

function turnPages(oldPages, newPages, direction) {
  const sheet = createTurn(oldPages, newPages, direction);
  const angle = turnAngle(sheet, direction);
  playTurn(sheet, 0, angle, Math.abs(angle) === 180 ? 680 : 420);
}

function releaseMouseDrag() {
  const drag = mouseDrag;
  mouseDrag = undefined;
  viewport.classList.remove("dragging");
  return drag;
}

function movePageWithMouse(event) {
  const drag = mouseDrag;
  if (!drag) return;
  const deltaX = event.clientX - drag.x;
  const deltaY = event.clientY - drag.y;

  if (!drag.direction) {
    if (Math.abs(deltaX) < 10 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
    const shown = visiblePages(active);
    const direction = deltaX < 0 ? 1 : -1;
    const target = direction < 0 ? shown[0] - 1 : shown.at(-1) + 1;
    if (target < 0 || target >= pages.length) return;

    drag.direction = direction;
    drag.target = target;
    drag.width = book.clientWidth / shown.length;
    suppressDragClick = true;
    viewport.classList.add("dragging");
    window.getSelection()?.removeAllRanges();

    if (!reducedMotion.matches) {
      const upcoming = visiblePages(target);
      const forward = direction > 0;
      const useRightSide = shown.length === 2 && forward;
      const previewIndex = shown.length === 1
        ? (forward ? upcoming[0] : upcoming.at(-1))
        : (forward ? upcoming.at(-1) : upcoming[0]);
      const preview = buildPage(previewIndex);
      preview.classList.add("drag-preview");
      preview.style.left = useRightSide ? "var(--sheet)" : "0";
      preview.setAttribute("aria-hidden", "true");
      preview.inert = true;
      book.append(preview);

      drag.sheet = createTurn(shown, upcoming, direction);
      drag.sheet.style.left = preview.style.left;
      if (shown.length === 1) drag.sheet.style.transformOrigin = forward ? "left" : "right";
      drag.limit = turnAngle(drag.sheet, direction);
    }
  }

  event.preventDefault();
  if (drag.sheet) {
    const distance = Math.max(0, -deltaX * drag.direction);
    const progress = Math.min(1, distance / Math.max(drag.width, 1));
    drag.angle = drag.limit * Math.sqrt(progress);
    drag.sheet.style.transform = rotation(drag.angle);
  }
}

function finishMouseDrag(event, allowTurn) {
  if (!mouseDrag) return;
  const drag = releaseMouseDrag();
  if (!drag.direction) return;
  const distance = allowTurn ? (drag.x - event.clientX) * drag.direction : 0;
  const commit = allowTurn && distance >= Math.max(36, drag.width * .2);
  if (!drag.sheet) {
    if (commit) goTo(drag.target, false);
    return;
  }
  playTurn(drag.sheet, drag.angle, commit ? drag.limit : 0, commit ? 275 : 195, () => {
    if (commit) goTo(drag.target, false);
    else book.querySelector(".drag-preview")?.remove();
  });
}

function render(oldPages, direction) {
  stopAnimation();
  const shown = visiblePages(active);
  book.dataset.count = shown.length;
  book.replaceChildren(...shown.map((index) => buildPage(index, true)));
  sizeBook();
  const first = shown[0];
  const last = shown.at(-1);
  byId("page-count").textContent = `${first === last ? first + 1 : `${first + 1}–${last + 1}`} / ${pages.length}`;
  byId("previous").disabled = first === 0;
  byId("next").disabled = last === pages.length - 1;
  byId("zoom-out").disabled = zoomIndex === 0;
  byId("zoom-in").disabled = zoomIndex === zoomLevels.length - 1;
  byId("zoom-value").textContent = `${zoomLevels[zoomIndex] * 100}%`;
  const thumbnails = byId("thumbnails").querySelectorAll("button");
  thumbnails.forEach((button, index) => {
    if (shown.includes(index)) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (oldPages && !reducedMotion.matches && !oldPages.includes(active) && zoomIndex === 0) {
    turnPages(oldPages, shown, direction);
  }
}

function goTo(index, animate = true) {
  if (index < 0 || index >= pages.length || index === active) return;
  const oldPages = visiblePages(active);
  const direction = Math.sign(index - active);
  active = index;
  viewport.scrollTo(0, 0);
  render(animate ? oldPages : undefined, direction);
}

function step(direction) {
  const shown = visiblePages(active);
  goTo(direction < 0 ? shown[0] - 1 : shown.at(-1) + 1);
}

function zoomBy(direction) {
  const nextIndex = zoomIndex + direction;
  if (nextIndex < 0 || nextIndex >= zoomLevels.length) return;
  zoomIndex = nextIndex;
  render();
  viewport.scrollTo(0, 0);
}

function buildEditions() {
  const thumbnails = byId("thumbnails");
  const print = byId("print-edition");
  pages.forEach(({ title }, index) => {
    const item = element("li", "thumbnail");
    const button = element("button", "thumbnail-label", `${index + 1}. ${title}`);
    button.type = "button";
    const preview = buildPage(index);
    preview.setAttribute("aria-hidden", "true");
    preview.inert = true;
    button.addEventListener("click", () => {
      contents.close();
      goTo(index);
    });
    item.append(preview, button);
    thumbnails.append(item);
    print.append(buildPage(index));
  });
}

byId("previous").addEventListener("click", () => step(-1));
byId("next").addEventListener("click", () => step(1));
byId("zoom-out").addEventListener("click", () => zoomBy(-1));
byId("zoom-in").addEventListener("click", () => zoomBy(1));
byId("open-contents").addEventListener("click", () => contents.showModal());
byId("print").addEventListener("click", () => window.print());

if (typeof offlinePdfBase64 !== "undefined") {
  const downloadPdf = byId("download-pdf");
  downloadPdf.addEventListener("click", () => {
    if (downloadPdf.protocol === "blob:") return;
    const binary = atob(offlinePdfBase64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    downloadPdf.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  });
}

byId("image-size").addEventListener("click", (event) => {
  setImageSize(event.currentTarget.getAttribute("aria-pressed") !== "true");
});
imageViewer.addEventListener("close", () => byId("viewer-image").removeAttribute("src"));

const fullscreen = byId("fullscreen");
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await reader.requestFullscreen();
  } catch {
    fullscreen.hidden = true;
  }
});
document.addEventListener("fullscreenchange", () => {
  const label = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
  fullscreen.setAttribute("aria-label", label);
  fullscreen.title = label;
});

document.addEventListener("keydown", (event) => {
  if (contents.open || imageViewer.open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]")) return;
  if (event.key === "ArrowLeft") step(-1);
  else if (event.key === "ArrowRight") step(1);
  else if (event.key === "Home") goTo(0);
  else if (event.key === "End") goTo(pages.length - 1);
  else return;
  event.preventDefault();
});

book.addEventListener("mousedown", (event) => {
  suppressDragClick = false;
  if (event.button !== 0 || event.shiftKey || !(event.target instanceof Element) || event.target.closest("a")) return;
  stopAnimation();
  mouseDrag = { x: event.clientX, y: event.clientY, angle: 0 };
});
document.addEventListener("mousemove", movePageWithMouse, true);
document.addEventListener("mouseup", (event) => {
  if (event.button === 0) finishMouseDrag(event, true);
}, true);
window.addEventListener("blur", (event) => finishMouseDrag(event, false));
book.addEventListener("dragstart", (event) => {
  if (mouseDrag) event.preventDefault();
});
viewport.addEventListener("click", (event) => {
  if (!suppressDragClick || event.detail === 0) return;
  suppressDragClick = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

viewport.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.pointerType === "mouse" || zoomIndex !== 0) return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
viewport.addEventListener("pointerup", (event) => {
  if (!swipe || swipe.id !== event.pointerId) return;
  const deltaX = event.clientX - swipe.x;
  const deltaY = event.clientY - swipe.y;
  swipe = undefined;
  if (Math.abs(deltaX) > 38 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
    step(deltaX < 0 ? 1 : -1);
  }
});
viewport.addEventListener("pointercancel", () => { swipe = undefined; });

narrow.addEventListener("change", () => render());
new ResizeObserver(() => {
  if (viewportWidth !== viewport.clientWidth || viewportHeight !== viewport.clientHeight) {
    stopAnimation();
    sizeBook();
  }
}).observe(viewport);

buildEditions();
render();
