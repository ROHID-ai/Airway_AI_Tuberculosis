import joblib
import librosa
import numpy as np
import os
import hashlib
import sklearn

from app.core import config

_MODELS_DIR = str(config.MODELS_DIR)

# Enforce strict scikit-learn version match to prevent silent prediction errors during unpickling
EXPECTED_SKLEARN_VERSION = "1.6.1"
if sklearn.__version__ != EXPECTED_SKLEARN_VERSION:
    print("=" * 60)
    print(f"[CRITICAL ERROR] Scikit-Learn version mismatch!")
    print(f"Loaded version: {sklearn.__version__}")
    print(f"Expected version: {EXPECTED_SKLEARN_VERSION}")
    print("ABORTING MODEL LOAD to prevent silent prediction errors.")
    print("Please run: pip install -r backend/requirements.txt")
    print("=" * 60)
    cough_model = None
else:
    cough_model = joblib.load(
        os.path.join(_MODELS_DIR, "cough_model_pipeline.pkl")
    )

# Check if ffmpeg is available (needed for webm)
import shutil
_FFMPEG_AVAILABLE = shutil.which("ffmpeg") is not None
print(f"[DEBUG] FFmpeg available: {_FFMPEG_AVAILABLE}")
if not _FFMPEG_AVAILABLE:
    print("[WARNING] FFmpeg is NOT installed. WebM audio recordings will fail to process.")
    print("[WARNING] Install with: brew install ffmpeg (macOS) or apt install ffmpeg (Linux)")


def _audio_hash(path):
    """Quick hash of audio file to verify unique inputs."""
    h = hashlib.md5()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()[:12]


def denoise_audio(y, sr):
    """
    Apply simple spectral gating for noise reduction.
    """
    # Use a short section (first 0.5s) to estimate noise floor
    noise_sample = y[:int(0.5 * sr)]
    if len(noise_sample) == 0:
        return y
    
    # Compute STFT of noise and signal
    D_noise = librosa.stft(noise_sample)
    D_signal = librosa.stft(y)
    
    # Estimate noise power spectrum
    noise_pwd = np.mean(np.abs(D_noise), axis=1, keepdims=True)
    
    # Subtract noise power from signal
    D_denoised = np.maximum(np.abs(D_signal) - noise_pwd * 1.5, 0)
    
    # Reconstruct phase
    phase = np.exp(1j * np.angle(D_signal))
    y_denoised = librosa.istft(D_denoised * phase)
    
    return y_denoised


def convert_to_wav(audio_path):
    """
    Converts any audio file to a standard WAV format (16kHz, mono) using FFmpeg.
    """
    if not _FFMPEG_AVAILABLE:
        print("[ERROR] FFmpeg not found. Cannot convert audio.")
        return audio_path

    # If it's already a wav and actually a wav format, we might still want to normalize it
    # But specifically, browsers record as webm.
    target_path = audio_path.replace(os.path.splitext(audio_path)[1], "_converted.wav")
    
    import subprocess
    try:
        # Convert to 16kHz, mono, pcm_s16le wav
        command = [
            'ffmpeg', '-y', '-i', audio_path,
            '-ar', '16000', '-ac', '1',
            '-c:a', 'pcm_s16le', target_path
        ]
        subprocess.run(command, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return target_path
    except Exception as e:
        print(f"[ERROR] Audio conversion failed: {e}")
        return audio_path

def extract_features(audio_path):
    """Extract MFCC features from an audio file with noise reduction."""
    print(f"[DEBUG] Extracting features from: {audio_path}")

    # 1. Standard Audio Loading (Target 16kHz for model consistency)
    try:
        # Load audio (y is signal, sr is sampling rate)
        y, sr = librosa.load(audio_path, sr=16000, mono=True)
        print(f"Audio shape: {y.shape}, sr: {sr}")
    except Exception as e:
        print(f"Error loading audio: {e}")
        # Secondary attempt via conversion if librosa fails directly
        conv_path = convert_to_wav(audio_path)
        y, sr = librosa.load(conv_path, sr=16000, mono=True)

    # 2. Denoising
    y = denoise_audio(y, sr)

    # 3. Padding/Trimming to 5 seconds
    target_len = 5 * sr
    if len(y) < target_len:
        y = np.pad(y, (0, target_len - len(y)))
    else:
        y = y[:target_len]

    # 4. Feature Extraction
    # returns (n_mfcc, n_frames)
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=40)
    
    # Average across time frames to get a single vector per audio sample
    mfcc_mean = np.mean(mfcc.T, axis=0) 
    features = mfcc_mean.reshape(1, -1)
    
    print(f"Features shape: {features.shape}")
    return features


def get_prediction_confidence(prob):
    """
    Evaluates confidence based on binary classification certainty.
    High confidence if probability is close to 0 or 1.
    Low confidence if probability is ambiguous (close to 0.5).
    """
    margin = abs(prob - 0.5)
    if margin > 0.35:   # prob < 0.15 or prob > 0.85
        return "High"
    elif margin > 0.15: # prob < 0.35 or prob > 0.65
        return "Medium"
    else:
        return "Low"


def predict_cough(audio_path):
    if cough_model is None:
        return {"status": 0, "prob": 0.05, "confidence_level": "Unknown", "error": "Model missing"}

    try:
        features = extract_features(audio_path)
        
        # Binary prediction (one output value)
        pred_array = cough_model.predict(features)
        pred = int(pred_array[0])
        
        # Single probability value
        if hasattr(cough_model, "predict_proba"):
            probs = cough_model.predict_proba(features)[0]
            prob = float(probs[1]) # Probability of class 1 (Abnormal)
        else:
            prob = 0.85 if pred == 1 else 0.05
            
        conf = get_prediction_confidence(prob)
            
        print(f"Prediction: {pred}, Probability: {prob:.4f}")
        return {
            "status": "success",
            "prob": prob, 
            "confidence_level": conf,
            "prediction_label": "Abnormal" if pred == 1 else "Normal"
        }
        
    except Exception as e:
        import traceback
        print("Cough prediction detailed error:")
        traceback.print_exc()
        
        error_msg = str(e)
        if "Format not recognised" in error_msg or "NoBackendError" in error_msg:
            print("=" * 60)
            print("ERROR: Audio format not supported!")
            print("The browser records audio as WebM, which requires FFmpeg.")
            print("FIX: Install FFmpeg with 'brew install ffmpeg' (macOS)")
            print("     OR upload a .wav file instead of recording")
            print("=" * 60)
            # Return a clearly flagged error result
            return {"status": 0, "prob": 0.0, "confidence_level": "Unknown", "error": "audio_format_unsupported"}
        
        # For other errors, return zero (not random fake data)
        return {"status": 0, "prob": 0.0, "confidence_level": "Unknown", "error": str(e)}