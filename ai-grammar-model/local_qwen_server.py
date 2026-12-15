"""Local offline AI server for EduConnect using Qwen2.5-3B-Instruct GGUF via llama-cpp-python.

Endpoints:
  GET  /health -> {"status": "ok", "ready": bool, "model": "..."}
  POST /solve  -> {"text": "..."} -> structured JSON analysis & solutions in Vietnamese
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import subprocess
import tempfile
import threading
import xml.etree.ElementTree as ET
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from llama_cpp import Llama
from PIL import Image
from pypdf import PdfReader

_REPO_ROOT = Path(__file__).resolve().parent.parent
_LOCAL_REPO_GGUF = _REPO_ROOT / "Qwen2.5-3B-Instruct.Q4_K_M" / "Qwen2.5-3B-Instruct.Q4_K_M.gguf"
_MSII_GGUF = Path(r"C:\Users\MSII\Documents\Downloads\Qwen2.5-3B-Instruct.Q4_K_M (1).gguf")
DEFAULT_GGUF_PATH = str(_LOCAL_REPO_GGUF if _LOCAL_REPO_GGUF.exists() else _MSII_GGUF)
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


SPEAKING_SYSTEM_PROMPT = """You are an English coach for Vietnamese learners. Reply concisely in plain text with these exact 5 lines:
TRANSLATION: <Vietnamese translation of the learner's sentence>
CORRECTED: <exact corrected English sentence>
SCORE: <grammar score 0-10>
ERROR: <concise Vietnamese explanation of the grammar/word error, or Không có>
BETTER: <1 more natural English sentence>"""


def _parse_score(raw: str, default: float) -> float:
    m = re.search(r"(\d+(?:\.\d+)?)", raw or "")
    if not m:
        return default
    return max(0.0, min(10.0, float(m.group(1))))


def parse_speaking_response(raw_text: str, spoken_text: str) -> dict:
    fields: dict[str, str] = {}
    for line in raw_text.splitlines():
        s = line.strip()
        if ":" not in s:
            continue
        key, val = s.split(":", 1)
        fields[key.strip().upper()] = val.strip()

    translation_vi = fields.get("TRANSLATION", "")
    corrected = fields.get("CORRECTED", spoken_text) or spoken_text
    grammar_score = _parse_score(fields.get("SCORE", ""), 7.0)
    fluency_score = round(min(9.5, grammar_score + 0.5), 1)
    overall = round((grammar_score + fluency_score + 7.5) / 3, 1)

    error_text = fields.get("ERROR", "")
    errors = []
    if error_text and error_text.lower() not in ("none", "không có", "không", "no"):
        errors.append({"issue": "Lỗi ngữ pháp / diễn đạt", "correction": corrected, "explanationVi": error_text})

    return {
        "overallScore": overall,
        "pronunciationScore": 7.5,
        "grammarScore": grammar_score,
        "fluencyScore": fluency_score,
        "translationVi": translation_vi,
        "correctedSentence": corrected,
        "feedbackVi": error_text if errors else "Câu nói đúng ngữ pháp và rõ nghĩa!",
        "errors": errors,
        "betterSuggestion": fields.get("BETTER", corrected),
        "source": "qwen",
    }


def evaluate_speaking_with_qwen(target_text: str, spoken_text: str, topic: str, mode: str) -> dict:
    llm = get_llm()
    user_prompt = f"Sentence: {spoken_text[:500]}"
    with _llm_lock:
        response = llm.create_chat_completion(
            messages=[
                {"role": "system", "content": SPEAKING_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            max_tokens=130,
        )
    content = response["choices"][0]["message"]["content"]
    return parse_speaking_response(content, spoken_text)


def extract_text_from_upload(file_name: str, mime_type: str, data_base64: str) -> str:
    raw_b64 = data_base64.split(",", 1)[-1]
    raw_bytes = base64.b64decode(raw_b64)
    lower_name = file_name.lower()

    if lower_name.endswith(".pdf") or mime_type == "application/pdf":
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = [(page.extract_text() or "").strip() for page in reader.pages]
        return "\n\n".join(p for p in pages if p).strip()

    if lower_name.endswith(".docx") or "wordprocessingml" in mime_type:
        with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
            xml_bytes = zf.read("word/document.xml")
        root = ET.fromstring(xml_bytes)
        paragraphs: list[str] = []
        for para in root.iter():
            if para.tag.endswith("}p"):
                texts = [node.text for node in para.iter() if node.tag.endswith("}t") and node.text]
                line = "".join(texts).strip()
                if line:
                    paragraphs.append(line)
        return "\n".join(paragraphs).strip()

    if lower_name.endswith(".txt") or mime_type.startswith("text/"):
        return raw_bytes.decode("utf-8", errors="ignore").strip()

    # Image OCR: build several enhanced variants, keep the best OCR result
    from PIL import ImageFilter, ImageOps, ImageStat

    img = Image.open(io.BytesIO(raw_bytes))
    img = ImageOps.exif_transpose(img).convert("RGB")
    target_w = 2000
    if img.width != target_w and img.width < 2400:
        ratio = target_w / max(1, img.width)
        img = img.resize((int(img.width * ratio), int(img.height * ratio)), Image.Resampling.LANCZOS)

    gray = ImageOps.autocontrast(ImageOps.grayscale(img), cutoff=2)
    gray = gray.filter(ImageFilter.SHARPEN)
    variants = [gray]
    if ImageStat.Stat(gray).mean[0] < 110:  # dark background (screen photo / dark theme)
        variants.insert(0, ImageOps.invert(gray))
    else:
        variants.append(ImageOps.invert(gray))
    variants.append(gray.point(lambda p: 255 if p > 140 else 0))

    def score(text: str) -> int:
        words = re.findall(r"[A-Za-z]{2,}", text)
        return sum(len(w) for w in words)

    script_path = Path(__file__).resolve().parent / "win_ocr.ps1"
    best = ""
    for variant in variants:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            variant.convert("RGB").save(tmp_path, format="PNG")
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(script_path), "-ImagePath", tmp_path],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=30,
            )
            text = (proc.stdout or "").strip()
            if score(text) > score(best):
                best = text
        except subprocess.TimeoutExpired:
            pass
        finally:
            try:
                os.remove(tmp_path)
            except OSError:
                pass
    return best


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
        path = self.path.rstrip("/")
        if path not in ("/solve", "/ocr", "/speaking"):
            self._send_json(404, {"message": "Not found"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8", errors="ignore")
        try:
            body = json.loads(raw) if raw else {}
        except Exception:
            self._send_json(400, {"message": "JSON không hợp lệ."})
            return

        if path == "/ocr":
            file_name = str(body.get("fileName", "document.png"))
            mime_type = str(body.get("mimeType", "image/png"))
            data_base64 = str(body.get("dataBase64", ""))
            if not data_base64:
                self._send_json(400, {"message": "Thiếu dữ liệu tệp cần quét."})
                return
            try:
                text = extract_text_from_upload(file_name, mime_type, data_base64)
                self._send_json(200, {"text": text})
            except Exception as exc:
                self._send_json(500, {"message": f"Không quét được tài liệu: {exc}"})
            return

        if path == "/speaking":
            spoken_text = str(body.get("spokenText", "")).strip()
            target_text = str(body.get("targetText", "")).strip()
            topic = str(body.get("topic", "")).strip()
            mode = str(body.get("mode", "read_aloud")).strip()
            if not spoken_text:
                self._send_json(400, {"message": "Thiếu nội dung giọng nói cần chấm."})
                return
            try:
                result = evaluate_speaking_with_qwen(target_text, spoken_text, topic, mode)
                self._send_json(200, result)
            except Exception as exc:
                self._send_json(500, {"message": f"Lỗi chấm Speaking với Qwen2.5-3B: {exc}"})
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
