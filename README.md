# JobShot – KI-Bewerbungsfotos aus einem Selfie

Lade ein Selfie hoch, wähle einen Stil, und JobShot erzeugt daraus **professionelle Bewerbungsfotos**. Gesicht, Hautton und Ausdruck bleiben erhalten. Es entstehen keine Logos, kein Text und keine Wasserzeichen.

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI_Images-412991?style=flat-square&logo=openai&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

<!-- Screenshot oder Vorher/Nachher-Bild einfügen (nur eigene Fotos!) -->

## Funktionen

- **4 Stile:** Executive, Modern LinkedIn, Creative Professional, Clean Resume. Jeder Stil hat einen eigenen, sorgfältig formulierten Bild-Prompt.
- **Qualitätsstufen** low / medium / high, **Ausgabeformat** JPEG, PNG oder WebP, Hochformat 1024 × 1536
- **Galerie mit Favoriten** im Browser (lokal gespeichert), Download als ZIP
- **Validierung:** Bildtyp und maximale Größe (15 MB) werden serverseitig geprüft

## Technik

| Baustein | Umsetzung |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind |
| Bildgenerierung | OpenAI Images API (Bearbeitung des Referenzbilds) in `app/api/generate-headshots/route.ts` |
| Stile & Limits | `lib/headshot.ts` |
| Speicher | Browser-Speicher (`lib/storage.ts`), keine Fotos auf dem Server |

## Datenschutz

Fotos sind personenbezogene Daten. JobShot speichert generierte Bilder nur lokal im Browser des Nutzers. Das hochgeladene Selfie geht zur Bildgenerierung an die OpenAI-API.

## Lokal starten

```bash
npm install
echo "OPENAI_API_KEY=..." > .env.local   # nie committen
npm run dev
```
