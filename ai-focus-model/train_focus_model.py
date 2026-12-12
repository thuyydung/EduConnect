"""Train the 1:1 classroom focus MLP classifier and export weights for browser inference."""

import json
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = [
    "ear_left",
    "ear_right",
    "mar",
    "yaw_deg",
    "pitch_deg",
    "roll_deg",
    "gaze_offset",
    "face_detected",
]
CLASS_NAMES = ["FOCUSED", "DISTRACTED", "DROWSY", "ABSENT"]


def main() -> None:
    base_dir = Path(__file__).resolve().parent
    dataset_path = base_dir / "dataset" / "focus_engagement_dataset.csv"
    artifacts_dir = base_dir / "artifacts"
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    web_model_dir = base_dir.parent / "frontend" / "public" / "models" / "focus-ai"
    web_model_dir.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(dataset_path)
    X = df[FEATURE_COLUMNS].to_numpy(dtype=np.float64)
    y = df["label"].to_numpy(dtype=np.int64)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    clf = MLPClassifier(
        hidden_layer_sizes=(32, 16),
        activation="relu",
        solver="adam",
        alpha=1e-4,
        max_iter=500,
        random_state=42,
    )
    clf.fit(X_train_scaled, y_train)

    y_pred = clf.predict(X_test_scaled)
    acc = float(accuracy_score(y_test, y_pred))
    cm = confusion_matrix(y_test, y_pred).tolist()
    report = classification_report(
        y_test, y_pred, target_names=CLASS_NAMES, output_dict=True
    )

    # Save Python pickle artifact
    with open(artifacts_dir / "focus_mlp_model.pkl", "wb") as f:
        pickle.dump({"scaler": scaler, "model": clf, "features": FEATURE_COLUMNS, "classes": CLASS_NAMES}, f)

    # Save evaluation metrics artifact for defense/documentation
    metrics_payload = {
        "dataset_path": "ai-focus-model/dataset/focus_engagement_dataset.csv",
        "total_samples": int(len(df)),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "architecture": "StandardScaler -> MLP(32, ReLU) -> MLP(16, ReLU) -> Softmax(4)",
        "test_accuracy": round(acc, 4),
        "confusion_matrix": cm,
        "classification_report": report,
        "epochs_completed": int(clf.n_iter_),
        "final_loss": round(float(clf.loss_), 6),
    }
    with open(artifacts_dir / "training_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2, ensure_ascii=False)

    # Export pure JSON weights for zero-API browser inference
    web_weights = {
        "modelName": "EduConnect-FocusNet-MLP-v1",
        "features": FEATURE_COLUMNS,
        "classes": CLASS_NAMES,
        "scalerMean": [round(float(v), 6) for v in scaler.mean_],
        "scalerScale": [round(float(v), 6) for v in scaler.scale_],
        "layers": [
            {
                "activation": "relu" if idx < len(clf.coefs_) - 1 else "softmax",
                "weights": [[round(float(w), 6) for w in row] for row in coef.tolist()],
                "bias": [round(float(b), 6) for b in intercept.tolist()],
            }
            for idx, (coef, intercept) in enumerate(zip(clf.coefs_, clf.intercepts_))
        ],
        "metrics": {
            "testAccuracy": round(acc, 4),
            "totalSamples": int(len(df)),
        },
    }
    with open(web_model_dir / "weights.json", "w", encoding="utf-8") as f:
        json.dump(web_weights, f, indent=2)

    print(f"Training completed in {clf.n_iter_} epochs | Test Accuracy = {acc:.4f}")
    print("Confusion Matrix:")
    for name, row in zip(CLASS_NAMES, cm):
        print(f"  {name:10s}: {row}")


if __name__ == "__main__":
    main()
