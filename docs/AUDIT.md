# Auditoría de stuko.dev

Línea base capturada el 2026-12-14 con `node scripts/audit-site.mjs` contra el sitio publicado: `ok=false`, 7 fallos. Estado final del mismo script contra el build local: `ok=true`, 0 fallos.

## Hallazgos y cierre

| Hallazgo | Severidad | Evidencia inicial | Cierre |
|---|---|---|---|
| Raíz indexable con canónica a `/en/` | Media | `robots: index, follow...` en `/` | `noindex, follow` en `src/pages/index.astro` |
| Ocho `href="#contact"` por idioma | Alta | 8 en `/en/` y 8 en `/es/` | Cero CTA rotos; solo el anclaje legítimo del nav lateral |
| Contadores renderizan 0 | Alta | `counters: ['0','0']` | `['4','50']` en `/en/` y `/es/`; `Counter.tsx` muestra el valor final en el servidor y anima un span decorativo |
| 16 cadenas en inglés en `/es/` | Alta | H1, Featured Works, Contact For, etc. | `untranslatedEs: []`; H1 en español |
| Sitemap sin casos | Alta | 2 URLs | 10 URLs de casos, 6 de notas, 2 índices y 2 bases |
| Sitemap sin notas | Media | 2 URLs | 3 notas por idioma con `lastmod` y pares hreflang |
| Formulario sin envío | Crítica | `preventDefault` y `reset()` sin red | `ContactForm.tsx` envía a `/api/contact`; E2E captura el payload y la confirmación |

Además: objetivos táctiles (`smallTargets: 0` en seis rutas), tooltips accesibles por teclado, naipe decorativo reducido a 8 rem con línea de métrica, `og:image:alt` traducido, `alumniOf` verificable en JSON-LD, cabeceras de borde como fallback `http-equiv`, y CI con acciones fijadas por SHA y wrangler 4.66.0.

## Verificación real

```
cd /home/stuko/projects/stuko-portfoglio
npm run build
node scripts/audit-site.mjs --local dist
```

Resultado: 21 páginas generadas, auditoría `ok=true`, `issues=[]`.

Recorrido Playwright sobre `dist/` servido en `127.0.0.1:4321`:

- `/en/`, `/es/`, caso EN, caso ES, índice de notas y nota ES responden 200 con H1 correcto.
- `workLinks: 3`, `notesLink: /en/notes/`.
- Formulario: `posted to /api/contact: {"email":"reader@example.com","phone":"","message":"Need help with a GPU pipeline.","budget":"","lang":"en","website":""}`.
- Confirmación visible: "Message sent. I will answer as soon as I can."
- `smallTargets: 0`, `consoleErrors: []`.

## Posicionamiento

Sin acceso a Search Console; posicionamiento no medible. No se registra ninguna posición estimada. GA4 sigue inyectado solo cuando `PUBLIC_GA_MEASUREMENT_ID` existe en el build.

## Decisiones del dueño

- Backend de contacto: seleccionado Worker `contact` con Resend y reenvío a `contact@stuko.dev`. El código y el paso de CI están listos; falta el secreto `RESEND_API_KEY` en el Worker y la ruta `stuko.dev/api/*` en Cloudflare. No se ejecutó ningún despliegue.
- Casos de empleador: !Scarlet y Arquant se publican con títulos descriptivos, sin nombres de clientes ni cifras confidenciales.
- Clinic-Management: se publica el caso sin enlace al repositorio de NoRestBo, a la espera de autorización.
- Cabeceras de Cloudflare: no se modificó la zona. Las cabeceras quedan como `http-equiv` en el HTML; la opción autoritativa sigue pendiente.
- Datos de Search Console: pendientes de exportación por el dueño.

## Cómo reproducir

```
cd /home/stuko/projects/stuko-portfoglio
node scripts/audit-site.mjs                  # sitio publicado (aún sin desplegar estos cambios)
node scripts/audit-site.mjs --local dist     # build generado
```

No se hizo commit ni push. El dueño crea el PR según su costumbre.
