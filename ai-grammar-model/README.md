# EduConnect Grammar & Document Solver AI — Dataset & Training Pipeline

Mô hình NLP tự train (không gọi API trả phí) phục vụ tính năng **Quét tài liệu & Giải bài tập tiếng Anh** ở cổng Học viên.

## Nguồn Dataset & Cấu trúc thư mục
- Nguồn công khai: `AbhinavPullat/english-practical-grammar` (Hugging Face, 9 chương ngữ pháp thực hành tiếng Anh) kết hợp bộ đề trắc nghiệm & điền khuyết chuẩn hóa của EduConnect.
- `dataset/english_grammar_dataset.csv`: Bộ dữ liệu gán nhãn gồm:
  - `grammar_topic` (8 chủ điểm): `TENSES`, `PASSIVE_VOICE`, `CONDITIONALS`, `RELATIVE_CLAUSES`, `REPORTED_SPEECH`, `PREPOSITIONS`, `ARTICLES_COMPARISONS`, `SUBJECT_VERB_AGREEMENT`
  - `doc_type` (2 loại tài liệu): `EXERCISE` (Bài tập / Đề thi) vs `THEORY_NOTE` (Tài liệu lý thuyết)
- `build_grammar_dataset.py`: Script tải dữ liệu Hugging Face + chuẩn hóa CSV.
- `train_grammar_model.py`: Script train 2 bộ phân loại `TfidfVectorizer(1-2 grams) + LogisticRegression`.
- `artifacts/grammar_classifier.pkl`: File model Python đã train.
- `artifacts/training_metrics.json`: Báo cáo độ chính xác & Confusion Matrix.
- `../frontend/public/models/grammar-ai/weights.json`: Trọng số xuất sang JSON để chạy suy luận trực tiếp trên trình duyệt.

## Cách chạy lại quá trình train
```bash
cd ai-grammar-model
python build_grammar_dataset.py
python train_grammar_model.py
```
