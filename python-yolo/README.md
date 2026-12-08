# SmartPark — Python YOLO Inference Service

Lightweight Flask microservice for vehicle detection in CCTV frames.
Uses **YOLOv5n ONNX + OpenCV DNN** — no PyTorch, no ONNX Runtime needed.
Works on any CPU including older Intel chips (e.g. i5-5300U, Broadwell 2014).

## Prerequisites

- Python 3.9 or higher (tested on 3.13)

## Setup

```bash
# Navigate to this directory
cd python-yolo

# Create a virtual environment
python -m venv venv

# Activate it (Windows)
venv\Scripts\activate

# Install dependencies (OpenCV, Flask, NumPy — no PyTorch needed)
pip install -r requirements.txt
```

## Running the Service

```bash
python app.py
```

On first run, `yolov5n.onnx` (~7 MB) is **automatically downloaded** from the
YOLOv5 v7.0 GitHub release. After that, subsequent starts are instant.

You should see:

```
Downloading yolov5n.onnx (~7 MB) from GitHub...
Download complete.
Loading YOLOv5n ONNX model via OpenCV DNN...
OpenCV DNN session ready.
 * Running on http://127.0.0.1:8000
```

## Running the Full Stack

Start all three services in separate terminals:

| Service          | Command                                    | Port |
|------------------|--------------------------------------------|------|
| Vite + React     | `npm run dev-node` (from project root)     | 5173 |
| Node.js API      | `cd server && npm run dev`                 | 5000 |
| Python YOLO      | `cd python-yolo && python app.py`          | 8000 |

The Vite dev server proxies `/yolo/*` requests to Flask automatically.

## API

### `GET /health`
```json
{ "status": "ok", "model": "YOLOv5n-ONNX", "runtime": "OpenCV-DNN" }
```

### `POST /detect`
**Request:** `{ "url": "<cctv_stream_or_image_url>" }`

**Response:**
```json
{
  "detections": [
    { "class": "car", "confidence": 0.87, "bbox": [x1, y1, x2, y2] }
  ],
  "img_width": 1280,
  "img_height": 720,
  "count": 1
}
```

> `bbox` is `[x1, y1, x2, y2]` in **original image pixel coordinates**.
> The frontend applies `scaleFactor = 800 / img_width` to align vehicle
> bounding boxes with the slot polygons drawn in SlotDrawer (which also
> scales the CCTV image to 800px wide).

## Detected Vehicle Classes

| Class      | COCO ID |
|------------|---------|
| car        | 2       |
| motorcycle | 3       |
| bus        | 5       |
| truck      | 7       |

## Why Not PyTorch / ONNX Runtime?

Both fail with `WinError 1114` (DLL initializer crash) on older Intel CPUs
(pre-Skylake or without AVX-512). OpenCV DNN has no such requirement and
provides equivalent inference performance for this use case.
