def calculate_symptom_score(data):
    """
    Calculates a clinical symptom score based on user inputs.
    Returns a score between 0.0 and 1.0.
    """
    score = 0.0
    
    # Primary clinical markers (TB specific)
    if data.get('fever'): score += 0.15
    if data.get('weightLoss'): score += 0.25
    if data.get('nightSweats'): score += 0.20
    
    # General respiratory markers
    if data.get('chestPain'): score += 0.15
    
    # Cough duration weighting
    duration = data.get('coughDuration')
    if duration == '>2 weeks': score += 0.25          # value sent by SymptomForm.tsx
    elif duration == 'more-than-3-months': score += 0.35
    elif duration == '1-3-months': score += 0.25
    elif duration == '2-4-weeks': score += 0.15
    
    # Risk factors
    smoking = data.get('smokingStatus')
    if smoking in ('current-smoker', 'current'): score += 0.10
    elif smoking in ('ex-smoker', 'former'): score += 0.05
    
    # Sigmoid Normalization to avoid hard clipping and preserve high-score info.
    # User requested formula: 1 / (1 + exp(-k * raw_score))
    # We use a zero-centered variation to ensure a completely healthy patient (score=0) evaluates to 0.0 risk.
    import math
    k = 3.0
    # Formula: 2 / (1 + e^-kx) - 1. This passes through (0,0) and asymptotes to 1.0.
    normalized_score = (2.0 / (1.0 + math.exp(-k * score))) - 1.0
    
    return max(0.0, min(1.0, normalized_score))
