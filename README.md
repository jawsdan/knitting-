# Knit Nook

A companion for knitting, crochet, sewing and felting that installs on your phone like an app. Plain HTML, CSS and JavaScript, no build step.

- **Projects**: several counters with goals and undo, time tracking, photos, and materials linked from your stash. Finishing a project deducts what you used and makes a summary image to share.
- **Stash**: yarn, fabric/wool and tools.
- **Patterns**: attach a PDF (or paste text). The guide (`js/guide.js`) splits it into steps, shows only the numbers for your size and explains abbreviations (English and Norwegian patterns). It uses fixed rules, not AI, so check it against the original. Enter how many metres a pattern needs to see what your stash covers.
- **Studio**: choose a garment (sweaters, cardigan, vest, top, beanie, mittens, socks, scarf) and try colors on it, or tap **Show from photo** to recolor the garment in your own photo.

Everything is saved on your device only (localStorage and IndexedDB).

## Put it on your phone

1. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, save.
2. Open `https://jawsdan.github.io/knitting-/` on your phone.
3. iPhone: Share → **Add to Home Screen**. Android: menu → **Install app**.

## Run locally

```
python3 -m http.server 8000
```
