# Knit Nook

A companion for knitting, crochet, sewing and felting that installs on your phone like an app. Plain HTML, CSS and JavaScript, no build step.

- **Projects**: several counters with goals and undo, time tracking, photos, and materials linked from your stash. Finishing a project deducts what you used and makes a summary image to share.
- **Stash**: yarn, fabric/wool and tools. **Photo of label** finds the label in the picture, straightens it and reads the text and the care symbols into the form, and **Scan barcode** recognizes yarn you have added before (a barcode is only a number, and there is no open yarn database to look it up in). Both run on the phone (zxing-wasm and Tesseract in `vendor/scan`).
- **Washing**: saved with the yarn and shown on every project that uses it; the most careful advice counts.
- **Patterns**: attach a PDF (or paste text). The guide (`js/guide.js`) splits it into steps, shows only the numbers for your size and explains abbreviations (English and Norwegian patterns). The row counter moves you through the steps ("Row 3 of 8"), repeats show what the current row says, and your place is marked in the PDF; tap a line there to move it. Charts get a ruler that moves up one row at a time, with a Repeat button. It uses fixed rules, not AI, so check it against the original. Enter how many metres a pattern needs to see what your stash covers.
- **Studio**: choose a garment (sweaters, cardigan, vest, top, beanie, mittens, socks, scarf) and try colors on it, or tap **Use your own photo** to recolor the garment in a photo. The garment is found by two small image models that run on the phone, so the photo never leaves it (they are downloaded the first time, about 32 MB). Pick a yarn type (wool, wool with mohair, cotton or shiny cotton) to see how the stitches would change. Get color ideas (also from your own yarn), correct the areas with a brush, compare before and after, and share a picture where friends can vote.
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
