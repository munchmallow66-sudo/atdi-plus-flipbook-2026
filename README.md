# ATDI Plus Institute · Company Profile 2026

An interactive 33-page company profile with A4 portrait pages (210 × 297 mm per page). The site uses static HTML, CSS and JavaScript and opens directly in a browser.

## Preview

Open `index.html`. The desktop reader opens at the cover and displays facing pages inside the book. At viewport widths of 760 px or less, it displays one page at a time. Use the previous and next buttons, Left and Right arrows, Home and End, or drag the page left or right with a mouse. Touch swipe is available at 100% zoom. The Contents dialog links to all 33 pages. Select a picture to open the original image, then switch between Fit image and Actual size.

Select **Download PDF** for the 33-page file, or use the printer icon if you need print settings. Fullscreen appears when supported. The printer icon opens the browser’s print dialog with all pages in order. Select **Save as PDF** in browsers that offer it. Use A4 portrait and enable background graphics for the cover and dark pages where your browser requires it.

## Offline edition

Open `offline/ATDI_Plus_Flipbook_Offline.html` in a desktop browser. This single file contains the reader and all original images, plus the downloadable PDF. It can be copied or shared by itself. Page navigation, image zoom, and the print layout are available without a connection. External websites and social channels require internet access, and phone and email links open the device’s configured apps.

After editing the source or replacing images, save a fresh PDF to `output/pdf/ATDI_Plus_Company_Profile_2026.pdf` using the A4 print layout and then run `node build-offline.cjs` from the project root to regenerate the standalone HTML.


## Add the original material

1. Keep original image files in `assets/` and reference them in the appropriate page’s `images` array in `pages.js` using objects such as `{ src: "./assets/building.jpg", alt: "Phaholyothin Place Building" }`. Images preserve their proportions and remain inside their frames.
2. Add the original logo to `publication.logo` using the same object format. The current cover and back cover show the ATDI mark from the original Airline Instructors 2026 poster. With a standalone logo, omit the crop property.
3. Add English text to the relevant page’s `text` array in its original wording and paragraph order. Page 2 displays the duplicate introduction once. The Contact & Social Media page uses the original address block, which also appears on the back cover.
4. Add verified social destinations to the Contact & Social Media page in the `links` array as `{ label: "Platform name", url: "https://…" }`. The current YouTube link points to the ATDI video published on the institute website. Update it to the channel URL once supplied. Review longer sections for fit in the reader and print preview when new material arrives.

## Deploy on Vercel

Import the repository into Vercel. Set the Framework Preset to **Other**, select the repository root, leave the build command unset, and use the repository root as the output directory if prompted. Deploy a preview before publishing the final images and text.
