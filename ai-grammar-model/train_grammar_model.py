"""Train the self-trained English Document & Grammar AI classifiers and export web weights."""

from __future__ import annotations

import json
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split


def train_and_export() -> None:
    base_dir = Path(__file__).resolve().parent
    dataset_path = base_dir / "dataset" / "english_grammar_dataset.csv"
    artifacts_dir = base_dir / "artifacts"
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    web_model_dir = base_dir.parent / "frontend" / "public" / "models" / "grammar-ai"
    web_model_dir.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(dataset_path).dropna(subset=["text", "grammar_topic", "doc_type"])
    texts = df["text"].astype(str).tolist()
    y_topic = df["grammar_topic"].astype(str).tolist()
    y_doc = df["doc_type"].astype(str).tolist()

    X_train_t, X_test_t, y_topic_train, y_topic_test, y_doc_train, y_doc_test = train_test_split(
        texts, y_topic, y_doc, test_size=0.20, random_state=42, stratify=y_topic
    )

    vectorizer = TfidfVectorizer(
        lowercase=True,
        ngram_range=(1, 2),
        max_features=2200,
        sublinear_tf=True,
        token_pattern=r"(?u)\b[a-zA-Z0-9']+\b",
    )
    X_train_vec = vectorizer.fit_transform(X_train_t)
    X_test_vec = vectorizer.transform(X_test_t)

    topic_clf = LogisticRegression(max_iter=1000, C=3.0, random_state=42)
    topic_clf.fit(X_train_vec, y_topic_train)
    topic_pred = topic_clf.predict(X_test_vec)
    topic_acc = float(accuracy_score(y_topic_test, topic_pred))
    topic_classes = topic_clf.classes_.tolist()
    topic_cm = confusion_matrix(y_topic_test, topic_pred, labels=topic_classes).tolist()
    topic_report = classification_report(y_topic_test, topic_pred, output_dict=True)

    doc_clf = LogisticRegression(max_iter=1000, C=2.5, random_state=42)
    doc_clf.fit(X_train_vec, y_doc_train)
    doc_pred = doc_clf.predict(X_test_vec)
    doc_acc = float(accuracy_score(y_doc_test, doc_pred))
    doc_classes = doc_clf.classes_.tolist()

    # Save Python pickle bundle
    with open(artifacts_dir / "grammar_classifier.pkl", "wb") as f:
        pickle.dump(
            {
                "vectorizer": vectorizer,
                "topic_classifier": topic_clf,
                "doc_classifier": doc_clf,
            },
            f,
        )

    metrics = {
        "dataset_path": "ai-grammar-model/dataset/english_grammar_dataset.csv",
        "total_samples": int(len(df)),
        "train_samples": int(len(X_train_t)),
        "test_samples": int(len(X_test_t)),
        "architecture": "TfidfVectorizer(1-2 grams, 2200 features) + LogisticRegression",
        "grammar_topic_accuracy": round(topic_acc, 4),
        "doc_type_accuracy": round(doc_acc, 4),
        "topic_classes": topic_classes,
        "topic_confusion_matrix": topic_cm,
        "topic_classification_report": topic_report,
    }
    with open(artifacts_dir / "training_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2, ensure_ascii=False)

    # Export pure JSON weights for zero-API browser inference
    vocab = vectorizer.vocabulary_
    ordered_terms = [term for term, _ in sorted(vocab.items(), key=lambda kv: kv[1])]
    idf_values = [round(float(v), 5) for v in vectorizer.idf_.tolist()]

    # Binary LogisticRegression has shape (1, n_features)
    doc_coef = doc_clf.coef_.tolist()
    doc_intercept = doc_clf.intercept_.tolist()

    web_weights = {
        "modelName": "EduConnect-GrammarSolver-NLP-v1",
        "vocab": ordered_terms,
        "idf": idf_values,
        "topicClasses": topic_classes,
        "topicWeights": [[round(float(w), 5) for w in row] for row in topic_clf.coef_.tolist()],
        "topicBias": [round(float(b), 5) for b in topic_clf.intercept_.tolist()],
        "docClasses": doc_classes,
        "docWeights": [[round(float(w), 5) for w in row] for row in doc_coef],
        "docBias": [round(float(b), 5) for b in doc_intercept],
        "metrics": {
            "grammarTopicAccuracy": round(topic_acc, 4),
            "docTypeAccuracy": round(doc_acc, 4),
            "totalSamples": int(len(df)),
        },
    }
    with open(web_model_dir / "weights.json", "w", encoding="utf-8") as f:
        json.dump(web_weights, f)

    print(f"Trained on {len(X_train_t)} samples | Evaluated on {len(X_test_t)} samples")
    print(f"  Grammar Topic Test Accuracy : {topic_acc:.4f}")
    print(f"  Document Type Test Accuracy : {doc_acc:.4f}")


if __name__ == "__main__":
    train_and_export()
