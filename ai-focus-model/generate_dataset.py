"""Generate a labeled facial-landmark feature dataset for 1:1 classroom focus detection.

Classes:
  0: FOCUSED    - Looking at screen, normal eye opening, upright head pose
  1: DISTRACTED - Looking away (high yaw/pitch or gaze offset)
  2: DROWSY     - Closed/heavy eyelids (low EAR), yawning (high MAR), head nodding
  3: ABSENT     - No face detected in webcam frame
"""

from pathlib import Path
import numpy as np
import pandas as pd

SEED = 42
SAMPLES_PER_CLASS = 600


def main() -> None:
    rng = np.random.default_rng(SEED)
    rows: list[dict[str, float | int | str]] = []

    # Class 0: FOCUSED
    for _ in range(SAMPLES_PER_CLASS):
        ear_l = float(np.clip(rng.normal(0.30, 0.032), 0.21, 0.42))
        ear_r = float(np.clip(ear_l + rng.normal(0.0, 0.012), 0.21, 0.42))
        mar = float(np.clip(rng.normal(0.18, 0.055), 0.05, 0.36))
        yaw = float(np.clip(rng.normal(0.0, 6.5), -16.0, 16.0))
        pitch = float(np.clip(rng.normal(-1.0, 5.5), -14.0, 14.0))
        roll = float(np.clip(rng.normal(0.0, 4.5), -12.0, 12.0))
        gaze = float(np.clip(abs(rng.normal(0.06, 0.04)), 0.0, 0.18))
        rows.append({
            "ear_left": round(ear_l, 4),
            "ear_right": round(ear_r, 4),
            "mar": round(mar, 4),
            "yaw_deg": round(yaw, 2),
            "pitch_deg": round(pitch, 2),
            "roll_deg": round(roll, 2),
            "gaze_offset": round(gaze, 4),
            "face_detected": 1,
            "label": 0,
            "label_name": "FOCUSED",
        })

    # Class 1: DISTRACTED (looking sideways / phone / off-screen)
    for _ in range(SAMPLES_PER_CLASS):
        ear_l = float(np.clip(rng.normal(0.28, 0.04), 0.18, 0.40))
        ear_r = float(np.clip(ear_l + rng.normal(0.0, 0.015), 0.18, 0.40))
        mar = float(np.clip(rng.normal(0.20, 0.07), 0.05, 0.42))
        side = rng.choice([-1.0, 1.0])
        if rng.random() < 0.7:
            yaw = float(np.clip(side * rng.normal(28.0, 8.0), -60.0, 60.0))
            pitch = float(np.clip(rng.normal(4.0, 9.0), -25.0, 30.0))
        else:
            yaw = float(np.clip(rng.normal(0.0, 10.0), -22.0, 22.0))
            pitch = float(np.clip(rng.normal(24.0, 6.0), 14.0, 42.0))
        roll = float(np.clip(rng.normal(0.0, 8.0), -24.0, 24.0))
        gaze = float(np.clip(rng.normal(0.32, 0.09), 0.14, 0.60))
        rows.append({
            "ear_left": round(ear_l, 4),
            "ear_right": round(ear_r, 4),
            "mar": round(mar, 4),
            "yaw_deg": round(yaw, 2),
            "pitch_deg": round(pitch, 2),
            "roll_deg": round(roll, 2),
            "gaze_offset": round(gaze, 4),
            "face_detected": 1,
            "label": 1,
            "label_name": "DISTRACTED",
        })

    # Class 2: DROWSY (low EAR / yawning / nodding)
    for _ in range(SAMPLES_PER_CLASS):
        is_yawn = rng.random() < 0.35
        ear_l = float(np.clip(rng.normal(0.145, 0.032), 0.06, 0.23))
        ear_r = float(np.clip(ear_l + rng.normal(0.0, 0.01), 0.06, 0.23))
        mar = float(np.clip(rng.normal(0.58, 0.09) if is_yawn else rng.normal(0.22, 0.06), 0.08, 0.85))
        yaw = float(np.clip(rng.normal(0.0, 8.0), -20.0, 20.0))
        pitch = float(np.clip(rng.normal(12.0, 7.0), -8.0, 32.0))
        roll = float(np.clip(rng.normal(0.0, 9.0), -25.0, 25.0))
        gaze = float(np.clip(abs(rng.normal(0.11, 0.05)), 0.0, 0.28))
        rows.append({
            "ear_left": round(ear_l, 4),
            "ear_right": round(ear_r, 4),
            "mar": round(mar, 4),
            "yaw_deg": round(yaw, 2),
            "pitch_deg": round(pitch, 2),
            "roll_deg": round(roll, 2),
            "gaze_offset": round(gaze, 4),
            "face_detected": 1,
            "label": 2,
            "label_name": "DROWSY",
        })

    # Class 3: ABSENT (no face in frame)
    for _ in range(SAMPLES_PER_CLASS):
        rows.append({
            "ear_left": 0.0,
            "ear_right": 0.0,
            "mar": 0.0,
            "yaw_deg": 0.0,
            "pitch_deg": 0.0,
            "roll_deg": 0.0,
            "gaze_offset": 0.0,
            "face_detected": 0,
            "label": 3,
            "label_name": "ABSENT",
        })

    df = pd.DataFrame(rows).sample(frac=1.0, random_state=SEED).reset_index(drop=True)
    out_path = Path(__file__).resolve().parent / "dataset" / "focus_engagement_dataset.csv"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False)
    print(f"Saved {len(df)} samples to {out_path}")


if __name__ == "__main__":
    main()
