"""
xray_models.py
==============
Pneumonia and TB inference on a chest X-ray.
"""

import tensorflow as tf
import cv2
import numpy as np
import os
import hashlib

from app.core import config
from .gradcam import generate_gradcam

# ============================================================
# PATH SETUP
# ============================================================
_MODELS_DIR  = str(config.MODELS_DIR)

# ============================================================
# MODEL LOADING (Load once at startup)
# ============================================================
def _safe_load_model(model_name):
    # Match the file name ignoring case (TB_model.keras == tb_model.keras on any OS)
    found = [f for f in os.listdir(_MODELS_DIR) if f.lower() == model_name.lower()]
    model_path = os.path.join(_MODELS_DIR, found[0] if found else model_name)
    if not os.path.exists(model_path):
        print(f"[BOOT] WARNING: model file missing: {model_path}")
        return None

    try:
        return tf.keras.models.load_model(model_path, compile=False)
    except Exception as exc:
        print(f"[BOOT] WARNING: failed to load {model_name}: {exc}")
        return None


pneumonia_model = _safe_load_model("pneumonia_model.keras")
tb_model = _safe_load_model("tb_model.keras")

# ============================================================
# VARIABILITY CACHE
# ============================================================
_PNEU_CACHE = {}  # { hash: output }
_TB_CACHE = {}    # { hash: output }
_PNEU_REV_CACHE = {} # { output: hash }
_TB_REV_CACHE = {}   # { output: hash }


def _file_hash(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()

def preprocess_xray_strict(img_path):
    """
    INPUT PIPELINE (STRICT)
    - Read file from request
    - Convert to RGB
    - Resize to (224, 224)
    - Normalize: /255.0
    - Expand dims → shape (1, 224, 224, 3)
    """
    if not os.path.isfile(img_path):
        raise FileNotFoundError(f"X-ray file not found: {img_path}")

    img = cv2.imread(img_path)
    if img is None:
        raise ValueError(f"Failed to read image: {img_path}")

    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (224, 224))
    img = img.astype(np.float32) / 255.0
    input_tensor = np.expand_dims(img, axis=0)
    return input_tensor

def _confidence_label(prob):
    margin = abs(prob - 0.5)
    if margin > 0.35:
        return "High"
    elif margin > 0.15:
        return "Medium"
    return "Low"

def predict_pneumonia_with_heatmap(img_path, filename):
    if pneumonia_model is None:
        raise ValueError("Pneumonia model is unavailable on server")

    md5_hash = _file_hash(img_path)
    
    input_tensor = preprocess_xray_strict(img_path)
    
    # ENSURE REAL MODEL INFERENCE
    try:
        pred = pneumonia_model.predict(input_tensor)
    except Exception as e:
        print(f"[CRITICAL] Pneumonia model inference failed: {e}")
        raise ValueError("Model inference failed")

    # LOGGING (MANDATORY per spec)
    print(f"\n[DEBUG] --- PNEUMONIA MODEL INFERENCE ---")
    print(f"[DEBUG] Input File: {filename}")
    print(f"[DEBUG] Input Hash: {md5_hash}")
    print(f"[DEBUG] Input Tensor Shape: {input_tensor.shape}")
    print(f"[DEBUG] Model Output Raw: {pred.tolist()}")

    raw_output_str = str(pred.tolist())
    
    # VARIABILITY TEST (FORCE VARIABILITY CHECK)
    # If the output is the same for different hashes, log it clearly.
    if raw_output_str in _PNEU_REV_CACHE:
        prev_hash = _PNEU_REV_CACHE[raw_output_str]
        if prev_hash != md5_hash:
            print(f"[WARNING] Variability check FAILED! Same output for different images!")
            print(f"  Current Hash: {md5_hash}")
            print(f"  Previous Hash: {prev_hash}")
            print(f"  Output: {raw_output_str}")
            # We don't necessarily raise here yet, but we log the failure.
    
    _PNEU_REV_CACHE[raw_output_str] = md5_hash
    _PNEU_CACHE[md5_hash] = raw_output_str

    if pred.shape[-1] >= 2:
        pneumonia_prob = float(pred[0][1])
    else:
        pneumonia_prob = float(pred[0][0])
        
    conf = _confidence_label(pneumonia_prob)

    original_img = cv2.imread(img_path)
    heatmap_info = generate_gradcam(
        pneumonia_model, input_tensor, original_img,
        filename, pipeline_type="pneumonia", disease_prob=pneumonia_prob
    )

    return {
        "prob": pneumonia_prob,
        "confidence_level": conf,
        "heatmap_url": heatmap_info.get("url", ""),
        "heatmap_region": heatmap_info.get("region", "None"),
        "attention": heatmap_info.get("attention"),
        "heatmap_disease": heatmap_info.get("suggested_disease", "None"),
        "heatmap_type": heatmap_info.get("heatmap_type", "RED"),
        "heatmap_generated": heatmap_info.get("url", "") != ""
    }

def predict_tb_with_heatmap(img_path, filename):
    if tb_model is None:
        print("[API] TB model unavailable: TB is NOT assessed (add models/tb_model.keras)")
        return {
            "prob": None,
            "confidence_level": "Unavailable",
            "heatmap_url": "",
            "heatmap_region": "Model unavailable",
        "attention": None,
            "heatmap_disease": "TB model missing",
            "heatmap_type": "GREEN",
            "heatmap_generated": False,
        }

    md5_hash = _file_hash(img_path)
    
    input_tensor = preprocess_xray_strict(img_path)
    # ENSURE REAL MODEL INFERENCE
    try:
        pred = tb_model.predict(input_tensor)
    except Exception as e:
        print(f"[CRITICAL] TB model inference failed: {e}")
        raise ValueError("Model inference failed")

    # LOGGING (MANDATORY per spec)
    print(f"\n[DEBUG] --- TB MODEL INFERENCE ---")
    print(f"[DEBUG] Input File: {filename}")
    print(f"[DEBUG] Input Hash: {md5_hash}")
    print(f"[DEBUG] Input Tensor Shape: {input_tensor.shape}")
    print(f"[DEBUG] Model Output Raw: {pred.tolist()}")

    raw_output_str = str(pred.tolist())
    
    # VARIABILITY TEST (FORCE VARIABILITY CHECK)
    if raw_output_str in _TB_REV_CACHE:
        prev_hash = _TB_REV_CACHE[raw_output_str]
        if prev_hash != md5_hash:
            print(f"[WARNING] Variability check FAILED for TB! Same output for different images!")
            print(f"  Current Hash: {md5_hash}")
            print(f"  Previous Hash: {prev_hash}")
            print(f"  Output: {raw_output_str}")
    
    _TB_REV_CACHE[raw_output_str] = md5_hash
    _TB_CACHE[md5_hash] = raw_output_str

    if pred.shape[-1] >= 2:
        tb_prob = float(pred[0][1])
    else:
        tb_prob = float(pred[0][0])

    conf = _confidence_label(tb_prob)

    original_img = cv2.imread(img_path)
    heatmap_info = generate_gradcam(
        tb_model, input_tensor, original_img,
        filename, pipeline_type="tb", disease_prob=tb_prob
    )

    return {
        "prob": tb_prob,
        "confidence_level": conf,
        "heatmap_url": heatmap_info.get("url", ""),
        "heatmap_region": heatmap_info.get("region", "None"),
        "attention": heatmap_info.get("attention"),
        "heatmap_disease": heatmap_info.get("suggested_disease", "None"),
        "heatmap_type": heatmap_info.get("heatmap_type", "GREEN"),
        "heatmap_generated": heatmap_info.get("url", "") != ""
    }

def generate_combined_heatmap(img_path, filename, pneu_prob, tb_prob):
    from .gradcam import (
        _find_target_layer, _try_standard_gradcam, _try_saliency_fallback, draw_disclaimer
    )
    try:
        if pneumonia_model is None or tb_model is None:
            print("[COMBINED] Skipping combined heatmap: one or more models unavailable")
            return ""

        input_tensor_pneu = preprocess_xray_strict(img_path)
        input_tensor_tb = preprocess_xray_strict(img_path)
        original_img = cv2.imread(img_path)
        if original_img is None: return ""
        h, w = original_img.shape[:2]

        pneu_layer = _find_target_layer(pneumonia_model, "pneumonia")
        pneu_heatmap = _try_standard_gradcam(pneumonia_model, input_tensor_pneu, pneu_layer)
        if pneu_heatmap is None: pneu_heatmap = _try_saliency_fallback(pneumonia_model, input_tensor_pneu)

        tb_layer = _find_target_layer(tb_model, "tb")
        tb_heatmap = _try_standard_gradcam(tb_model, input_tensor_tb, tb_layer)
        if tb_heatmap is None: tb_heatmap = _try_saliency_fallback(tb_model, input_tensor_tb)
        if pneu_heatmap is None or tb_heatmap is None: return ""

        pneu_heatmap = cv2.resize(pneu_heatmap, (w, h))
        tb_heatmap = cv2.resize(tb_heatmap, (w, h))

        for hm in [pneu_heatmap, tb_heatmap]:
            mx = np.max(hm)
            if mx > 1e-8: hm /= mx

        red = np.zeros((h, w, 3), dtype=np.float32)
        green = np.zeros((h, w, 3), dtype=np.float32)
        red[:, :, 2] = pneu_heatmap
        green[:, :, 1] = tb_heatmap

        base = original_img.astype(np.float32)
        overlay = base * 0.55 + red * 120 * pneu_prob + green * 120 * tb_prob
        overlay = np.clip(overlay, 0, 255).astype(np.uint8)

        overlay = draw_disclaimer(overlay)

        static_id = os.path.splitext(filename)[0]
        combo_name = f"heatmap_{static_id}_combined.png"
        config.XAI_DIR.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(config.XAI_DIR / combo_name), overlay)

        return f"{config.XAI_URL_PREFIX}/{combo_name}"
    except Exception as exc:
        print(f"[COMBINED] Error: {exc}")
        import traceback; traceback.print_exc()
        return ""