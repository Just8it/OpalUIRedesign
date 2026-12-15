<p align="center"><img src="icons/icon-128.png" width="80" alt="OPAL Redesign"></p>
<h1 align="center">OPAL Redesign</h1>
<p align="center">A calmer home for your courses, materials, and deadlines.</p>
<p align="center">Firefox & Chrome · English & German · <a href="LICENSE">MIT</a></p>

![OPAL Redesign feature tour](docs/media/tour.gif)

A browser extension that gives OPAL a modern dashboard and a focused course view. Arrange your widgets, find course materials quickly, and keep your university day in one place.

## Features

- **Your dashboard:** rearrange widgets for favorites, news, deadlines, calendar, and Mensa menus.
- **Fast search:** find courses and materials, filter results, and jump straight to files.
- **Focused courses:** browse lectures, exercises, and solutions, track progress, and spot new files.
- **Make it yours:** light and dark themes, custom colors, and English or German interface text.
- **Works with TUfast:** keeps its shortcuts and login integration within reach.

| Search | Course overview |
| --- | --- |
| ![Search for course materials](docs/media/search.png) | ![Lectures, exercises, and course progress](docs/media/course.png) |

## Working with course materials

Use **Select files** in the course header or press **Alt+Shift+F**. Choose a folder or search first to limit the selection. From the overview you can select across the whole loaded course. Filter by status, then download the selected files or send PDFs to Goodtype. Right-click a file for individual actions such as copying its link or marking it unopened.

Enable **Send to Goodtype** in the extension settings to use the desktop app. The import title follows the course overview, including topic names and exercise numbers. The local PDF keeps a unique ID so Goodtype can find it. A checkmark records a completed browser download or an opened file. Confirm the notebook import in Goodtype.

On the dashboard, open **…** on a course to change its short name or color, resume the last opened file, or manage favorites. Archiving hides a favorite locally and keeps it starred in OPAL. The account menu includes an **Inbox** for announcements, deadlines and new files.

## Install

Get the latest available build from [Releases](https://github.com/Just8it/OpalUIRedesign/releases). For Chrome, extract the Chrome ZIP and choose **Load unpacked** at `chrome://extensions` with Developer mode enabled. Firefox requires a signed add-on for regular installation; unsigned builds can be loaded temporarily at `about:debugging`.

## Development

Use Node.js 22.18+ and npm 10+.

```sh
npm ci
npm run build
npm test
```

`npm run build:chrome` and `npm run build:firefox` create browser ZIPs. See [reviewer build instructions](REVIEWER_BUILD.md) for source packaging and verification.

## Privacy

Settings and search data stay in your browser; there is no custom backend. On first run, setup asks you to accept the terms and acknowledge the privacy policy. Every extra feature (course view, background preloading, new-file overview, deadline detection, Mensa menu) stays off until you turn it on. OPAL page parsing currently targets its German interface.

OPAL Redesign is an unofficial project and not affiliated with BPS Bildungsportal Sachsen or any university. Deadlines and exam dates it detects may be missing or wrong; only OPAL and your university are binding.

[Privacy policy](DATENSCHUTZERKLAERUNG.md) · [Terms](ENDNUTZERVEREINBARUNG.md) · [Report an issue](https://github.com/Just8it/OpalUIRedesign/issues)
