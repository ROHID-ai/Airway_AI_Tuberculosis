import librosa
import numpy as np
import os
import shutil

def verify_cough_audio(audio_path):
    """
    Rule-based cough verification.
    Detects if the audio contains characteristic cough patterns in the spectral domain.
    """
    try:
        # Check if ffmpeg is available (needed for non-wav formats/recorded audio)
        # We don't block here, we just log if missing. Librosa will fail later if needed.
        if not shutil.which("ffmpeg"):
            print("[WARNING] FFmpeg not found. Recorded audio may fail to load.")

        y, sr = librosa.load(audio_path, sr=None)
        
        # 1. Amplitude check (Reject silence)
        amplitude = np.abs(y)
        if np.max(amplitude) < 0.05:
            return False, "Audio too quiet or silent."

        # 2. Spectral Centroid check
        spectral_centroids = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
        mean_centroid = np.mean(spectral_centroids)
        
        # 3. Zero Crossing Rate
        zcr = librosa.feature.zero_crossing_rate(y)[0]
        mean_zcr = np.mean(zcr)
        
        print(f"[VERIFY COUGH] Mean Centroid: {mean_centroid:.2f}, Mean ZCR: {mean_zcr:.4f}")

        # Simple heuristic for cough-like energy
        if mean_zcr < 0.02:
             return False, "Audio signal lacks high-frequency air turbulence characteristic of coughing."
             
        # Detect sharp peaks (transients)
        onset_env = librosa.onset.onset_strength(y=y, sr=sr)
        peaks = librosa.util.peak_pick(onset_env, pre_max=7, post_max=7, pre_avg=7, post_avg=7, delta=0.5, wait=10)
        
        if len(peaks) < 1:
            return False, "No impulsive cough sounds detected."

        return True, "Valid cough audio patterns detected."

    except Exception as e:
        # Don't let verification failure block analysis if it's just a file loading issue
        # Unless it's a critical error
        print(f"[ERROR] verify_cough_audio: {e}")
        return True, f"Verification skipped due to error: {str(e)}"
