# EduConnect Focus AI — Dataset & Training Pipeline

Mô hình AI tự train chạy trực tiếp trên trình duyệt (không gọi API ngoài) để đo mức độ tập trung của học viên trong phòng học 1:1.

## Cấu trúc thư mục
- `dataset/focus_engagement_dataset.csv`: 2.400 mẫu đặc trưng khuôn mặt (600 mẫu/nhãn) gồm 8 đặc trưng đầu vào:
  - `ear_left`, `ear_right`: Eye Aspect Ratio (độ mở mắt trái/phải)
  - `mar`: Mouth Aspect Ratio (độ mở miệng / ngáp)
  - `yaw_deg`, `pitch_deg`, `roll_deg`: Góc quay/cúi/nghiêng đầu
  - `gaze_offset`: Độ lệch ánh nhìn khỏi màn hình
  - `face_detected`: Có khuôn mặt trong khung hình (`1`) hay rời chỗ (`0`)
  - 4 nhãn phân loại: `0=FOCUSED`, `1=DISTRACTED`, `2=DROWSY`, `3=ABSENT`
- `generate_dataset.py`: Script sinh bộ dữ liệu chuẩn hóa ban đầu.
- `train_focus_model.py`: Script train mạng Neural Network (`StandardScaler -> Dense(32, ReLU) -> Dense(16, ReLU) -> Softmax(4)`) bằng `scikit-learn`.
- `artifacts/focus_mlp_model.pkl`: File model Python đã train.
- `artifacts/training_metrics.json`: Báo cáo độ chính xác (`test_accuracy`), `confusion_matrix`, `classification_report`.
- `../frontend/public/models/focus-ai/weights.json`: Trọng số mạng nơ-ron xuất sang JSON để chạy suy luận trực tiếp trên trình duyệt.

## Chạy lại quá trình train (khi bảo vệ đồ án)
```bash
cd ai-focus-model
python generate_dataset.py
python train_focus_model.py
```
