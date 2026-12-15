import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent } from 'react';
import {
  analyzeAndSolveDocument,
  checkLocalQwenReady,
  scanImageWithOcr,
  type DocumentAnalysisResult,
} from '../../utils/grammarAiModel';

export function DocumentAiSolverPanel() {
  const [inputText, setInputText] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [scanningOcr, setScanningOcr] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DocumentAnalysisResult | null>(null);
  const [qwenReady, setQwenReady] = useState<boolean | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  useEffect(() => {
    void checkLocalQwenReady().then(setQwenReady);
  }, []);

  useEffect(() => {
    return () => {
      if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
    };
  }, [previewImageUrl]);

  const runAnalysis = async (textToAnalyze: string) => {
    if (!textToAnalyze.trim()) {
      setError('Vui lòng tải tài liệu hoặc nhập nội dung bài tập tiếng Anh trước.');
      return;
    }
    setError('');
    setAnalyzing(true);
    try {
      const analysis = await analyzeAndSolveDocument(textToAnalyze);
      setResult(analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không phân tích được tài liệu.');
    } finally {
      setAnalyzing(false);
    }
  };

  const processImageFile = async (file: File) => {
    setError('');
    if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
    setPreviewImageUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    setScanningOcr(true);
    setOcrProgress(0);
    try {
      const extracted = await scanImageWithOcr(file, pct => setOcrProgress(pct));
      if (!extracted) {
        setError('Không đọc được chữ từ ảnh. Hãy chọn ảnh rõ nét hơn hoặc dán trực tiếp nội dung.');
        return;
      }
      setInputText(extracted);
      await runAnalysis(extracted);
    } catch {
      setError('Không khởi tạo được OCR từ ảnh. Bạn vẫn có thể dán trực tiếp đề bài hoặc tải file .txt.');
    } finally {
      setScanningOcr(false);
      setOcrProgress(null);
    }
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');

    if (file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt')) {
      if (previewImageUrl) {
        URL.revokeObjectURL(previewImageUrl);
        setPreviewImageUrl(null);
      }
      const text = await file.text();
      setInputText(text);
      await runAnalysis(text);
      return;
    }

    if (
      file.type.startsWith('image/') ||
      file.name.toLowerCase().endsWith('.pdf') ||
      file.name.toLowerCase().endsWith('.docx')
    ) {
      await processImageFile(file);
      return;
    }

    setError('Định dạng chưa hỗ trợ. Vui lòng chọn ảnh (.png, .jpg), PDF (.pdf), Word (.docx) hoặc .txt.');
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          void processImageFile(file);
          return;
        }
      }
    }
  };

  const handleAnalyze = () => runAnalysis(inputText);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  };

  const closeScanner = () => {
    stopStream();
    setScannerOpen(false);
  };

  const startStream = async (facing: 'environment' | 'user') => {
    stopStream();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
    }
    streamRef.current = stream;
    setCameraFacing(facing);
    setScannerOpen(true);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => undefined);
      }
    }, 50);
  };

  const openScanner = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Trình duyệt không hỗ trợ camera. Hãy dùng nút "Tải ảnh" thay thế.');
      return;
    }
    try {
      await startStream('environment');
    } catch {
      setError('Không mở được camera. Hãy cho phép quyền camera cho trang web rồi thử lại.');
    }
  };

  const switchCamera = async () => {
    try {
      await startStream(cameraFacing === 'environment' ? 'user' : 'environment');
    } catch {
      setError('Không đổi được camera.');
    }
  };

  const captureScan = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    closeScanner();
    if (!blob) {
      setError('Không chụp được ảnh từ camera.');
      return;
    }
    await processImageFile(new File([blob], 'scan.png', { type: 'image/png' }));
  };

  useEffect(() => () => stopStream(), []);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-br from-[#0F6352] to-[#094D3E] p-6 text-white shadow-[0_10px_30px_rgba(9,77,62,0.18)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F6352] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            AI Tự Train · Zero API · NLP + OCR
          </span>
          <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold ${qwenReady ? 'bg-emerald-400 text-[#093229]' : 'bg-black/20 text-emerald-100'}`}>
            <span className={`h-2 w-2 rounded-full ${qwenReady ? 'animate-ping bg-[#093229]' : 'bg-amber-300'}`} />
            {qwenReady ? 'Qwen2.5-3B GGUF (Đang chạy)' : 'NLP Trình duyệt (Dự phòng)'}
          </span>
        </div>
        <h2 className="mt-3.5 text-2xl font-extrabold tracking-tight text-white">Quét tài liệu &amp; Giải bài tập tiếng Anh</h2>
        <p className="mt-1.5 text-[12.5px] text-emerald-100/90">
          Model tự train trên 2.469 mẫu ngữ pháp tiếng Anh (Hugging Face + đề thi chuẩn hóa) · Tự phân loại tài liệu, giải đề, chỉ dấu hiệu &amp; giải thích chi tiết.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_1.25fr]">
        <div
          onPaste={handlePaste}
          className="space-y-4 rounded-2xl border border-[#D4E6E2] bg-gradient-to-b from-white to-[#F9FCFB] p-5 shadow-[0_8px_24px_rgba(15,99,82,0.06)] ring-1 ring-white/80"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F5] pb-3">
            <h3 className="text-sm font-bold text-[#0F6352]">1. Nhập, Dán ảnh (Ctrl+V) hoặc Quét tài liệu</h3>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-full border border-[#DCE9E7] bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#0F6352] hover:bg-[#E7F2F0] hover:text-[#0F6352]">
                Tải ảnh / PDF / Word / .txt
                <input
                  type="file"
                  accept="image/*,.pdf,.docx,.txt"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={scanningOcr}
                />
              </label>
              <button
                type="button"
                onClick={() => void openScanner()}
                disabled={scanningOcr}
                className="rounded-full border border-[#0F6352]/25 bg-[#E7F2F0] px-3.5 py-1.5 text-xs font-bold text-[#0F6352] transition hover:bg-[#0F6352] hover:text-white disabled:opacity-50"
              >
                {scanningOcr ? `Đang quét tài liệu${ocrProgress != null ? ` (${ocrProgress}%)` : '...'}` : '📷 Quét tài liệu (Camera)'}
              </button>
            </div>
          </div>

          {scannerOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-2xl space-y-3 rounded-2xl bg-white p-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#1E293B]">Quét tài liệu bằng camera</h4>
                  <button type="button" onClick={closeScanner} className="text-xs font-semibold text-slate-500 hover:text-slate-800">Đóng</button>
                </div>
                <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full rounded-xl bg-black object-contain" />
                <p className="text-[11px] text-slate-500">Đặt đề bài vào giữa khung hình, đủ sáng và rõ chữ rồi bấm chụp.</p>
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => void switchCamera()} className="rounded-lg border border-[#267B75]/30 bg-[#E7F2F0] px-3 py-2 text-xs font-semibold text-[#267B75]">
                    🔄 Đổi camera ({cameraFacing === 'environment' ? 'đang dùng camera sau' : 'đang dùng camera trước'})
                  </button>
                  <div className="flex gap-2">
                    <button type="button" onClick={closeScanner} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Hủy</button>
                    <button type="button" onClick={() => void captureScan()} className="rounded-lg bg-[#267B75] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D625D]">Chụp &amp; quét</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {previewImageUrl && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE9E7] bg-[#F8FAFC] p-2.5">
              <div className="flex items-center gap-3">
                <img src={previewImageUrl} alt="Ảnh đề vừa tải/dán" className="h-14 w-20 rounded-lg object-cover border border-slate-200" />
                <div className="text-xs text-slate-600">
                  <p className="font-semibold text-[#1E293B]">Ảnh bài tập đã nhận</p>
                  <p className="text-[11px]">{scanningOcr ? `Đang quét chữ OCR (${ocrProgress ?? 0}%)...` : 'Đã trích xuất văn bản xuống ô bên dưới'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { URL.revokeObjectURL(previewImageUrl); setPreviewImageUrl(null); }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                Xóa ảnh
              </button>
            </div>
          )}

          <textarea
            rows={9}
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Dán trực tiếp ảnh chụp đề bài (Ctrl+V), dán văn bản, hoặc tải ảnh/file .txt..."
            className="w-full rounded-xl border border-[#D7E0EA] bg-[#FAFCFE] p-3.5 text-[13px] leading-relaxed text-[#1E293B] outline-none focus:border-[#267B75]"
          />

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={analyzing || scanningOcr}
            className="w-full rounded-full bg-gradient-to-r from-[#0F6352] to-[#177A65] py-3 text-sm font-bold text-white shadow-[0_6px_18px_rgba(15,99,82,0.22)] transition hover:from-[#094D3E] hover:to-[#0F6352] disabled:opacity-50"
          >
            {analyzing ? 'AI đang phân tích & giải bài...' : '✨ Phân tích & Giải bài tập bằng AI'}
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#D4E6E2] bg-gradient-to-b from-white to-[#F9FCFB] p-5 shadow-[0_8px_24px_rgba(15,99,82,0.06)] ring-1 ring-white/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F5] pb-3">
            <h3 className="text-sm font-bold text-[#0F6352]">2. Kết quả phân tích &amp; Lời giải chi tiết</h3>
            {result && (
              <span className="rounded-full bg-[#E7F2F0] px-2.5 py-0.5 text-[11px] font-bold text-[#0F6352]">
                {result.docTypeLabelVi} ({result.docConfidence}%)
              </span>
            )}
          </div>

          {!result ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-[#CBE0DC] bg-[#F3FAF8]/60 p-6 text-center text-xs text-slate-500">
              Chọn đề mẫu hoặc tải ảnh bài tập bên trái rồi bấm <strong className="text-[#0F6352]">Phân tích &amp; Giải bài tập bằng AI</strong> để xem đáp án và giải thích ngữ pháp.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                <p className="font-semibold">{result.summaryNote}</p>
                <p className="mt-1 text-[11px] text-emerald-700">
                  Chủ điểm chính: <strong>{result.overallTopicLabelVi}</strong> · Model: {result.modelName} (Test Acc: {result.modelAccuracy}%)
                </p>
              </div>

              <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
                {result.questions.map(q => (
                  <div key={q.index} className="rounded-xl border border-slate-200 bg-[#FAFCFE] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#267B75]">Câu {q.index} · {q.topicLabelVi}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 shadow-2xs">
                        Độ tin cậy: {q.topicConfidence}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-medium text-[#1E293B]">{q.rawText}</p>
                    <div className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      <strong>Đáp án gợi ý:</strong> {q.predictedAnswer}
                    </div>
                    <div className="mt-2 space-y-1 text-[11.5px] text-slate-600">
                      <p><strong>Dấu hiệu nhận biết:</strong> {q.cues.join(' · ')}</p>
                      <p><strong>Công thức:</strong> <span className="font-mono text-[#0F2742]">{q.formula}</span></p>
                      <p><strong>Phân tích:</strong> {q.explanation}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
