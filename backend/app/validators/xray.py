import cv2
import numpy as np
import os

def verify_chest_xray(image_path):
    """
    Checks if an image is likely a Chest X-ray using Grayscale and Contrast rules.
    Returns: is_valid (bool), error_message (str)
    """
    if not os.path.exists(image_path):
        return False, "File not found."

    img = cv2.imread(image_path)
    if img is None:
        return False, "Could not open image."

    # 1. Grayscale Check
    # Chest X-rays should be predominantly grayscale. Normal colored photos will have a high color variance.
    if len(img.shape) == 3 and img.shape[2] == 3:
        b, g, r = cv2.split(img)
        mean_diff = (np.mean(cv2.absdiff(b, g)) + np.mean(cv2.absdiff(g, r)) + np.mean(cv2.absdiff(b, r))) / 3.0
        
        # A threshold of 50 for the absolute difference between channels allows for tinted (e.g., blue) radiology images
        if mean_diff > 50:
            return False, "Uploaded image is not a chest X-ray. Please upload a valid radiology image."
            
    # 2. Brightness & Contrast Check
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if len(img.shape) == 3 else img
    std_dev = np.std(gray)
    
    # Simple photos, single-color images, or flat textures will have very low standard deviation
    if std_dev < 15:
        return False, "Uploaded image is not a chest X-ray. Please upload a valid radiology image."

    # 3. Colour consistency: an X-ray is grey, or grey with one even tint, so a pixel's
    # colour follows from its brightness. Photos have different colours at the same brightness.
    small = cv2.resize(img, (256, 256), interpolation=cv2.INTER_AREA).astype(np.float32)
    level = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    bins = (level // 8).astype(int)
    expected = np.zeros_like(small)
    for b in np.unique(bins):
        mask = bins == b
        expected[mask] = np.median(small[mask] - level[mask][:, None], axis=0) + level[mask][:, None]
    off_tint = np.mean(np.abs(small - expected).max(axis=2) > 12)
    if off_tint > 0.03:
        return False, "This looks like a colour photo, not a chest X-ray. Please upload a chest X-ray image."

    return True, "Valid"
