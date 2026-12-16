<p align="center">
  <img src="assets/logo/logo.png" alt="Video Editor logo" width="120">
</p>

<h1 align="center">Video Editor</h1>

<p align="center">
  <b>A video editor that runs entirely in the browser.</b> Build the timeline across
  several levels, grade the color with wheels and curves, censor what moves, add text,
  images and shapes, and export the finished file.
  <i>Nothing to install, and your videos never leave your computer.</i>
</p>

<p align="center">
  <a href="README.md">Español</a> · <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/Cris223511/video-editor/actions/workflows/ci.yml"><img src="https://github.com/Cris223511/video-editor/actions/workflows/ci.yml/badge.svg" alt="continuous integration status"></a>
  <a href="https://github.com/Cris223511/video-editor/releases/latest"><img src="https://img.shields.io/github/v/release/Cris223511/video-editor?label=release&color=1861ff" alt="latest release"></a>
  <img src="https://img.shields.io/badge/React-19-1861ff" alt="react 19">
  <img src="https://img.shields.io/badge/TypeScript-7-1861ff" alt="typescript 7">
  <img src="https://img.shields.io/badge/Vite-8-1861ff" alt="vite 8">
  <img src="https://img.shields.io/badge/Tailwind-4-1861ff" alt="tailwind 4">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

---

## Live demo

Video Editor runs directly in the browser. It needs no installation or account, and it is free.

**[video-editor-plus.vercel.app](https://video-editor-plus.vercel.app)**

Open it, drag in a video and start editing. What changed in each version is in the [changelog](CHANGELOG.md).

<p align="center">
  <img src="assets/screenshots/inicio.png" alt="Video Editor home screen" width="49%">
  <img src="assets/screenshots/importar.png" alt="media import screen" width="49%">
</p>
<p align="center">
  <img src="assets/screenshots/editor.png" alt="editor with the timeline and the viewer" width="49%">
  <img src="assets/screenshots/transiciones.png" alt="transitions panel applied between two clips" width="49%">
</p>
<p align="center">
  <img src="assets/screenshots/exportar.png" alt="export dialog" width="49%">
</p>

The screenshots use fragments of the open movies *Sintel* and *Big Buck Bunny*, by the Blender Foundation, under a CC BY license.

## How it works

All the work happens inside the browser. You import the files, edit and export without a single frame leaving your computer, with nothing to install and no account to create. It is free and open source, with every feature available.

It is meant for anyone with one specific video to sort out the same day: a trim with music, a vertical piece for social media, a recorded screen tutorial, an interview where a face or a license plate has to be covered. It covers everyday work in a direct way, rather than replacing a desktop suite.

## Features

### Import and media

- **Validated import:** you drag or pick videos and images, and before they join the project their type, their size and their *real binary signature* are checked, not just the extension. The accepted formats are MP4, WebM, MOV, MKV, AVI, M4V and OGV, with a cap of 1.5 GB per file.
- **Media library:** imported files stay to one side with their thumbnail, resolution, duration and weight, ready to bring onto the timeline when you need them.
- **No quantity limit:** the project takes as many media files as your computer can handle, just like a desktop editor.

### Timeline

- **Up to six video levels:** clips stack on independent tracks and move from one to another without losing their place in time. The top level is the one you see, and each adjusts its height by pulling its bottom edge.
- **Lanes for text, images and audio:** besides video, there is a lane for text and shapes, one for images and one for audio, each with several rows to separate elements that overlap in time. A new row appears with the lane button or by dropping a block below the last one, and every lane keeps its own row height and an editable name.
- **Trimming and splitting:** set each clip's in and out points by dragging its edges, or cut the clip wherever the playhead is. Trimming is non-destructive, so the material you left out is still there if you change your mind.
- **Magnetic dragging:** clips snap to the start, to the playhead and to the edges of other clips, layers and audio regions, so they fit together without leaving thousandth-of-a-second gaps.
- **Speed per clip:** from 0.25x to 4x, with quick presets for the usual values. The clip keeps the same piece of video and its footprint on the track is recalculated automatically.
- **Closing empty gaps:** when a gap is left between two clips it is marked with a dashed border, and closing it pulls everything behind it on that level forward by exactly its length. The other levels are untouched, so the sync does not break.
- **Alignment guides:** moving a layer over the preview brings up guides that snap it to the center and edges of the canvas, and to those of the other layers as well. Holding **Alt** turns snapping off, for when something has to sit right next to a guide.
- **Timeline zoom:** zoom in to work on detail or out to see the whole edit, with the buttons, the keys or **Ctrl** and the mouse wheel, which keeps the second under the cursor fixed in place.
- **Frame strip:** each clip shows its content as thumbnails spread along its duration, not a single stretched image, so you recognize it at a glance without playing it.

### Transitions

There are **thirty transitions**, grouped into six families and described as data in a single catalog. That is what guarantees that what you see while editing is identical to what comes out exported, because the preview and the compositor run the same engine.

- **Fades:** cross fade with the previous shot, fade to black and fade to white.
- **Wipes:** right, left, up, down, diagonal and four rounded ones by corner, with the edge of the cut slightly softened so it does not look cheap.
- **Shapes and openings:** blinds, horizontal doors, vertical doors, circular wipe, diamond and thirds.
- **Zooms and pushes:** push in all four directions, zoom in and zoom out.
- **Blur and flashes:** blur, soft glow, light flash, camera flash, zoom punch and a motion blur (camera whip) with the direction you choose.

Between two adjacent clips the transition is a centered cross over the cut, using the tails of the footage and shown with each shot's color and effects already applied, like a desktop editor. The gallery has its own search, which ignores case and accents, and each sample runs the real transition when you hover over it. One click applies it and clicking again removes it. The duration can be set by pulling the edge of the transition on the timeline itself.

The same gallery is not only for clips. A text, a shape, an image or a drawing also enters with the transition you pick, with its own duration and its wedge on the timeline. And on a video clip, the color grade and the effects can fade in over the first seconds instead of being full from the first frame.

### Color grading

- **Wheels per tonal range:** three independent wheels for shadows, midtones and highlights. You drag toward the color you want to give each range, **Shift** fine-tunes the movement and a double click returns the wheel to the center.
- **Curves per channel:** four editable curves, a master one for luminance and one each for the red, green and blue channels. Points are added with a click, bent by dragging and removed with a double click.
- **Tone adjustments:** exposure, contrast, saturation, temperature, tint and sharpness, all from -100 to 100. Negative sharpness softens and positive sharpens.
- **Quick tint:** a one-click color wash: you pick a hue and the whole image leans toward it without darkening, with adjustable strength and removable.
- **Color styles:** one-click presets (basic, warm, cool, cinema, black and white) that fill in the sliders below so you can keep tweaking by hand.

Everything is applied live on the preview and reaches the exported file unchanged, because the wheels travel as a per-channel curve instead of being recomputed separately.

### Effects

Effects move or texture the frame (color lives in Color grading). You can stack several on a clip, each with its own intensity, and they look the same in the preview and in the exported file.

- **Blurs and enhancement:** focus blur, directional motion blur, sharp and glowing, glow, action camera (GoPro-style lens curvature) and chromatic (chromatic aberration, the color-channel split).
- **Seventeen animated textures** painted per frame: film grain, old cinema, silent film, old projector, dust and scratches, VHS, CRT monitor, Camera 2000, TV static, digital glitch, interference, 80s neon, light leaks, color leaks, bokeh lights, snow and rain.
- **Fallback color filters** (light, color, era, ambiance and cinema), kept so saved projects don't break even though color is now done in Color grading.

### Impacts

Momentary effects inside a clip, placed as a dot on the timeline. They affect everything on screen at that instant and can be stretched from one clip into the next, with their duration, strength and, depending on the type, their color, direction or smoothness.

- **Camera:** bounce, zoom, shake, heartbeat, movement (fast camera shake with blur), flash (in the color you pick, black by default), flare and blink.
- **Neon and volume:** neon outline, 3D lines, rays and stains, the last one soft blobs that wander across the frame and invert the color of whatever they cover.

### Motion censorship

- **Three shapes:** circle, rectangle or free brush, which you use to draw the mask over the video itself and set the stroke width.
- **Three effects:** pixelate, blur or cover completely, with adjustable intensity on the first two.
- **Path recorded with the cursor:** you play the video and drag the element following whatever you want to cover. Every instant is stored as a point.
- **Slow motion while recording:** the video can play at half or quarter speed while the recording lasts, which is what makes it possible to follow a face or a plate moving fast. The path is stored in the video's real time, not the slowed-down one.
- **Editable path:** the track is drawn over the preview and any node can be dragged to correct where it goes, or removed with a double click. A single point can also be added at the playhead position.

Motion is not exclusive to censorship: text, images, shapes and drawings are animated with the same controls.

### Layers over the video

- **Text:** content, twelve typefaces previewed in their own lettering, size from 8 to 400 px, bold, italic, underline, alignment, color and opacity. It also takes its own background with color and opacity, an outline with color and width, and a shadow.
- **Images:** logos and photos on top, in their own timeline lane, sized from 3 to 200 % of the canvas width, with independent cropping on each of the four sides and adjustable opacity. When resized they keep their proportion, and holding Shift deforms them freely. PNG, JPG, WebP, GIF, BMP and AVIF up to 20 MB are accepted, with their binary signature checked too.
- **Shapes:** rectangle, rounded, ellipse, triangle, star, line and arrow, with independent fill and border, or color and width in the case of the line and the arrow.
- **Frame:** twenty-four styles split into four tabbed categories. Classic (solid, double, dashed, dotted, rounded, corners, polaroid, shadow, vignette and gradient), light (neon, double neon and glow), cinema (film strip, cinema bars and viewfinder) and moving ones (pulsing neon, spinning border, chasing lights, running tape, rainbow, breathing border, living corners and recording). Each one offers only the controls that fit it, such as color, second color, thickness, distance from the edge, corners, speed and opacity, and it looks the same in the preview and in the exported file.

Every layer is moved and resized with eight handles in the preview, keeping its proportions if you hold **Shift**, and on the timeline you decide from which second to which second it appears.

### Audio

- **Overall volume** for the project, from 0 to 200 %, with a mute button that remembers the previous level.
- **Per-clip audio:** when you pick a video clip, the Audio panel lets you set its volume, its fade in and fade out and its mute, not just the overall sound or the standalone audios.
- **Volume regions:** you drag the region icon from the panel onto the audio lane, trim it on the timeline and give it its own gain between 0 and 200 %. Handy for dropping the music right where somebody speaks, or for muting just one fragment.

### Canvas

- **Six aspect ratios:** 16:9, 9:16, 1:1, 4:5, 4:3 and 3:4, or automatic fitting to the dimensions of the first video.
- **Filling the bands:** when the video does not cover the whole canvas, the leftover areas are filled with a color of your choosing or with the video itself, enlarged and blurred, with adjustable blur. This is the usual way to place a vertical shot on a landscape canvas without leaving two flat strips.

### Export

- **All inside the browser:** every frame is decoded with WebCodecs, composed onto a canvas at the chosen resolution and encoded with WebCodecs as well, without going through playback. No file leaves the computer.
- **Faster than real time:** the encoder sets the pace rather than the clock, so a one-minute video exports in a few seconds.
- **Written straight to disk:** the file is saved in browser storage as it is encoded, and the audio is mixed in ten-second blocks. Memory does not grow with the duration, so a one-hour project does not need several free gigabytes.
- **Picture and sound aligned:** both come from the same frame clock, where frame n lands at n divided by the frames per second, so the offset stays below one frame.
- **A single engine:** if something fails you get the reason, with no silent retry using another method. If the hardware decoder stops responding, only that video is reopened in software.
- **Formats:** MP4, WebM and MKV are written directly, with H.264, H.265 when the machine supports it, and VP9. MOV, AVI, FLV, 3GP and WMV are built afterwards with ffmpeg.wasm, which only downloads when you pick them.
- **24, 30 or 60 frames per second,** chosen before starting. The estimated file size is shown before exporting and adjusts to the frame rate.
- **Optional compression:** by default the video keeps the quality of the original and nothing is squeezed. If you want a lighter file you can raise the compression, and the estimated size updates instantly.
- **Progress and cancellation:** you see the progress, the current frame and the time left, and you can stop halfway without leaving temporary files behind.

### Saved projects

- **Saved in the browser itself:** projects live in IndexedDB with their videos included, not as text, so they survive closing the tab. A project keeps its identity between saves, so saving again updates the same one instead of leaving copies behind.
- **Autosave** four seconds after the last change that matters, with a notice in the top bar when there are pending changes and another one before closing the tab. Moving the playhead or switching tools does not trigger a save.
- **Download and import:** a project is packed into a `.veproj` file with its media inside, ready to take to another computer and open again. On import it gets a new identity, so bringing it in twice does not overwrite what you already had.
- **Listing with search,** which ignores case and accents, four sort criteria (newest, oldest and by name in both directions) and pagination six at a time. Each card shows the cover, duration, number of media files and the creation and last-edited dates.
- **Duplicate, download and delete** from the card itself, with a confirmation before deleting because the stored videos go with it.
- **Details sheet:** each project opens a sheet with what is known about it and its files, from the clips, levels and layers to the output resolution and aspect ratio, the space used and, for each media file, its dimensions, orientation, duration, format and megapixels.
- **Its own address:** every open project has its link, so you can reload the page or bookmark it without losing track of which one you were working on.
- **Space warning:** the application checks how much the browser reserves on the computer and how much you have used, to warn you before a save is rejected for lack of room.

### Presentation site

The application does not start in the editor, but on a site that explains what it does and lets you try it before importing anything.

- **Home page with demos that really work:** the color wheels, eight of the transitions, the censorship with its draggable box, the preview controls and the canvas ratio change. These are not recorded videos, they run the same engine as the editor.
- **A tour of the tools,** which advances on its own until you touch one, with the editing and export represented in animated mockups.
- **Frequently asked questions** and a step-by-step of how a video is built from start to finish.
- **User manual** on its own page, covering editing, color, layers, censorship, saving and exporting step by step, plus the shortcut table.
- **Terms and conditions** and **privacy policy,** written to be understood on a single read, with a side index generated from the sections themselves that marks how far you have read.

### Interface

- **Light and dark theme,** with light by default and a fade between the two instead of an abrupt jump.
- **Eleven tools** on a fixed side rail: project, properties, canvas, frame, text, image, shape, audio, censorship, speed and tone. It stays visible even if you collapse the panel.
- **Contextual options panel:** each tool shows only its own controls, and what you adjust is visible in the preview as you move it. Selecting a clip, a layer or a region opens its tool directly.
- **Adjustable panels,** to give more room to the preview or the timeline depending on what you are doing.
- **Everything local:** *no accounts, no watermarks, no paid features.*

## Keyboard shortcuts

| Action | Shortcut |
| ------ | -------- |
| Play or pause | `Spacebar` |
| Split at the playhead | `S` |
| Delete the selection (clip, layer or audio region) | `Del` or `Backspace` |
| Move the playhead one frame | `←` and `→` |
| Move the playhead one second | `Shift` + `←` or `→` |
| Go to the start or the end | `Home` and `End` |
| Zoom the timeline in or out | `+` and `-`, or `Ctrl` + mouse wheel |
| Drop the selection | `Esc` |

There is no save shortcut because you do not need one: the project saves itself on every change. While you are typing in a text field the shortcuts do not fire, so the spacebar writes a space instead of splitting the video.

## Requirements

A recent desktop browser based on Chromium or Firefox. There is nothing to install, no permissions to grant, and no need to stay connected once the page has loaded. To save projects it helps to have free disk space, because they include the full videos.

## Running locally

You only need **Node.js 22** or later.

```
npm install
npm run dev
```

Vite serves the application at `http://localhost:5173`.

## Commands

| Command | What it does |
| ------- | ------------ |
| `npm run dev` | Development server with hot reload. |
| `npm run build` | Type-checks and builds the production version into `dist`. |
| `npm run preview` | Serves the build result locally. |
| `npm test` | Runs the tests with Vitest. |

## Technology

| Component | Tool | What it is used for |
| --------- | ---- | ------------------- |
| Interface | [React 19](https://react.dev/) and [TypeScript 7](https://www.typescriptlang.org/) | The application and its components, strictly typed |
| Bundling | [Vite 8](https://vite.dev/) | Development server and production build |
| Styles | [Tailwind CSS 4](https://tailwindcss.com/) | The design and the light or dark theme |
| State | [Zustand](https://zustand-demo.pmnd.rs/) | The project, editor, theme and view state |
| Routing | [React Router](https://reactrouter.com/) | One address per view, reloadable and shareable |
| Animation | [Framer Motion](https://www.framer.com/motion/) and [Lenis](https://lenis.darkroom.engineering/) | Interface transitions and the site's smooth scrolling |
| Components | [Radix UI](https://www.radix-ui.com/), [Embla](https://www.embla-carousel.com/), [react-resizable-panels](https://github.com/bvaughn/react-resizable-panels) | Dialogs, accordions, menus, carousels and adjustable panels |
| UI details | [lucide-react](https://lucide.dev/), [react-colorful](https://omgovich.github.io/react-colorful/), [Sonner](https://sonner.emilkowal.ski/) | Vector icons, color pickers and notices |
| Typefaces | Inter and Plus Jakarta Sans | Served from the package itself, never requested from third parties |
| Export | WebCodecs, [Mediabunny](https://mediabunny.dev/), Canvas and Web Audio | Decoding, composition, encoding and packaging, all in the browser |
| Storage | IndexedDB | Saved projects with their media |
| Tests | [Vitest](https://vitest.dev/) | The engine logic and the state behavior |

The editing engine (validation, media analysis, color, transitions, compositor and export) lives in `src/lib`, **separate from the interface** in `src/components` and `src/features`, so the logic does not depend on React.

## Project structure

```
video-editor/
├── index.html
├── vite.config.ts            vite, vitest and the COOP/COEP headers for ffmpeg.wasm
├── vercel.json               security and cache headers in production
├── .github/workflows/        continuous integration (types, tests and build)
├── assets/                   logo and README screenshots
├── public/                   favicon, social image, robots.txt and sitemap.xml
├── tests/                    vitest tests (logic, formats, transitions and store)
└── src/
    ├── main.tsx              entry point
    ├── App.tsx               application root
    ├── routes.tsx            router and the address of each view
    ├── routePaths.ts         the addresses in one place
    ├── index.css             theme tokens (@theme) and base styles
    ├── config/               version, limits and accepted formats
    ├── types/                domain types (media, layers, audio, frame, time)
    ├── lib/                  engine with no react dependency
    │   ├── validation/       file validation (type, size, signature)
    │   ├── media/            video analysis and thumbnails
    │   ├── layers/           layers, motion, geometry and guides
    │   ├── color/            wheels, curves and tone adjustments
    │   ├── effects/          effects and looks
    │   ├── impacts/          visual impacts
    │   ├── frames/           frames
    │   ├── transitions/      catalog, engine and painting
    │   ├── audio/            gain per strip
    │   ├── timeline/         timeline calculations
    │   ├── project/          storage, packaging and session
    │   ├── export/           compositor and export
    │   ├── scroll/           smooth scrolling for the site
    │   ├── ui/               interaction helpers
    │   └── format/           formatting helpers
    ├── store/                global state (theme, project, view and editor)
    │   └── editor/           the editor split into slices with its history
    ├── components/
    │   ├── ui/               icons, notices, controls, wheels and curves
    │   ├── site/             pieces and demos of the presentation site
    │   └── layout/           top bar, navigation and footer
    ├── pages/                home, manual, legal pages and not found page
    └── features/
        ├── import/           import screen
        ├── projects/         list and detail of the saved projects
        └── editor/           viewer, panels, timeline and export
```

## Privacy

> **Your videos are processed entirely on your computer.** Nothing is uploaded to any server, neither while you edit nor when you export. There are no accounts, no tracking and no analytics. The projects you save stay in your own browser's storage, and deleting them from the application really does remove them.

## Contributing

Bug reports and ideas are welcome in the [issues](https://github.com/Cris223511/video-editor/issues). To contribute code, open a *pull request*. The project runs with `npm install` and `npm run dev`, with no extra setup.

## License

**MIT** © [Cris223511](https://github.com/Cris223511). You can use it, modify it and share it freely. The full text is in the [LICENSE](LICENSE) file.
