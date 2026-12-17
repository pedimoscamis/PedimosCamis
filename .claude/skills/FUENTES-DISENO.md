# Skills de diseño/código de terceros (añadidas 2026-12-17)

Copiadas tal cual de repos públicos, revisadas antes de añadir (solo Markdown, salvo el lanzador de impeccable). Cada carpeta lleva su licencia.

| Skill | Origen | Licencia | Commit | Para qué |
|---|---|---|---|---|
| `impeccable` | https://github.com/pbakaus/impeccable | Apache 2.0 | c4e8ace | Diseño/rediseño de frontend: `/impeccable shape`, `critique`, `audit`, `polish`, `animate`, `typeset`, `colorize`, `layout`, `bolder`, `quieter`, `distill`… |
| `ponytail` (+ `-audit`, `-debt`, `-gain`, `-help`, `-review`) | https://github.com/DietrichGebert/ponytail | MIT | c018488 | Modo "senior vago": cambio mínimo y respuesta corta al programar. Solo las skills; NO se copiaron hooks ni scripts. |
| `graphify` | https://github.com/Graphify-Labs/graphify | Apache 2.0 | 08d047a | `/graphify`: grafo de conocimiento del repo para responder dudas de arquitectura. Instala `graphifyy` por pip la primera vez. |
| 20 skills de Emil Kowalski (`ask-emil`, `animate`, `animate-expo`, `animation-performance`, `animation-vocabulary`, `apple-design`, `break-ui`, `choreograph`, `emil-design-eng`, `find-animation-opportunities`, `fix-layout-shift`, `gestures`, `interrupt-ui`, `learn-taste`, `mobile-native`, `pick-ui-library`, `prototype`, `remove-animations`, `review-animations`, `write-swift`, `ask-sonner`) | https://github.com/emilkowalski/skills | MIT (LICENSE en `ask-emil/`) | 82d613b | Animación, pulido de UI y gestos; `/review-animations` y `/animate` para Matchday. Solo Markdown. |

Notas:
- `impeccable/scripts/impeccable` es un lanzador de shell que descarga un binario de github.com/pbakaus/impeccable/releases y lo verifica con SHA-256 (`engine-checksums.txt`). Si no puede, la skill sigue leyendo PRODUCT.md/DESIGN.md directamente.
- `ponytail` empuja a hacer cambios mínimos: úsala para código/refactors, no para el rediseño visual (ahí manda impeccable).
- Para el rediseño Matchday: `/impeccable critique` y `/impeccable audit` sobre la maqueta/`index.html`, luego `polish`.
- Para actualizar: volver a copiar desde el repo de origen y revisar el diff.
