# Knit Nook

A companion for knitting, crochet, sewing and felting that installs on your phone like an app. Plain HTML, CSS and JavaScript, no build step.

- **Projects**: several counters with goals and undo, time tracking, photos, and materials linked from your stash. Finishing a project deducts what you used and makes a summary image to share.
- **Stash**: yarn, fabric/wool and tools. **Photo of label** finds the label in the picture, straightens it and reads the text and the care symbols into the form, and **Scan barcode** recognizes yarn you have added before (a barcode is only a number, and there is no open yarn database to look it up in). Both run on the phone (zxing-wasm and Tesseract in `vendor/scan`).
- **Tools**: tap the type (circular, double-pointed, CraSy Trio, crochet hook, Tunisian hook…) and every size you own. The sizes are listed at the top of the tools part in `js/app.js`.
- **Yarn by name**: choose a yarn (15 makers, from Drops, Sandnes Garn, Merinor and Woolevo to Isager, Malabrigo and Cascade, `js/yarns.js`) or one you have had before, and everything but the color is filled in. A color can have a number and a name. The color is chosen in a grid, with the printed colors of the yarn (Drops Snow and Baby Merino) under it. The stash can be grouped by type (the yarn itself, like Daisy), quality (wool, cotton), color or amount. Yarn is entered as full skeins plus grams. What is less than a full skein shows in its own tab, Scraps, in grams.
- **What is left, in grams**: when a project is finished the app asks what is left of each yarn on a kitchen scale, and a pattern shows which colors there is enough of.
- **Scan the color**: the camera button next to the color of a yarn reads it from the real ball, live, or from a photo. White paper in the picture is found by itself (or tapped) and takes away the tint and dimness of the light; a slider makes it lighter or darker by hand (`js/shade.js`).
- **Finished**: a tab of its own with a photo gallery of what you have made, by year. Finished projects move there from Projects, and things made before the app can be added with photos and the yarn they took, in skeins or grams, which goes to the yarn shop without touching the stash. The yarn shop is there too.
- **Yarn shop**: open a yarn and tap **I used this yarn**, or finish a project. Every skein used falls from the top of the screen and floats to its place on the wooden shelves, which are sorted by the kind of yarn and by color. Fluffy yarn lies as long skeins. The number used is at the bottom, with goals along the way, and tapping a shelf shows what the yarn became (`js/pile.js`).
- **Washing**: saved with the yarn and shown on every project that uses it; the most careful advice counts.
- **Find patterns**: a part of Patterns that opens the search of Ravelry, DROPS Design or the web with what you want to make, and saves the link, name and designer of what you find. The patterns themselves stay with their designers.
- **Reserve yarn**: keep yarn for a pattern, a project or something new. It stays in the stash with the name of what it is for, and does not count as free for other patterns. Starting the project takes the reserved yarn along.
- **Patterns**: attach a PDF (or paste text). The guide (`js/guide.js`) splits it into parts and steps (one part at a time, with an arrow to the next), shows only the numbers for your size and explains abbreviations (English and Norwegian patterns). The row counter moves you through the steps ("Row 3 of 8"), repeats show what the current row says, and your place is marked in the PDF; tap a line there to move it. Charts get a ruler that moves up one row at a time, with a Repeat button. Abbreviations the pattern explains itself come first. PDFs whose pages are pictures are read on the phone (Tesseract, Norwegian or English), once, a few seconds per page. Knitting and crochet patterns stand on separate shelves in the list. It uses fixed rules, not AI, so check it against the original. Enter how many metres a pattern needs to see what your stash covers.
- **Less typing**: add several PDFs at once (each becomes a pattern), several colors of one yarn in a row, and several colors to a project. Not sure which skein a piece was made with? `js/compare.js` compares them in one photo.
- **Studio**: choose a garment (sweaters, cardigan, vest, top, beanie, mittens, socks, scarf) and try colors on it, or tap **Use your own photo** to recolor the garment in a photo. The garment is found by two small image models that run on the phone, so the photo never leaves it (they are downloaded the first time, about 32 MB). Pick a yarn type (wool, wool with mohair, cotton or shiny cotton) to see how the stitches would change. Get color ideas (also from your own yarn), correct the areas with a brush, compare before and after, and share a picture where friends can vote.
  - **Stripes in a photo are found by themselves**: thin light lines, also dotted ones, get their own color, and so does the yarn between them. Sleeves and trousers from other clothes become areas of their own (`js/bands.js`). Small motifs such as dots are compared with the knitting around them (`js/motifs.js`), and trousers or a skirt under the sweater are left out because they have no stitches (`js/waist.js`). Tiny photos are enlarged first, but a bigger photo always gives a better result.
  - **Fix areas** has tools for what was missed: swipe along a stripe to pick it out, or use **Same color** to pick up one yarn stitch by stitch.
  - **Light** makes new colors follow the light in the photo. Tap something white to measure it, or choose **Daylight** for the exact color.
  - **Shade is not a color**: the app works out how the light falls over the garment, so a yarn in shadow stays the same color as in the light, and a pale motif in shadow is not mistaken for the dark yarn next to it. Along the outline, fluff and what lies behind are told apart. The borders are then read stitch by stitch in the sharp photo (`js/shadow.js`).
  - A deep fold in grey or black yarn can look just like a darker yarn. When it is not clear, the app asks **Same yarn, just in shadow?**
- **Themes**: choose the colors in Settings. Names are in `js/themes.js`, colors at the top of `css/style.css`.

Everything is saved on your device only (localStorage and IndexedDB). Settings can save and restore a backup file.

## Put it on your phone

1. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, save.
2. Open `https://jawsdan.github.io/knitting-/` on your phone.
3. iPhone: Share → **Add to Home Screen**. Android: menu → **Install app**.

## Run locally

```
python3 -m http.server 8000
```
