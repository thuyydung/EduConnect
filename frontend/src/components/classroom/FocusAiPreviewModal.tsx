import { useEffect, useRef, useState } from 'react';
import { BrowserFocusTracker, type FocusPrediction } from '../../utils/focusAiModel';

const LABEL_VI: Record<FocusPrediction['label'], string> = {
  FOCUSED: 'Tập trung',
  DISTRACTED: 'Nhìn đi chỗ khác',
  DROWSY: 'Buồn ngủ / Nhắm mắt',
  ABSENT: 'Rời khung hình',
};

export function FocusAiPreviewModal({ onClose }: { onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [prediction, setPrediction] = useState<FocusPrediction | null>(null);
  const [samples, setSamples] = useState(0);
  const [focusedCount, setFocusedCount] = useState(0);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const tracker = new BrowserFocusTracker();

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        const ok = await tracker.init();
        if (!active) return;
        if (!ok) {
          setStatus('error');
          setErrorMsg('Không khởi tạo được MediaPipe FaceLandmarker hoặc weights.json.');
          return;
        }
        setStatus('ready');
        timer = setInterval(() => {
          const pred = tracker.analyzeVideoFrame(videoRef.current);
          if (!pred) return;
          setPrediction(pred);
          setSamples(s => s + 1);
          if (pred.label === 'FOCUSED') {
            setFocusedCount(f => f + 1);
          }
        }, 450);
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Không mở được camera để test AI.');
      }
    }

    void start();

    return () => {
      active = false;
      if (timer) clearInterval(timer);
      tracker.dispose();
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const focusPct = samples > 0 ? Math.round((focusedCount / samples) * 100) : 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#DCE9E7] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#267B75] px-5 py-4 text-white">
          <div>
            <h3 className="text-base font-bold">Kiểm tra AI Đo Mức Độ Tập Trung (FocusNet MLP)</h3>
            <p className="text-xs text-teal-100">Model tự train 13.200 mẫu (Kaggle DDD + MRL Eye) · Test Accuracy 99.62%</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
          >
            Đóng
          </button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-[1.2fr_1fr]">
          <div className="relative overflow-hidden rounded-xl bg-slate-900">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-video w-full -scale-x-100 object-cover"
            />
            {status === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70 text-xs font-medium text-white">
                Đang mở camera &amp; nạp mô hình AI...
              </div>
            )}
            {status === 'error' && (
              <div className="absolute inset-0 flex items-center justify-center bg-red-950/85 p-4 text-center text-xs text-red-100">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Hành vi AI vừa nhận diện</p>
              <p className={`mt-1 text-lg font-bold ${
                !prediction ? 'text-slate-600'
                  : prediction.behaviorCode === 'FOCUSED' || prediction.behaviorCode === 'SMILING' ? 'text-emerald-700'
                  : prediction.behaviorCode === 'ABSENT' ? 'text-red-700'
                  : 'text-amber-700'
              }`}>
                {prediction ? prediction.behaviorText : 'Đang chờ nhận diện...'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Điểm tập trung phiên test: <strong className="text-[#267B75]">{focusPct}%</strong> ({samples} lần đọc)
              </p>
              {prediction && (
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                  <span>Mắt (EAR): <strong>{((prediction.features.ear_left + prediction.features.ear_right) / 2).toFixed(2)}</strong></span>
                  <span>Miệng (MAR): <strong>{prediction.features.mar.toFixed(2)}</strong></span>
                  <span>Quay đầu: <strong>{Math.round(prediction.features.yaw_deg)}°</strong></span>
                  <span>Cười: <strong>{Math.round((prediction.features.smile_score ?? 0) * 100)}%</strong></span>
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Xác suất từng nhãn</p>
              {(['FOCUSED', 'DISTRACTED', 'DROWSY', 'ABSENT'] as const).map(cls => {
                const prob = Math.round((prediction?.probabilities[cls] ?? 0) * 100);
                return (
                  <div key={cls} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{LABEL_VI[cls]}</span>
                      <span className="font-mono text-slate-600">{prob}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full transition-all duration-300 ${
                          cls === 'FOCUSED' ? 'bg-emerald-500' : cls === 'ABSENT' ? 'bg-red-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${prob}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500">
              Thử quay mặt sang bên, nhắm mắt vài giây hoặc rời khỏi camera để kiểm tra AI đổi nhãn ngay lập tức.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
