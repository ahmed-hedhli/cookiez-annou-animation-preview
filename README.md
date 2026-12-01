# Cookiez’Annou animation prototype

This is a separate mobile-first localhost demo. The current Cookiez’Annou storefront source and server are untouched.

Run `python -m http.server 4177` in this directory and open `http://127.0.0.1:4177/`.

The header, colours, fonts and ordering links follow the existing mobile storefront. The latest supplied portrait clip fills the mobile hero without a white fade overlay. Forward and reverse H.264 clips play continuously inside three scroll chapters; the page seeks only when switching direction or stopping on a chapter boundary. On desktop and tablet, the video fills the right side of the hero and blends into the left text area. On every viewport, the headline and description reveal line by line and remain visible together at the end. The mobile type is sized to fit above the finished cookie. The hero has one order button at the bottom. Each wheel stroke, swipe, or page key advances one chapter at a fixed smooth pace; the next gesture after the third continues into the catalogue. The three steps reverse on the way back up.

The product gallery uses actual Cookies NYC photos copied from the public catalogue. Source URLs are recorded in `assets/catalogue-source.json`.
