# Brand in the app

Source: "The Money Mission Creative & Brand Handover" (the working brand brief). Suggestions in that brief are not commitments; this file records what the app actually uses.

## Applied
- **Core line:** "Your money. Your mission." on the welcome screen.
- **Palette (exact values from the brief):** Midnight Navy `#14263A` (header, headings), Signal Gold `#F2B705` (highlights), Mist `#F1F6F7` (page background), Slate `#2A3642` (body text), Teal `#1C9691` (focus rings and accents).
- **Accessibility rule:** white text on the brand teal reaches only about 3.6:1, below the 4.5:1 needed for normal-size text. So buttons and small teal text use a darker shade of the same hue, `#167A76` (about 5:1). Brand teal itself is kept for non-text accents. `tests/brand.spec.js` fails if key colour pairs drop below 4.5:1.
- **"Not personalised financial advice" notice:** on the welcome screen and in the footer of every screen. The wording has not been checked by a lawyer or regulatory adviser and should be before release.
- **Logo:** `icons/logo-emblem.svg` is a **draft** of the emblem described in the brief (rising bars, upward gold arrow, circle). The four app icons are rendered from the same shapes. Replace all of them when a designer supplies the master logo (SVG plus print-ready PDF/EPS, clear-space and minimum-size rules).

## Not yet applied
- **Typography:** the brief asks for Montserrat (headings) and Open Sans (body). The app still names Inter and falls back to each phone's own font. The fonts are open-licence; they will be bundled into the site so security settings and privacy stay unchanged.
- Photography, social templates, welcome pack, website: outside the app.

## Culture rules that shape the app
Confidentiality, no judgement, no pressure, no selling, no personalised advice. The app therefore has no sharing, no member lists, no analytics and no tracking, and information never leaves the member's device.
