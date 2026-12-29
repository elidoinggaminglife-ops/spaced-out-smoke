# Spaced Out Smoke and Vape

One-page website: age check, rocket launch, then Home, Google reviews, About, and the Google map. Plain HTML, CSS and JavaScript, no build step. It has to be opened through a web address (GitHub Pages, Netlify, any host); double-clicking `index.html` won't load the 3D.

## What to change

| What | Where |
| --- | --- |
| Google reviews and the star score | `js/reviews.js` |
| Words, phone, address, hours, links | `index.html` |
| Shop photo (square) | `images/shop.jpg` |
| Page colors and type | `css/style.css` |
| Sky colors, ship, planet, smoke | `js/scene.js`, `js/ship.js` |

## Before it goes live

- Paste in real Google reviews, word for word. Until then the shelf shows four covers with the Google score and links.
- Confirm the hours, the product list and the About text with the shop.
- Get the shop's OK to use the photo, which came from their Google Maps listing.
- Remove the `noindex` line in `index.html` so Google can list the site.

Type: Modak and Jost (SIL Open Font License). 3D: three.js (MIT).
