# Noir Essence

A charcoal-and-cream theme for [Obsidian](https://obsidian.md), with red, orange, green, teal and rose accents. It has a light mode and a dark mode, and its text colours are checked against WCAG contrast targets.

![Noir Essence in dark mode](assets/screenshot.jpg)

## Palette

| Role | Dark mode | Light mode |
| --- | --- | --- |
| Frame and sidebars | `#111314` | `#F0E9DA` |
| Editor | `#161819` | `#F7F3EA` |
| Hover | `#1F2121` | tinted cream |
| Border | `#2B2D2D` | tinted cream |
| Headings / text | `#F7F3EA` / `#F0E9DA` | `#111314` / `#1F2121` |
| Inactive | `#F7F3EA36` | `#111314` at 18% |

| Accent | Colour |
| --- | --- |
| Red | `#EA6962` |
| Orange | `#E78A4E` |
| Green (main accent) | `#A9B665` |
| Green, second | `#89B482` |
| Teal (links) | `#7DAEA3` |
| Rose | `#D3869B` |

Light mode uses darker shades of each accent so text stays readable on cream.

## AMOLED black

On phones and tablets, dark mode uses pure black (`#000000`) backgrounds, which save power and look deeper on OLED screens. Text, borders and accent colours stay the same, and hover states, tags and input fields get a light tint so they still show on black. Desktop keeps the charcoal background.

You can switch AMOLED on or off for phone, tablet and desktop separately in Style Settings, under **Appearance → AMOLED black**. Light mode is never affected.

## Features

- Floating editor panes with soft shadows and small press-down animations on buttons and tabs
- Over 40 alternative checkbox styles (`- [!]`, `- [?]`, `- [*]`, `- [>]` and more)
- Coloured callouts, tag pills, and a red, green and teal rotation on active tabs
- Note banners: a header image, an icon and a title for each note
- Helper classes for single notes: `img-grid`, `cards`, `list-cards`, `wide`, `max`
- Works on desktop, tablet and phone, and with right-to-left text
- Follows your system's reduced-motion and forced-colours settings

## Installation

### Manual

1. Download `theme.css` and `manifest.json` from this repository.
2. Create the folder `<your vault>/.obsidian/themes/Noir Essence/` and put both files in it.
3. In Obsidian, go to **Settings → Appearance → Themes** and choose **Noir Essence**.

### Clone

```bash
cd "<your vault>/.obsidian/themes"
git clone https://github.com/u1145h/obsidiantheme-noir-essence.git "Noir Essence"
```

## Settings

Install the [Style Settings](https://github.com/mgmeyers/obsidian-style-settings) plugin, then open **Settings → Style Settings → Noir Essence Theme Settings**.

| Group | Options |
| --- | --- |
| Appearance | Accent palette (default, or your Obsidian accent colour), layout density, colourful headings, heading backgrounds, AMOLED black on phone, tablet and desktop |
| Motion and performance | Reduce theme motion, focus mode, remove popup blur |
| Workspace | Ribbon style, status bar style, which status bar items to show |
| Editor and notes | Editing area (sheet, outline or off), line or dot grid background, line width, active line highlight, lines under titles, link underlines, alternative checkboxes, embed titles, dimmed images in dark mode, properties heading |
| Banner | Banner height |
| Folders and bookmarks | Folder colour presets, bold folder names, folder icons as collapse arrows |

## Note banners

Add `banner` to a note's `cssclasses` property, then embed an image with the `banner` alt text:

```markdown
---
cssclasses: [banner, banner-fade]
---

![[header.jpg|banner]]

> [!banner-icon] 🌙
```

Optional classes: `banner-fade`, `banner-icon`, `banner-title`, `y0` to `y100` for the vertical position, and `banner-image-contain` or `banner-image-fill`.

## Changing the palette

All colours come from one generated block in `theme.css`. To change them:

1. Edit the `SOURCE` colours at the top of `scripts/build-palette.mjs`.
2. Run `node scripts/build-palette.mjs` (requires Node.js 18 or later).

The script rebuilds the light and dark colour scales and prints a contrast report, so you can check every text colour before reloading Obsidian.

## License

[GPL-3.0](LICENSE). See [NOTICE](NOTICE) for copyright details.
