# Photography credits

All photographs on the Lilas home page are used under free licences:

- **Pexels** — free to use, no attribution required (https://www.pexels.com/license/)
- **Burst by Shopify** — free for commercial use, no attribution required (https://www.shopify.com/stock-photos)

Images were resized, cropped and converted to WebP for the web.

| Where it appears | Subject | Source |
| --- | --- | --- |
| Hero | Café interior with pink blossom and rattan lamps | Pexels photo [33300999](https://www.pexels.com/photo/33300999/) |
| Our story — main | Café banquette and bread shelves | Pexels photo [38349083](https://www.pexels.com/photo/38349083/) |
| Our story — inset | Cappuccino in lilac blossom | Pexels photo [4376210](https://www.pexels.com/photo/4376210/) |
| Menu — Coffee | Coffee on a pink tray among lilac | Pexels photo [4376214](https://www.pexels.com/photo/4376214/) |
| Menu — Matcha | Matcha poured over iced milk | Pexels photo [32972520](https://www.pexels.com/photo/32972520/) |
| Menu — Signature Drinks | Violet fizz with blueberries | Pexels photo [8679184](https://www.pexels.com/photo/8679184/) |
| Menu — Desserts | Rose macarons with a lilac blossom | Pexels photo [8213607](https://www.pexels.com/photo/8213607/) |
| Menu — Fresh Bakes | Croissants and strawberries on a tray | Pexels photo [8105123](https://www.pexels.com/photo/8105123/) |
| The Lilac Hour — tea | Tea and macarons beneath lilac | Pexels photo [37394652](https://www.pexels.com/photo/37394652/) |
| The Lilac Hour — sweet | Cupcake piped with lavender cream | Pexels photo [30803651](https://www.pexels.com/photo/30803651/) |
| Our philosophy | Two café owners (stock models, standing in for the fictional Camille & Théo) | Pexels photo [6205486](https://www.pexels.com/photo/6205486/) |
| Our philosophy | Three friends raising lattes | Pexels photo [41340828](https://www.pexels.com/photo/41340828/) |
| Our space — 1 | Arched windows and hanging palms | Pexels photo [5490921](https://www.pexels.com/photo/5490921/) |
| Our space — 2 | Blush panelling and sage staircase | Pexels photo [36289435](https://www.pexels.com/photo/36289435/) |
| Our space — 3 | Iced latte on a pink café chair | Pexels photo [16534784](https://www.pexels.com/photo/16534784/) |
| Our space — 4 | Pastel archway mural | Pexels photo [5145317](https://www.pexels.com/photo/5145317/) |
| Our space — 5 | Bistro tables under pink blossom | Pexels photo [34052557](https://www.pexels.com/photo/34052557/) |
| Journal — Lavender | Lilac bouquet beside coffee and a book | Pexels photo [4376208](https://www.pexels.com/photo/4376208/) |
| Journal — Before the first cup | Tray of croissants in a bakery | Burst — `close-up-of-a-tray-of-croissants-in-a-shop-window` |
| Journal — Slow Sunday | Flower-covered café with a yellow vespa | Pexels photo [27001581](https://www.pexels.com/photo/27001581/) |

## Typefaces

- **Instrument Serif** — SIL Open Font License 1.1
- **Manrope** — SIL Open Font License 1.1

Self-hosted via `@fontsource` packages.

## Hero pâtisserie (3D models)

Real 3D models from Sketchfab under **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/),
downloaded through the Objaverse mirror (https://huggingface.co/datasets/allenai/objaverse).
They were changed: prepared in Blender with `scripts/blender/prep_cake.py` and
`scripts/blender/prep_piece.py` (parts joined and renamed, plate and loose cherries removed,
decimated, recentred and rescaled), the cake thinned with gltf-transform (`optimize --compress false
--palette false --simplify-error 0.0006`), then shaded with `scripts/blender/bake_ao.py` (ambient
occlusion in vertex colours; reach 0.12 for the cake with `table cover=0.008 trim=-0.018`, which
also rebuilds its sponge wall and trims torn frosting; 0.25 for the cherry, 0.2 for the raspberry;
not the rose), and compressed (`optimize --compress meshopt --palette false --simplify false`). The cake's colours and
the raspberry's surface are the site's own materials (`src/lib/pastry/scene.ts`).

| File | Subject | Source |
| --- | --- | --- |
| `public/models/cake.glb`, `public/models/cherry.glb` | Heart-shaped Lambeth cake with cherries; one cherry cut out on its own | "cake" by neos_nelia, https://sketchfab.com/3d-models/0fda1c7d832a4a8f8361ff40829ba239 |
| `public/models/raspberry.glb` | Raspberry | "Raspberry" by gelmi.com.br, https://sketchfab.com/3d-models/0033322379a24798a6875a5cb2de54f5 |
| `public/models/rose.glb` | Scanned pink rose | "Rose Petal" by scbenoit, https://sketchfab.com/3d-models/6d9ccb6ca8d14fe681e9fb3479caf31a |

## 3D lighting

| Where it appears | What | Source |
| --- | --- | --- |
| Hero 3D scene | Studio lighting environment (HDRI) for the pâtisserie, petals and wordmark | Poly Haven `studio_small_08` (CC0, https://polyhaven.com/a/studio_small_08) |
