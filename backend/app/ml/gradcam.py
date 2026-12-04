"""
gradcam.py — XAI Heatmap Generator
=====================================

STRICT COLOR MAPPING (per spec)
--------------------------------
  RED   (#FF0000) → Pneumonia regions
  GREEN (#00C853) → Tuberculosis regions

DISEASE-BASED LOGIC
-------------------
  IF pneumonia > TB   → RED  heatmap
  IF TB > pneumonia   → GREEN heatmap
  IF both significant → combined RED+GREEN (caller handles via generate_combined_heatmap)
  IF normal           → the leading model is shown; the app explains that nothing was flagged

TWO METHODS (both computed from the model; no drawn-in placeholder heatmaps)
---------------------------------------------------------------------------
  1. Grad-CAM on the pre-sigmoid disease score
  2. Input-gradient saliency, if Grad-CAM cannot run
  If neither works, no heatmap is returned.
"""

import tensorflow as tf
import numpy as np
import cv2
import os

from app.core import config


# ============================================================
# STRICT COLOR PALETTE  (BGR for OpenCV)
# ============================================================
# Pneumonia → RED
_COLOR_PNEUMONIA_BGR  = (0, 0, 255)

# TB → GREEN
_COLOR_TB_BGR         = (0, 255, 0)

# Normal → BLUE
_COLOR_NORMAL_BGR     = (255, 0, 0)

# Heatmap type labels returned to the frontend
_TYPE_PNEUMONIA = "RED"
_TYPE_TB        = "GREEN"
_TYPE_NORMAL    = "BLUE"


# ============================================================
# LAYER TARGETING
# ============================================================
def _find_target_layer(model, pipeline_type):
    """Find the best convolutional layer for Grad-CAM."""
    if pipeline_type.lower() == "pneumonia":
        for name in ["out_relu", "Conv_1_bn", "Conv_1"]:
            try:
                model.get_layer(name)
                print(f"[Grad-CAM] Using named layer: {name}")
                return name
            except ValueError:
                pass

    # Walk the architecture for the deepest Conv2D
    last_conv = None
    for layer in model.layers:
        if isinstance(layer, tf.keras.layers.Conv2D):
            last_conv = layer.name
        if hasattr(layer, 'layers'):
            for sub in layer.layers:
                if isinstance(sub, tf.keras.layers.Conv2D):
                    last_conv = sub.name

    if last_conv:
        print(f"[Grad-CAM] Using deepest Conv2D: {last_conv}")
        return last_conv

    fallback = model.layers[-3].name if len(model.layers) > 3 else model.layers[0].name
    print(f"[Grad-CAM] Ultimate fallback: {fallback}")
    return fallback


# ============================================================
# GRAD-CAM  –  Tier 1 (standard)
# ============================================================
def _forward_to_head(model, img_tensor, layer_name):
    """Return (activations of the target layer, input of the final layer)."""
    if isinstance(model, tf.keras.Sequential):
        # A loaded Sequential model has no .input graph, so run it layer by layer
        x, conv = img_tensor, None
        for layer in model.layers[:-1]:
            x = layer(x, training=False)
            if layer.name == layer_name:
                conv = x
        if conv is None:
            raise ValueError(f"Layer {layer_name} not found")
        return conv, x

    grad_model = tf.keras.Model(
        inputs=model.inputs[0],
        outputs=[model.get_layer(layer_name).output, model.layers[-1].input]
    )
    return grad_model(img_tensor, training=False)


def _try_standard_gradcam(model, img_array, layer_name):
    """Grad-CAM. Returns a 2-D numpy heatmap [0,1] or None."""
    try:
        img_tensor = tf.convert_to_tensor(img_array, dtype=tf.float32)
        head = model.layers[-1]

        with tf.GradientTape() as tape:
            tape.watch(img_tensor)
            conv_outputs, features = _forward_to_head(model, img_tensor, layer_name)
            # Score before the sigmoid: gradients stay usable even at 0% or 100%
            logits = tf.matmul(features, tf.convert_to_tensor(head.kernel))
            logits = logits + tf.convert_to_tensor(head.bias)
            score = logits[:, 1] if logits.shape[-1] >= 2 else logits[:, 0]

        grads = tape.gradient(score, conv_outputs)
        if grads is None:
            print("[Grad-CAM] Tier-1: gradients are None (Keras gradient chain broken)")
            return None

        pooled  = tf.reduce_mean(grads, axis=(0, 1, 2))
        heatmap = (conv_outputs[0] @ pooled[..., tf.newaxis])
        heatmap = tf.squeeze(heatmap).numpy()
        heatmap = np.maximum(heatmap, 0)
        mx = np.max(heatmap)
        if mx > 1e-8:
            heatmap /= mx

        print(f"[Grad-CAM] Tier-1 OK (mean={heatmap.mean():.4f})")
        return heatmap

    except Exception as exc:
        print(f"[Grad-CAM] Tier-1 failed: {exc}")
        return None


# ============================================================
# SALIENCY  –  Tier 2
# ============================================================
def _try_saliency_fallback(model, img_array):
    """Input-gradient saliency — always differentiable.
    Returns a 2-D numpy heatmap [0,1] or None."""
    try:
        img_tensor = tf.convert_to_tensor(img_array, dtype=tf.float32)
        with tf.GradientTape() as tape:
            tape.watch(img_tensor)
            predictions = model(img_tensor, training=False)
            loss = predictions[0, 1] if predictions.shape[-1] >= 2 else predictions[0, 0]

        grads = tape.gradient(loss, img_tensor)
        if grads is None:
            return None

        sal = tf.reduce_mean(tf.abs(grads), axis=-1)[0].numpy()
        mx  = np.max(sal)
        if mx > 1e-8:
            sal /= mx

        print(f"[Grad-CAM] Tier-2 saliency OK (mean={sal.mean():.4f})")
        return sal

    except Exception as exc:
        print(f"[Grad-CAM] Tier-2 failed: {exc}")
        return None


# ============================================================
# ATTENTION MEASUREMENT
# ============================================================
ZONES = ("upper", "middle", "lower")
FOCUS_LEVEL = 0.5  # fraction of the peak value that counts as strong attention


def measure_attention(heatmap):
    """Where a [0, 1] attention map is strongest, measured over the whole image.

    This describes what the model looked at. It does not outline disease.
    Returns None when the map is empty.
    """
    if heatmap.max() <= 1e-8:
        return None

    width = heatmap.shape[1]
    means = [float(part.mean()) for part in np.array_split(heatmap, len(ZONES), axis=0)]
    left = float(heatmap[:, : width // 2].mean())
    right = float(heatmap[:, width // 2:].mean())
    if min(left, right) >= 0.6 * max(left, right):
        side = "both"
    else:
        side = "left" if left > right else "right"  # left / right of the image

    return {
        "zone": ZONES[int(np.argmax(means))],
        "side": side,
        "coverage": float((heatmap >= FOCUS_LEVEL).mean()),
        "zones": {name: mean / sum(means) for name, mean in zip(ZONES, means)},
    }


def _region_text(attention):
    if attention is None:
        return "No focal area"
    side = {"both": "both sides", "left": "left of image", "right": "right of image"}[attention["side"]]
    return f"{attention['zone'].capitalize()} zone, {side}"


# ============================================================
# STRICT COLOR OVERLAY BUILDER
# ============================================================
def _apply_disease_colormap(heatmap_2d, pipeline_type, original_img_bgr):
    """
    Create a colour overlay with STRICT disease-to-color mapping:
      pneumonia → RED
      tb        → GREEN
      normal    → BLUE (light)

    Returns the blended BGR image as uint8.
    """
    h, w = original_img_bgr.shape[:2]
    hm   = cv2.resize(heatmap_2d, (w, h))
    mx   = np.max(hm)
    if mx > 1e-8:
        hm /= mx

    # Build single-channel colour mask in BGR
    mask_bgr = np.zeros((h, w, 3), dtype=np.float32)
    pt = pipeline_type.lower()

    if pt == "pneumonia":
        # RED: boost R channel, suppress G/B
        mask_bgr[:, :, 2] = hm   # Red channel in BGR
        heatmap_type = _TYPE_PNEUMONIA
    elif pt == "tb":
        # GREEN: boost G channel
        mask_bgr[:, :, 1] = hm   # Green channel in BGR
        heatmap_type = _TYPE_TB
    else:
        # BLUE (normal): boost B channel
        mask_bgr[:, :, 0] = hm   # Blue channel in BGR
        heatmap_type = _TYPE_NORMAL

    # Combine: keep base image at 55% + color overlay at 45% * amplitude
    base    = original_img_bgr.astype(np.float32)
    alpha   = 0.50
    colored = (mask_bgr * 255.0 * alpha) + (base * (1.0 - alpha * hm[..., np.newaxis]))
    colored = np.clip(colored, 0, 255).astype(np.uint8)

    return colored, heatmap_type


# ============================================================
# SAFETY NOTICE
# ============================================================
def draw_disclaimer(img):
    """Write the screening notice along the bottom, sized to fit the image.
    Scores and colour legend are shown by the app, in the user's language."""
    h, w = img.shape[:2]
    text = "AI screening only - not for clinical diagnosis"
    font = cv2.FONT_HERSHEY_SIMPLEX
    scale = 0.6 * w / cv2.getTextSize(text, font, 1.0, 1)[0][0]
    thickness = max(1, round(scale * 2))
    text_width = cv2.getTextSize(text, font, scale, thickness)[0][0]
    origin = ((w - text_width) // 2, h - max(4, round(h * 0.015)))
    cv2.putText(img, text, origin, font, scale, (0, 0, 0), thickness + 2, cv2.LINE_AA)
    cv2.putText(img, text, origin, font, scale, (220, 220, 220), thickness, cv2.LINE_AA)
    return img


# ============================================================
# PUBLIC API
# ============================================================
def generate_gradcam(model, img_array, original_img, filename,
                     pipeline_type="pneumonia", disease_prob=0.5):
    """
    Generate a Grad-CAM heatmap with:
      • Strict RED/GREEN/BLUE color coding per disease
      • Grad-CAM, with input-gradient saliency as the fallback
      • Legend and text labels on the image
      • heatmap_type returned in result dict

    Args:
        model        : Keras model
        img_array    : preprocessed (1, H, W, C) tensor
        original_img : BGR numpy array (cv2.imread)
        filename     : base filename for saving
        pipeline_type: "pneumonia" | "tb" | "normal"
        disease_prob : calibrated probability [0–1]

    Returns:
        {
          "url"             : "/static/xai/<filename>",
          "region"          : "Lower zone, left of image" / …,
          "attention"       : see measure_attention, or None,
          "suggested_disease": "Pneumonia detected" / …,
          "heatmap_type"    : "RED" | "GREEN" | "BLUE",
          "heatmap_generated": True
        }
    """
    _default = {
        "url":              "",
        "region":           "Unknown",
        "attention":        None,
        "suggested_disease":"Visualization unavailable",
        "heatmap_type":     _TYPE_NORMAL,
        "heatmap_generated": False
    }

    try:
        if original_img is None:
            print("[Grad-CAM] original_img is None")
            return _default

        # warm up
        try:
            _ = model(img_array, training=False)
        except Exception:
            pass

        h_orig, w_orig = original_img.shape[:2]

        # ── Tier 1 ───────────────────────────────────────────────────────────
        layer_name = _find_target_layer(model, pipeline_type)
        print(f"[Grad-CAM] pipeline={pipeline_type}  layer={layer_name}")
        heatmap = _try_standard_gradcam(model, img_array, layer_name)

        # ── Tier 2 ───────────────────────────────────────────────────────────
        if heatmap is None:
            print("[Grad-CAM] Falling back to saliency (Tier 2)")
            heatmap = _try_saliency_fallback(model, img_array)

        if heatmap is None:
            print("[Grad-CAM] No heatmap could be computed for this image")
            return _default

        # ── Region analysis ──────────────────────────────────────────────────
        heatmap_resized = cv2.resize(heatmap, (w_orig, h_orig))
        mx = np.max(heatmap_resized)
        if mx > 1e-8:
            heatmap_resized /= mx
        attention = measure_attention(heatmap_resized)
        region_desc = _region_text(attention)

        # ── Strict color overlay ──────────────────────────────────────────────
        output_img, heatmap_type = _apply_disease_colormap(
            heatmap_resized, pipeline_type, original_img
        )

        output_img = draw_disclaimer(output_img)

        # ── Disease label string for frontend ────────────────────────────────
        pt = pipeline_type.lower()
        if pt == "pneumonia":
            suggested = ("Pneumonia detected" if disease_prob >= 0.60
                         else "Possible pneumonia" if disease_prob >= 0.30
                         else "No pneumonia pattern")
        elif pt == "tb":
            suggested = ("Tuberculosis suspected" if disease_prob >= 0.60
                         else "Possible TB" if disease_prob >= 0.30
                         else "No TB pattern")
        else:
            suggested = "Normal — no major abnormality"

        # ── Save ─────────────────────────────────────────────────────────────
        static_id    = os.path.splitext(filename)[0]
        heatmap_name = f"heatmap_{static_id}_{pipeline_type.lower()}.png"
        config.XAI_DIR.mkdir(parents=True, exist_ok=True)
        save_path    = str(config.XAI_DIR / heatmap_name)
        cv2.imwrite(save_path, output_img)

        print(f"[Grad-CAM] ✓  Saved: {heatmap_name}  "
              f"color={heatmap_type}  region={region_desc}  "
              f"label={suggested}")

        return {
            "url":               f"{config.XAI_URL_PREFIX}/{heatmap_name}",
            "region":            region_desc,
            "attention":         attention,
            "suggested_disease": suggested,
            "heatmap_type":      heatmap_type,
            "heatmap_generated": True
        }

    except Exception as exc:
        print(f"[Grad-CAM] Unhandled error: {exc}")
        import traceback; traceback.print_exc()
        return _default
