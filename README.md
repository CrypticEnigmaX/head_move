# HeadScroll

A hands-free PDF reader that lets you scroll documents using natural head movements through your laptop webcam — built for comfortable studying when your hands are tucked away.

## Features

- **Local PDF Upload**: Drag and drop or browse any local PDF (or try the built-in **Sample Study PDF**).
- **Real-Time Webcam Head Tracking**: Powered by MediaPipe `FaceLandmarker` running 100% locally in your browser.
- **Natural HeadScroll**: Tilt your head slightly down to scroll down, slightly up to scroll up, and keep your head still to stop.
- **Smart Sensitivity & Scroll Speed**: Choose **Slow**, **Medium**, or **Fast** scroll speed and fine-tune the sensitivity slider (`1–10`).
- **Auto & On-Demand Calibration**: Learns your natural resting head position automatically on startup, or anytime you press `C` / **Calibrate**.
- **Pause / Resume & Manual Controls**: Press `Space` (or `P`) to pause/resume head tracking at any time. Mouse wheel, scrollbar, and arrow/page keys always work.
- **Fullscreen Mode**: Press `F` for distraction-free reading with a minimal floating HUD pill.
- **100% Private**: All webcam video and PDF rendering stay strictly inside your browser — nothing is uploaded or sent to any server.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` / `P` | Pause or resume HeadScroll |
| `C` | Calibrate neutral head position |
| `F` | Toggle fullscreen reading |
| `+` / `-` | Zoom in / out |
| `ArrowUp` / `ArrowDown` / `PageUp` / `PageDown` | Manual scroll |

## Local Installation

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- A laptop or USB webcam

### Setup & Run

```bash
# 1. Clone the repository
git clone https://github.com/CrypticEnigmaX/head_move.git
cd head_move

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL printed in your terminal (typically `http://localhost:5173`), upload a PDF (or click **Try Sample Study PDF**), and click **Enable HeadScroll** to allow webcam access.

### Production Build

```bash
npm run build
npm run preview
```

## Tech Stack

- **React 19 + TypeScript + Vite**
- **`pdfjs-dist`** for client-side PDF rendering
- **`@mediapipe/tasks-vision`** (`FaceLandmarker`) for local in-browser face & head-pitch tracking
- **`lucide-react`** for icons
