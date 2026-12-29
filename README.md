# Knit Nook

A companion for knitting, crochet, sewing and felting that installs on your phone like an app. The interface is in Norwegian. Plain HTML, CSS and JavaScript, no build step.

- **Prosjekter**: several counters with goals and undo, time tracking, photos, and materials linked from your stash. Finishing a project deducts what you used and makes a summary image to share.
- **Lager**: yarn, fabric/wool and tools.
- **Oppskrifter**: attach a PDF (or paste text). The guide (`js/guide.js`) splits it into steps, shows only the numbers for your size and explains abbreviations. It uses fixed rules, not AI, so check it against the original. Enter how many metres a pattern needs to see what your stash covers.
- **Studio**: try colors on a 3D sweater you can spin, or recolor the garment in a photo.

Everything is saved on your device only (localStorage and IndexedDB).

## Put it on your phone

1. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, save.
2. Open `https://jawsdan.github.io/knitting-/` on your phone.
3. iPhone: Share → **Add to Home Screen**. Android: menu → **Install app**.

## Run locally

```
python3 -m http.server 8000
```
