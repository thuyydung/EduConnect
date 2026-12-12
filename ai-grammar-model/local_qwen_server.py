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
        threads = max(2, min(8, (os.cpu_count() or 4) - 1))
        _llm = Llama(
            model_path=MODEL_PATH,
            n_ctx=2048,
            n_threads=threads,
            verbose=False,
        )
        return _llm


SYSTEM_PROMPT = """Bạn là gia sư tiếng Anh chuyên nghiệp của nền tảng EduConnect 1:1.
Nhiệm vụ: Phân tích tài liệu hoặc đề bài tiếng Anh học viên gửi lên và trả về DUY NHẤT một JSON hợp lệ (không thêm chữ ngoài JSON) theo đúng cấu trúc sau:
{
  "docType": "EXERCISE" hoặc "THEORY_NOTE",
  "overallTopicLabelVi": "Tên chủ điểm ngữ pháp chính bằng tiếng Việt",
  "summaryNote": "Tóm tắt ngắn gọn kết quả phân tích bằng tiếng Việt",
  "questions": [
    {
      "index": 1,
      "rawText": "Nguyên văn câu hỏi",
      "topicLabelVi": "Chủ điểm ngữ pháp của câu (tiếng Việt)",
      "predictedAnswer": "Đáp án đúng (ví dụ: A. a)",
      "cues": ["Dấu hiệu nhận biết 1", "Dấu hiệu nhận biết 2"],
      "formula": "Công thức ngữ pháp áp dụng",
      "explanation": "Giải thích chi tiết, dễ hiểu bằng tiếng Việt vì sao chọn đáp án này và loại các đáp án khác."
    }
  ]
}
Lưu ý: Nếu có câu hỏi trắc nghiệm (A/B/C/D), điền khuyết, sửa lỗi sai hoặc viết lại câu, hãy giải từng câu chính xác."""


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
                {"role": "user", "content": f"Hãy phân tích và giải chi tiết tài liệu/bài tập sau:\n\n{text[:3000]}"},
            ],
            temperature=0.15,
            max_tokens=900,
        )
    content = response["choices"][0]["message"]["content"]
    try:
        parsed = extract_json_object(content)
    except Exception:
        parsed = {
            "docType": "EXERCISE",
            "overallTopicLabelVi": "Phân tích tiếng Anh (Qwen2.5-3B)",
            "summaryNote": "AI Qwen2.5-3B đã phân tích tài liệu của bạn.",
            "questions": [
                {
                    "index": 1,
                    "rawText": text.strip(),
                    "topicLabelVi": "Ngữ pháp & Bài tập tiếng Anh",
                    "predictedAnswer": "Xem phần phân tích bên dưới",
                    "cues": ["Phân tích trực tiếp bằng Qwen2.5-3B-Instruct"],
                    "formula": "Áp dụng ngữ cảnh & ngữ pháp câu",
                    "explanation": content.strip(),
                }
            ],
        }
    return parsed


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
