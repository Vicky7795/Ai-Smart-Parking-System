"""
SmartPark - Python YOLO Inference Service
Uses YOLOv5n ONNX + OpenCV DNN - no PyTorch, no ONNX Runtime needed.
Works on all CPUs including older Intel chips (i5-5300U etc).
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import requests as req_lib
import base64
import os
from io import BytesIO
from PIL import Image
import numpy as np
import cv2

app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------------------
# Model setup - YOLOv5n ONNX (directly available in YOLOv5 v7.0 releases)
# ---------------------------------------------------------------------------
MODEL_PATH = os.path.join(os.path.dirname(__file__), "yolov5n.onnx")
MODEL_W, MODEL_H = 640, 640
MODEL_URL = "https://github.com/ultralytics/yolov5/releases/download/v7.0/yolov5n.onnx"

def download_model():
    if os.path.exists(MODEL_PATH):
        print(f"Model already present: {MODEL_PATH}")
        return
    print(f"Downloading yolov5n.onnx (~7 MB) from GitHub...")
    r = req_lib.get(MODEL_URL, stream=True, timeout=60)
    r.raise_for_status()
    total = int(r.headers.get("content-length", 0))
    downloaded = 0
    with open(MODEL_PATH, "wb") as f:
        for chunk in r.iter_content(chunk_size=8192):
            f.write(chunk)
            downloaded += len(chunk)
    print(f"Download complete ({downloaded // 1024} KB).")

download_model()

print("Loading YOLOv5n ONNX model via OpenCV DNN...")
net = cv2.dnn.readNetFromONNX(MODEL_PATH)
net.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
net.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)
print("OpenCV DNN session ready.")

# COCO class IDs for vehicles + small movable test objects (cup, bottle, cell phone)
VEHICLE_CLASSES = {
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
    39: "bottle",
    41: "cup",
    67: "cell phone"
}
CONFIDENCE_THRESHOLD = 0.20
IOU_THRESHOLD = 0.45


# ---------------------------------------------------------------------------
# Preprocessing - letterbox (mirrors SlotDrawer canvas scaling)
# ---------------------------------------------------------------------------
def letterbox(img_np, new_w=640, new_h=640):
    """Resize with grey padding preserving aspect ratio."""
    ih, iw = img_np.shape[:2]
    scale = min(new_w / iw, new_h / ih)
    nw, nh = int(iw * scale), int(ih * scale)
    resized = cv2.resize(img_np, (nw, nh))
    canvas = np.full((new_h, new_w, 3), 114, dtype=np.uint8)
    pad_x = (new_w - nw) // 2
    pad_y = (new_h - nh) // 2
    canvas[pad_y:pad_y + nh, pad_x:pad_x + nw] = resized
    return canvas, scale, pad_x, pad_y


# ---------------------------------------------------------------------------
# Inference + NMS
# ---------------------------------------------------------------------------
def run_yolo(img_np):
    """
    Run YOLOv5n inference.
    YOLOv5 ONNX output: [1, 25200, 85]
      85 = cx, cy, w, h, objectness, 80 class scores
    Returns list of {class, confidence, bbox:[x1,y1,x2,y2]} in original pixel coords.
    """
    ih, iw = img_np.shape[:2]
    lb, scale, pad_x, pad_y = letterbox(img_np, MODEL_W, MODEL_H)

    blob = cv2.dnn.blobFromImage(lb, 1.0 / 255.0, (MODEL_W, MODEL_H),
                                  swapRB=True, crop=False)
    net.setInput(blob)
    output = net.forward()   # [1, 25200, 85]
    preds = output[0]        # [25200, 85]

    boxes_xywh = []
    confidences = []
    class_ids = []

    for row in preds:
        objectness = float(row[4])
        if objectness < CONFIDENCE_THRESHOLD:
            continue
        class_scores = row[5:]
        cls_id = int(np.argmax(class_scores))
        class_conf = float(class_scores[cls_id])
        final_conf = objectness * class_conf
        if final_conf < CONFIDENCE_THRESHOLD:
            continue
        if cls_id not in VEHICLE_CLASSES:
            continue

        cx, cy, w, h = row[0], row[1], row[2], row[3]
        # Unscale from letterbox space to original image coords
        cx = (cx - pad_x) / scale
        cy = (cy - pad_y) / scale
        w  = w  / scale
        h  = h  / scale

        x1 = max(0.0, cx - w / 2)
        y1 = max(0.0, cy - h / 2)

        # cv2.dnn.NMSBoxes expects [x, y, w, h] format
        boxes_xywh.append([x1, y1, float(w), float(h)])
        confidences.append(final_conf)
        class_ids.append(cls_id)

    if not boxes_xywh:
        return []

    indices = cv2.dnn.NMSBoxes(boxes_xywh, confidences,
                                CONFIDENCE_THRESHOLD, IOU_THRESHOLD)

    detections = []
    flat = indices.flatten() if hasattr(indices, "flatten") else indices
    for i in flat:
        x, y, w, h = boxes_xywh[i]
        x2 = min(float(iw), x + w)
        y2 = min(float(ih), y + h)
        detections.append({
            "class":      VEHICLE_CLASSES[class_ids[i]],
            "confidence": round(float(confidences[i]), 3),
            "bbox":       [round(float(x), 1), round(float(y), 1), round(float(x2), 1), round(float(y2), 1)],
        })
    return detections


# ---------------------------------------------------------------------------
# Frame fetching
# ---------------------------------------------------------------------------
def fetch_frame(url: str) -> Image.Image:
    """Fetch a single JPEG from a URL, handling MJPEG streams."""
    response = req_lib.get(url, stream=True, timeout=8)
    response.raise_for_status()
    content_type = response.headers.get("content-type", "")

    if "multipart" in content_type:
        buffer = b""
        for chunk in response.iter_content(chunk_size=8192):
            buffer += chunk
            start = buffer.find(b"\xff\xd8")
            end   = buffer.find(b"\xff\xd9")
            if start != -1 and end != -1 and end > start:
                return Image.open(BytesIO(buffer[start: end + 2])).convert("RGB")
            if len(buffer) > 2 * 1024 * 1024:
                buffer = buffer[-1024:]
        raise RuntimeError("Could not extract JPEG frame from MJPEG stream")
    else:
        return Image.open(BytesIO(response.content)).convert("RGB")


# ---------------------------------------------------------------------------
# White Surface Detection
# ---------------------------------------------------------------------------
def check_white_surface_occupancy(img_cv, slots, settings=None):
    """
    Check if there's any non-white object inside the slot polygon.
    White is defined as high value (V) and low saturation (S) in HSV.
    If the non-white pixel ratio inside a slot exceeds a threshold,
    we synthesize a detection for that slot.
    """
    if not slots:
        return []

    if settings is None:
        settings = {}

    enabled = settings.get("enabled", True)
    if not enabled:
        return []

    sat_thresh = settings.get("sat_thresh", 40)
    val_thresh = settings.get("val_thresh", 180)
    min_area_ratio = settings.get("min_area_ratio", 0.02)

    img_h, img_w = img_cv.shape[:2]
    # Factor to convert frontend canvas coordinates (800px width) to image coordinates
    factor = img_w / 800.0

    # Convert image to HSV
    hsv = cv2.cvtColor(img_cv, cv2.COLOR_BGR2HSV)
    s_channel = hsv[:, :, 1]
    v_channel = hsv[:, :, 2]

    # Binary mask of non-white pixels:
    # A pixel is non-white if S >= sat_thresh OR V <= val_thresh
    non_white_mask = (s_channel >= sat_thresh) | (v_channel <= val_thresh)
    non_white_mask = (non_white_mask.astype(np.uint8)) * 255

    synthesized_detections = []

    for slot in slots:
        coords = slot.get("coordinates", [])
        if len(coords) < 3:
            continue

        pts = []
        for c in coords:
            pt_x = int(round(c.get("x", 0) * factor))
            pt_y = int(round(c.get("y", 0) * factor))
            # Clip to image size
            pt_x = max(0, min(img_w - 1, pt_x))
            pt_y = max(0, min(img_h - 1, pt_y))
            pts.append([pt_x, pt_y])

        pts = np.array(pts, dtype=np.int32)

        # Create slot polygon mask
        slot_mask = np.zeros((img_h, img_w), dtype=np.uint8)
        cv2.fillPoly(slot_mask, [pts], 255)

        # Intersect slot mask with non-white mask
        object_in_slot_mask = cv2.bitwise_and(non_white_mask, slot_mask)

        slot_area = np.sum(slot_mask == 255)
        if slot_area == 0:
            continue

        object_pixels = np.sum(object_in_slot_mask == 255)
        ratio = object_pixels / slot_area

        print(f"[WhiteSurface] Slot {slot.get('slotNumber')}: non-white ratio = {ratio:.4f} (threshold = {min_area_ratio})", flush=True)

        if ratio >= min_area_ratio:
            # Calculate slot bounding box
            x_coords = [p[0] for p in pts]
            y_coords = [p[1] for p in pts]
            x1, y1 = min(x_coords), min(y_coords)
            x2, y2 = max(x_coords), max(y_coords)

            synthesized_detections.append({
                "class": "object",
                "confidence": round(float(ratio), 3),
                "bbox": [float(x1), float(y1), float(x2), float(y2)],
                "slotNumber": slot.get("slotNumber")
            })

    return synthesized_detections


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model": "YOLOv5n-ONNX", "runtime": "OpenCV-DNN"})


@app.route("/detect", methods=["POST"])
def detect():
    """
    Run YOLO vehicle detection on a CCTV frame.

    Request:  { "url": "<cctv_url>" }  or  { "frame_b64": "<base64_jpeg>" }
    Response: {
        "detections": [{ "class": "car", "confidence": 0.87, "bbox": [x1,y1,x2,y2] }],
        "img_width": 1280, "img_height": 720, "count": 1
    }

    COORDINATE NOTE:
        bbox values are in original image pixel space.
        The frontend scales to 800-px canvas with: scaleFactor = 800 / img_width
        This exactly mirrors how SlotDrawer scales the CCTV image on the canvas,
        ensuring slot polygon coordinates and vehicle bounding boxes align correctly.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body must be JSON"}), 400

    img = None
    if data.get("url"):
        try:
            img = fetch_frame(data["url"])
        except Exception as exc:
            return jsonify({"error": f"Failed to fetch CCTV frame: {exc}"}), 500
    elif data.get("frame_b64"):
        try:
            img = Image.open(BytesIO(base64.b64decode(data["frame_b64"]))).convert("RGB")
        except Exception as exc:
            return jsonify({"error": f"Failed to decode frame: {exc}"}), 400
    else:
        return jsonify({"error": "Provide 'url' or 'frame_b64'"}), 400

    img_w, img_h = img.size
    # PIL RGB -> OpenCV BGR
    img_cv = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

    detections = run_yolo(img_cv)
    print(f"[YOLO] Source: {data.get('url') or 'base64'}, Detections count: {len(detections)} - {detections}", flush=True)

    # Run white surface detection
    slots = data.get("slots", [])
    white_surface_settings = data.get("white_surface_detection", {})
    white_surface_dets = check_white_surface_occupancy(img_cv, slots, white_surface_settings)

    if white_surface_dets:
        print(f"[WhiteSurface] Adding {len(white_surface_dets)} synthesized detections: {white_surface_dets}", flush=True)
        detections.extend(white_surface_dets)

    return jsonify({
        "detections": detections,
        "img_width":  img_w,
        "img_height": img_h,
        "count":      len(detections),
    })


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8000)), debug=False)
