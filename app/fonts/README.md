# Site fonts

Loaded once, in `app/layout.tsx`, with `next/font/local`. Nothing else in the
app names a font: pages read `--font-display` and `--font-body`.

| File | Font | Used for |
|---|---|---|
| `Newsreader-latin.woff2` | Newsreader (variable: optical size + weight) | Headlines, numerals |
| `HankenGrotesk-latin.woff2` | Hanken Grotesk (variable weight) | Body and UI |
| `HankenGrotesk-latin-italic.woff2` | Hanken Grotesk Italic | Body italics |

Source: unmodified Latin-subset files from the `@fontsource-variable/newsreader`
and `@fontsource-variable/hanken-grotesk` npm packages, v5.3.1.
Both fonts are under the SIL Open Font License 1.1 (license texts alongside).
