# Airway AI

Respiratory screening from three inputs: a chest X-ray, a cough recording and a short symptom
form. The app estimates pneumonia and tuberculosis probabilities, shows where the X-ray model
looked (Grad-CAM), combines the three inputs into one risk score, suggests hospitals and
exports a PDF report.

> This is a screening project, not a medical device. Results are not a diagnosis.

## Project structure

```
.
├── backend/                  FastAPI server (Python)
│   ├── app/
│   │   ├── main.py           application setup
│   │   ├── api/routes/       one file per endpoint group
│   │   ├── core/             settings and error handling
│   │   ├── schemas/          request and response models
│   │   ├── services/         diagnosis rules, fusion, hospitals, chat
│   │   ├── ml/               model loading, inference, Grad-CAM
│   │   ├── validators/       checks on uploaded files
│   │   └── utils/
│   ├── data/                 hospital list, displayed model metrics
│   ├── models/               trained models
│   ├── storage/              uploads and heatmaps created while running
│   └── tests/
├── frontend/                 React + TypeScript + Tailwind (Vite)
│   └── src/
│       ├── components/       grouped by screen; shared pieces in ui/
│       ├── context/          language and dark mode
│       ├── index.css         shared styles and light/dark colour tokens
│       ├── i18n/             translations (en, hi, ta, te, kn, ml)
│       ├── services/         calls to the backend
│       ├── types/
│       └── utils/
├── scripts/                  setup, start and test scripts
└── package.json              commands for the whole project
```

## Interface

A clean, Apple/Google style layout: full-width pages, large type, white cards, one accent colour,
and frosted glass for the top bar and chat. It has light and dark themes and layouts for phones
and desktops. Shared styles (`.card`, `.tile`, `.btn`, `.field`) are in
`frontend/src/index.css`.

## Radiological findings

Everything in this section is worked out from the uploaded X-ray:

- each model's score and status: detected (60% or more), borderline (30 to 60%), below
  threshold, or not assessed;
- where the model looked, measured on its Grad-CAM map: the strongest zone and side, the share
  of the image in strong focus, and the split between upper, middle and lower zones;
- the heatmaps, which can be switched and faded over the original image;
- the explanation text, built from those values in the selected language.

The attention measurements show what a model looked at. They do not outline disease.

## Requirements

- Python 3.11 or 3.12 (tested with 3.12)
- Node.js 18 or newer
- ffmpeg, needed for recorded audio (macOS: `brew install ffmpeg`)

The scripts are POSIX shell scripts (macOS, Linux, or WSL on Windows).

## Setup

```sh
npm run setup
```

This creates `backend/.venv`, installs the Python and JavaScript packages, and creates
`backend/.env` and `frontend/.env` if they do not exist.

For the chat assistant, put a key from <https://console.groq.com/keys> in `backend/.env`:

```
GROQ_API_KEY=your-key
```

Everything else works without a key.

## Run

Use one of these. They all use port 5001, so run only one at a time. Press `Ctrl+C` to stop.

### One server

```sh
npm start
```

Builds the frontend, then one FastAPI server delivers both the app and the API at
<http://127.0.0.1:5001>. Run it again after changing the frontend.

### Two servers, one command (for development)

```sh
npm run dev
```

Frontend changes appear in the browser as you save.

### Two servers, two terminals

```sh
npm run dev:backend     # terminal 1
npm run dev:frontend    # terminal 2
```

| What                 | `npm start`                  | development                  |
| -------------------- | ---------------------------- | ---------------------------- |
| App                  | <http://127.0.0.1:5001>      | <http://localhost:5173>      |
| API                  | <http://127.0.0.1:5001>      | <http://127.0.0.1:5001>      |
| Interactive API docs | <http://127.0.0.1:5001/docs> | <http://127.0.0.1:5001/docs> |

## Test

```sh
npm test
```

Runs the backend tests, then the frontend type check, lint and production build. The tests
cover the API and the decision rules. They do not measure model accuracy.

## API

| Method | Path                       | Input                                        | Returns                              |
| ------ | -------------------------- | -------------------------------------------- | ------------------------------------ |
| GET    | `/health`                  |                                              | server status, loaded models         |
| GET    | `/api/metrics`             |                                              | contents of `data/model_metrics.json` |
| POST   | `/predict-xray`            | file field `xray` (max 10 MB)                | probabilities, diagnosis, findings, heatmaps |
| POST   | `/predict-cough`           | file field `audio` (max 20 MB)               | abnormal cough probability           |
| POST   | `/submit-symptoms`         | JSON symptom form                            | symptom score, 0 to 1                |
| POST   | `/final-result`            | JSON scores from the three steps             | combined risk and advice             |
| POST   | `/hospital-recommendation` | JSON `diagnosis`, `confidence`, `city`       | up to five hospitals                 |
| POST   | `/chat`                    | JSON `message`, `language`, `diagnostic_data` | assistant reply                     |

Heatmap images are served from `/static/xai/`.

## Configuration

`backend/.env` (see `backend/.env.example`):

| Name              | Default                                       |
| ----------------- | --------------------------------------------- |
| `GROQ_API_KEY`    | empty, chat disabled                          |
| `GROQ_MODEL`      | `openai/gpt-oss-120b`                         |
| `API_HOST`        | `127.0.0.1`                                   |
| `API_PORT`        | `5001`                                        |
| `API_RELOAD`      | `0` (set `1` to restart on code changes)      |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` |
| `STORAGE_DIR`     | `backend/storage`                             |
| `SERVE_FRONTEND`  | `0`; `npm start` sets it to `1`               |

`frontend/.env`: `VITE_API_BASE_URL`, default `http://127.0.0.1:5001`. Everything in this file
is visible in the browser, so it must never hold a secret.

## Models

| File (in `backend/models/`)  | Input                   | Description                              |
| ---------------------------- | ----------------------- | ---------------------------------------- |
| `pneumonia_model.keras`      | X-ray, 224×224, 0 to 1  | MobileNetV2 based, one sigmoid output    |
| `TB_model.keras`             | X-ray, 224×224, 0 to 1  | convolutional network, one sigmoid output, read as the probability of TB |
| `cough_model_pipeline.pkl`   | 40 mean MFCC values     | scaler and logistic regression; needs scikit-learn 1.6.1 |

`TB_model.keras` is about 134 MB, above GitHub's 100 MB file limit. To push it, use Git LFS
before the first commit:

```sh
git lfs install
git lfs track "backend/models/*.keras"
```

If the TB model is missing, the app reports tuberculosis as "not assessed" instead of 0%.

## Limitations

- Model accuracy has not been verified in this repository. The figures in
  `data/model_metrics.json` are typed in by hand, not computed by this code.
- Uploaded files and heatmaps stay in `backend/storage/` until you delete them. They can contain
  patient data.
- There is no login or access control. Run it locally; do not expose it to the internet as is.
- The chat assistant sends the typed question and the screening scores to Groq. It does not send
  the patient's name, the X-ray or the audio.
- The hospital list covers Tamil Nadu only.
