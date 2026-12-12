"""Local offline AI server for EduConnect using Qwen2.5-3B-Instruct GGUF via llama-cpp-python.

Endpoints:
  GET  /health -> {"status": "ok", "ready": bool, "model": "..."}
  POST /solve  -> {"text": "..."} -> structured JSON analysis & solutions in Vietnamese
"""

from __future__ import annotations

import json
import os
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from llama_cpp import Llama

DEFAULT_GGUF_PATH = r"C:\Users\MSII\Documents\Downloads\Qwen2.5-3B-Instruct.Q4_K_M (1).gguf"
MODEL_PATH = os.environ.get("QWEN_GGUF_PATH", DEFAULT_GGUF_PATH)
PORT = int(os.environ.get("QWEN_SERVER_PORT", "8090"))

_llm_lock = threading.Lock()
_llm: Llama | None = None
_load_error: str | None = None


def get_llm() -> Llama:
    global _llm, _load_error
    if _llm is not None:
        return _llm
    with _llm_lock:
        if _llm is not None:
            return _llm
        if not Path(MODEL_PATH).exists():
            _load_error = f"Model file not found: {MODEL_PATH}"
            raise FileNotFoundError(_load_error)
        threads = max(4, os.cpu_count() or 6)
        _llm = Llama(
            model_path=MODEL_PATH,
            n_ctx=1024,
            n_batch=512,
            n_threads=threads,
            verbose=False,
        )
        return _llm


SYSTEM_PROMPT = """You are an English tutor for Vietnamese students. For each question, reply concisely in plain text (no markdown tables, no HTML) using these exact labels:
TOPIC: <grammar topic in Vietnamese>
ANSWER: <correct option e.g. A. a>
CUE: <short cue in Vietnamese>
FORMULA: <grammar formula>
EXPLANATION: <1-2 sentence explanation in Vietnamese>"""


def parse_labeled_response(raw_text: str, original_text: str) -> dict:
    cleaned = raw_text.strip()
    try:
        return extract_json_object(cleaned)
    except Exception:
        pass

    topic = "Ngữ pháp tiếng Anh"
    answer = "Xem phân tích bên dưới"
    cue = "Phân tích bằng Qwen2.5-3B-Instruct"
    formula = "Áp dụng ngữ pháp & ngữ cảnh câu"
    explanation = cleaned

    for line in cleaned.splitlines():
        s = line.strip()
        upper = s.upper()
        if upper.startswith("TOPIC:"):
            topic = s.split(":", 1)[1].strip() or topic
        elif upper.startswith("ANSWER:"):
            answer = s.split(":", 1)[1].strip() or answer
        elif upper.startswith("CUE:"):
            cue = s.split(":", 1)[1].strip() or cue
        elif upper.startswith("FORMULA:"):
            formula = s.split(":", 1)[1].strip() or formula
        elif upper.startswith("EXPLANATION:"):
            explanation = s.split(":", 1)[1].strip() or explanation

    return {
        "docType": "EXERCISE",
        "overallTopicLabelVi": topic,
        "summaryNote": f"AI Qwen2.5-3B đã phân tích và giải câu hỏi ({topic}).",
        "questions": [
            {
                "index": 1,
                "rawText": original_text.strip(),
                "topicLabelVi": topic,
                "predictedAnswer": answer,
                "cues": [cue],
                "formula": formula,
                "explanation": explanation,
            }
        ],
    }


def extract_json_object(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return json.loads(cleaned)


def solve_with_qwen(text: str) -> dict:
    llm = get_llm()
    with _llm_lock:
        response = llm.create_chat_completion(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": text[:2000]},
            ],
            temperature=0.1,
            max_tokens=220,
        )
    content = response["choices"][0]["message"]["content"]
    return parse_labeled_response(content, text)


class Handler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:
        if self.path.rstrip("/") == "/health":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "ready": _llm is not None,
                    "model": Path(MODEL_PATH).name,
                    "exists": Path(MODEL_PATH).exists(),
                    "error": _load_error,
                },
            )
            return
        self._send_json(404, {"message": "Not found"})

    def do_POST(self) -> None:
        if self.path.rstrip("/") != "/solve":
            self._send_json(404, {"message": "Not found"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8", errors="ignore")
        try:
            body = json.loads(raw) if raw else {}
        except Exception:
            self._send_json(400, {"message": "JSON không hợp lệ."})
            return
        text = str(body.get("text", "")).strip()
        if not text:
            self._send_json(400, {"message": "Thiếu nội dung bài tập."})
            return
        try:
            result = solve_with_qwen(text)
            self._send_json(200, result)
        except Exception as exc:
            self._send_json(500, {"message": f"Lỗi chạy Qwen2.5-3B: {exc}"})

    def log_message(self, format: str, *args) -> None:
        return


def main() -> None:
    print(f"Preloading GGUF model from {MODEL_PATH}...")
    get_llm()
    print(f"Qwen2.5-3B local server listening on http://127.0.0.1:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
