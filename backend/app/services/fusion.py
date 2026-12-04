import numpy as np

# ============================================================
# WEIGHTED LATE FUSION
# Weights per specification:
#   X-ray  → 0.50
#   Audio  → 0.20
#   Symptoms → 0.30
# ============================================================
DEFAULT_WEIGHTS = {
    "xray": 0.50,
    "cough": 0.20,
    "symptoms": 0.30
}


def _get_awareness(diagnosis: str, pneumonia_prob: float, tb_prob: float) -> list:
    """Return disease-specific awareness bullets."""
    if diagnosis == "Inconclusive":
        return [
            "Tuberculosis was NOT checked: no TB model is installed.",
            "This result cannot rule out tuberculosis.",
            "See a doctor for TB testing if you have a persistent cough, fever or weight loss."
        ]
    elif diagnosis == "TB + Pneumonia":
        return [
            "See a doctor promptly for both tuberculosis and pneumonia testing.",
            "Wear a mask and avoid crowded places until tuberculosis is ruled out.",
            "Monitor your breathing; go to ER if worsening."
        ]
    elif diagnosis == "Pneumonia":
        return [
            "Seek medical attention promptly.",
            "Antibiotic treatment may be prescribed (consult your doctor).",
            "Monitor your breathing; go to ER if worsening."
        ]
    elif diagnosis == "Tuberculosis":
        return [
            "Isolation recommended — avoid crowded places.",
            "Long-term medication (6–9 months) is typically required.",
            "Early diagnosis is critical — do NOT delay treatment."
        ]
    else:
        return [
            "No major abnormality detected at this time.",
            "Maintain good respiratory hygiene and stay hydrated.",
            "Seek care if symptoms develop or worsen."
        ]


def _get_clinical_message(diagnosis: str, risk_level: str, final_score: float,
                           pneumonia_prob: float, tb_prob: float,
                           cough_prob: float, symptom_score: float) -> str:
    """Generate a dynamic clinical message based on actual scores."""
    pneu_pct = round(pneumonia_prob * 100, 1)
    tb_pct = round(tb_prob * 100, 1) if tb_prob is not None else None
    tb_text = f"{tb_pct}%" if tb_pct is not None else "not assessed"
    cough_pct = round(cough_prob * 100, 1)
    sym_pct = round(symptom_score * 100, 1)
    risk_pct = round(final_score * 100, 1)

    if diagnosis == "Inconclusive":
        return (
            f"Tuberculosis was not assessed because no TB model is installed. "
            f"Pneumonia likelihood: {pneu_pct}%, acoustic abnormality: {cough_pct}%, "
            f"symptom burden: {sym_pct}%. Fused score without TB: {risk_pct}%. "
            f"This does not rule out tuberculosis."
        )
    elif diagnosis == "TB + Pneumonia":
        return (
            f"The AI models flag both Tuberculosis ({tb_text}) and Pneumonia ({pneu_pct}%). "
            f"Acoustic abnormality: {cough_pct}%, symptom burden: {sym_pct}%. "
            f"The fused risk score is {risk_pct}%. Seek specialist evaluation promptly."
        )
    elif diagnosis == "Pneumonia":
        return (
            f"The AI model indicates a {risk_level.lower()} risk of Pneumonia "
            f"({pneu_pct}% probability). Acoustic analysis shows {cough_pct}% "
            f"abnormality. Clinical biomarkers contribute {sym_pct}% to the overall "
            f"risk score of {risk_pct}%. Tuberculosis probability: {tb_text}. "
            f"Please consult a qualified physician for "
            f"clinical confirmation."
        )
    elif diagnosis == "Tuberculosis":
        return (
            f"The AI model flags a {risk_level.lower()} risk of Tuberculosis "
            f"({tb_text} probability). Pneumonia probability is {pneu_pct}%. "
            f"Symptom burden is {sym_pct}%. The fused risk score is {risk_pct}%. "
            f"Seek specialist evaluation immediately for TB screening."
        )
    else:
        return (
            f"No major pathology detected. Fused risk score: {risk_pct}%. "
            f"Pneumonia likelihood: {pneu_pct}%, TB likelihood: {tb_text}, "
            f"Acoustic abnormality: {cough_pct}%. "
            f"Continue routine health monitoring and consult if symptoms develop."
        )


def fuse(
    pneumonia_prob=None,
    tb_prob=None,
    cough_prob=None,
    symptom_score=None,
    tb_confidence="Unknown",
    pneumonia_confidence="Unknown",
    xai_heatmap_url: str = ""
):
    """
    Multimodal late fusion for respiratory disease risk assessment.

    Weights (per specification):
        X-ray    → 0.50
        Audio    → 0.20
        Symptoms → 0.30

    FINAL_SCORE = (0.5 * Xray_score) + (0.2 * Audio_score) + (0.3 * Symptom_score)
    Accepts missing inputs (None) and re-normalises weights dynamically.
    """
    # --- Guard / coerce ---
    p_prob = float(pneumonia_prob) if pneumonia_prob is not None else None
    t_prob = float(tb_prob)        if tb_prob        is not None else None
    c_prob = float(cough_prob)     if cough_prob     is not None else None
    s_score = float(symptom_score) if symptom_score  is not None else None

    # Log inputs for validation
    print(f"[FUSION] Inputs → Pneu: {p_prob}, TB: {t_prob}, Cough: {c_prob}, Sym: {s_score}")

    # ── Best X-ray score: take max of pneumonia & TB ──────────────────────────
    if p_prob is not None and t_prob is not None:
        xray_score = max(p_prob, t_prob)
    elif p_prob is not None:
        xray_score = p_prob
    elif t_prob is not None:
        xray_score = t_prob
    else:
        xray_score = None

    # ── Active modalities & renormalised weight sum ────────────────────────────
    active = {}
    if xray_score is not None:
        active["xray"] = xray_score
    if c_prob is not None:
        active["cough"] = c_prob
    if s_score is not None:
        active["symptoms"] = s_score

    if active:
        total_w = sum(DEFAULT_WEIGHTS[k] for k in active)
        final_score = sum((DEFAULT_WEIGHTS[k] / total_w) * active[k] for k in active)
    else:
        final_score = 0.0

    # ── Separate pneumonia / TB fusion scores (for sub-labels) ────────────────
    def _fuse_single(disease_prob):
        mod = {}
        if disease_prob is not None:
            mod["xray"] = disease_prob
        if c_prob is not None:
            mod["cough"] = c_prob
        if s_score is not None:
            mod["symptoms"] = s_score
        if not mod:
            return 0.0
        tw = sum(DEFAULT_WEIGHTS[k] for k in mod)
        return sum((DEFAULT_WEIGHTS[k] / tw) * mod[k] for k in mod)

    tb_available     = t_prob is not None
    final_pneu_score = _fuse_single(p_prob)
    final_tb_score   = _fuse_single(t_prob) if tb_available else None

    print(f"[FUSION] Scores → XrayBest: {xray_score}, Pneu: {final_pneu_score:.4f}, "
          f"TB: {final_tb_score}, Final: {final_score:.4f}")

    # ── Risk level ─────────────────────────────────────────────────────────────
    def _risk_level(score, cough_val=0.0):
        if score > 0.75:
            level, desc = "High", "Refer for clinical review"
        elif score > 0.40:
            level, desc = "Medium", "Clinical review suggested"
        else:
            level, desc = "Low", "Not a clinical clearance"
        # Safety rule: severe cough always elevates to at least Medium
        if cough_val > 0.8 and level == "Low":
            level, desc = "Medium", "Clinical review suggested (severe cough)"
        return level, f"{level} AI Score — {desc}"

    c_val = c_prob if c_prob is not None else 0.0
    overall_level, overall_label = _risk_level(final_score, c_val)
    pneu_level, _  = _risk_level(final_pneu_score, c_val)
    tb_level = _risk_level(final_tb_score, c_val)[0] if tb_available else "Unavailable"

    # ── Diagnosis determination ────────────────────────────────────────────────
    pneu_raw = p_prob if p_prob is not None else 0.0
    tb_raw   = t_prob if t_prob is not None else 0.0

    if pneu_raw >= 0.6 and tb_raw >= 0.6:
        diagnosis = "TB + Pneumonia"
        primary_suspicion = "Tuberculosis and pneumonia screening"
    elif pneu_raw >= 0.6 and pneu_raw >= tb_raw:
        diagnosis = "Pneumonia"
        primary_suspicion = "Pneumonia screening"
    elif tb_raw >= 0.6 and tb_raw > pneu_raw:
        diagnosis = "Tuberculosis"
        primary_suspicion = "Tuberculosis screening"
    elif tb_available:
        diagnosis = "Normal"
        primary_suspicion = "Non-Specific/Healthy"
    else:
        diagnosis = "Inconclusive"
        primary_suspicion = "Tuberculosis not assessed"

    # ── Recommendations ────────────────────────────────────────────────────────
    if overall_level == "High":
        recommendation = "Immediate clinical evaluation required for diagnostic confirmation."
    elif overall_level == "Medium":
        recommendation = "Consultation with a healthcare professional is advised."
    else:
        recommendation = "Routine health monitoring advised. This is NOT a medical clearance."

    # ── Awareness & clinical message ───────────────────────────────────────────
    awareness = _get_awareness(diagnosis, pneu_raw, tb_raw)
    clinical_message = _get_clinical_message(
        diagnosis, overall_level, final_score,
        pneu_raw, t_prob, c_val,
        s_score if s_score is not None else 0.0
    )

    result = {
        # Core fusion
        "risk_level": overall_level,
        "risk_label": overall_label,
        "fusion_score": float(np.round(final_score, 4)),
        "primary_suspicion": primary_suspicion,
        "recommendation": recommendation,

        # Structured output (spec format)
        "xray_prediction": {
            "pneumonia": float(np.round(pneu_raw, 4)),
            "tuberculosis": float(np.round(t_prob, 4)) if tb_available else None
        },
        "audio_prediction": float(np.round(c_val, 4)),
        "symptom_score": float(np.round(s_score if s_score is not None else 0.0, 4)),
        "final_risk": float(np.round(final_score, 4)),
        "diagnosis": diagnosis,
        "xai_heatmap_url": xai_heatmap_url,
        "clinical_message": clinical_message,
        "awareness": awareness,

        # Sub-scores for UI breakdown
        "Pneumonia": {
            "risk": pneu_level.upper(),
            "probability": float(np.round(final_pneu_score, 4)),
            "confidence": pneumonia_confidence.capitalize()
        },
        "TB": {
            "risk": tb_level.upper(),
            "probability": float(np.round(final_tb_score, 4)) if tb_available else None,
            "confidence": tb_confidence.capitalize()
        }
    }

    print(f"[FUSION] Output → Diagnosis: {diagnosis}, Risk: {overall_level}, "
          f"Score: {final_score:.4f}, Message: {clinical_message[:60]}...")

    return result


# Compatibility alias
def late_fusion(*args, **kwargs):
    return fuse(*args, **kwargs)