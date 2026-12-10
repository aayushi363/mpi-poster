# Stateless Model Checking of MPI with Reads-From DPOR: interactive poster

Systems Day poster by Aayushi Gautam and Gene Cooperman (Northeastern University) and Rupak Majumdar (MPI-SWS).

| Page | What it shows |
| --- | --- |
| `index.html` | the poster |
| `replay.html` | real terminal recordings of the tools on two programs, replayed at their recorded speed |
| `algorithm.html` | the search building execution graphs, step by step |

Everything is static: plain HTML and two small scripts, with no build step and no server code.
- `poster-runtime.js` renders each page's template and runs its animations.
- `qr.js` draws the QR code on the poster from the page's own address, so it is correct wherever the site is hosted.

Fonts load from Google Fonts.

## Publish on GitHub Pages

1. Create a new public repository on GitHub, for example `mpi-poster`.
2. Upload every file in this folder to the repository's top level: on the repository page choose **Add file › Upload files**, drag the files in, and commit. Include `.nojekyll`, which is hidden on most systems; if you can't see it, it's fine to skip it.
3. In the repository, open **Settings › Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose the branch `main` and the folder `/ (root)`, and save.
4. After a minute or two the page shows the address, for example `https://<your-username>.github.io/mpi-poster/`. Open it once to check.

The QR code on the poster then points to that address automatically.

## Try it locally

From this folder, run `python3 -m http.server 8000` and open <http://localhost:8000>.

## Viewing

The poster is laid out at 2560 × 1440 and scales to fit any window. On a phone, turn it sideways, or pinch to zoom.
