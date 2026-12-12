import { useEffect, useState, type ChangeEvent, type ClipboardEvent } from 'react';
import {
  analyzeAndSolveDocument,
  checkLocalQwenReady,
  scanImageWithOcr,
  type DocumentAnalysisResult,
} from '../../utils/grammarAiModel';

const SAMPLE_WORKSHEETS = [
  {
    label: 'Đề mẫu 1: Thì & Bị động',
    content: `1. She usually ____ to school by bus every morning. A. go B. goes C. is going D. went
2. By the time we arrived at the station, the train ____ already ____. A. has/left B. had/left C. was/leaving D. will/leave
3. This historic bridge ____ in 1995 by local engineers. A. built B. was built C. has built D. is building
4. The report must ____ before Friday afternoon. A. submit B. be submitted C. submitted D. be submitting`,
  },
  {
    label: 'Đề mẫu 2: Điều kiện & Tường thuật',
    content: `1. If I ____ you, I would practice speaking English every day. A. am B. was C. were D. will be
2. If she had studied harder, she ____ the scholarship last year. A. would pass B. would have passed C. will pass D. passed
3. She said that she ____ to Ho Chi Minh City the next day. A. will go B. would go C. goes D. went
4. The teacher told us ____ our cameras during the 1:1 lesson. A. turn on B. to turn on C. turning on D. turned on`,
  },
  {
    label: 'Đề mẫu 3: Mệnh đề QH & Giới từ',
    content: `1. The woman ____ lives next door is a famous IELTS teacher. A. which B. who C. whom D. whose
2. The student ____ essay won first prize is from Hanoi. A. who B. which C. whose D. whom
3. My English class starts ____ 7:30 p.m. ____ Mondays and Wednesdays. A. in/on B. at/on C. on/at D. at/in
4. Neither the teacher nor the students ____ in the classroom right now. A. is B. are C. was D. has`,
  },
];

export function DocumentAiSolverPanel() {
  const [inputText, setInputText] = useState(SAMPLE_WORKSHEETS[0].content);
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

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#DCE9E7] bg-gradient-to-r from-[#267B75] to-[#1D625D] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
            AI Tự Train · Zero API · NLP + OCR
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-teal-50">
            {qwenReady ? 'Qwen2.5-3B GGUF (Đang chạy)' : 'NLP Trình duyệt (Dự phòng)'}
          </span>
        </div>
        <h2 className="mt-2 text-xl font-bold">Quét tài liệu &amp; Giải bài tập tiếng Anh</h2>
        <p className="mt-1 text-xs text-teal-100">
          Model tự train trên 2.469 mẫu ngữ pháp tiếng Anh (Hugging Face + đề thi chuẩn hóa) · Tự phân loại tài liệu, giải đề, chỉ dấu hiệu &amp; giải thích chi tiết.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_1.25fr]">
        <div
          onPaste={handlePaste}
          className="space-y-4 rounded-2xl border border-[#DCE9E7] bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1E293B]">1. Nhập, Dán ảnh (Ctrl+V) hoặc Quét tài liệu</h3>
            <label className="cursor-pointer rounded-lg border border-[#267B75]/30 bg-[#E7F2F0] px-3 py-1.5 text-xs font-semibold text-[#267B75] hover:bg-[#267B75] hover:text-white">
              {scanningOcr ? `Đang quét tài liệu${ocrProgress != null ? ` (${ocrProgress}%)` : '...'}` : 'Quét tài liệu (Ảnh / PDF / Word)'}
              <input
                type="file"
                accept="image/*,.pdf,.docx,.txt"
                className="hidden"
                onChange={handleFileUpload}
                disabled={scanningOcr}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_WORKSHEETS.map(sample => (
              <button
                key={sample.label}
                type="button"
                onClick={() => { setInputText(sample.content); setError(''); }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#267B75] hover:text-[#267B75]"
              >
                {sample.label}
              </button>
            ))}
          </div>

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
            className="w-full rounded-xl bg-[#267B75] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1D625D] disabled:opacity-50"
          >
            {analyzing ? 'AI đang phân tích & giải bài...' : 'Phân tích & Giải bài tập bằng AI'}
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#DCE9E7] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#1E293B]">2. Kết quả phân tích &amp; Lời giải chi tiết</h3>
            {result && (
              <span className="rounded-full bg-[#E7F2F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#267B75]">
                {result.docTypeLabelVi} ({result.docConfidence}%)
              </span>
            )}
          </div>

          {!result ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              Chọn đề mẫu hoặc tải ảnh bài tập bên trái rồi bấm <strong>Phân tích &amp; Giải bài tập bằng AI</strong> để xem đáp án và giải thích ngữ pháp.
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
