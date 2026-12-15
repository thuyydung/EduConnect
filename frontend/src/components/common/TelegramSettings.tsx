import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';

type Settings = { configured: boolean; connected: boolean; needsVerification: boolean };
type Link = { botUsername: string; nonce: string; expiresAt: string };
type Action = 'link' | 'sync' | 'test' | 'disconnect';
type Notice = { error: boolean; text: string };

const primary = 'inline-flex min-h-9 items-center justify-center rounded-xl bg-[#176B63] px-3 text-xs font-semibold text-white transition hover:bg-[#0F6352] disabled:opacity-50';
const secondary = 'min-h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50';

export function TelegramSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [link, setLink] = useState<Link | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setNotice(null);
    setLink(null);
    setSettings(null);
    apiRequest<Settings>('/telegram', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setSettings(data); })
      .catch(() => {
        if (!controller.signal.aborted) setNotice({ error: true, text: 'Không tải được trạng thái Telegram.' });
      });
    return () => controller.abort();
  }, [reload, user?.id]);

  async function run(action: Action) {
    if (pending) return;
    setPending(action);
    setNotice(null);
    try {
      if (action === 'link') {
        setLink(null);
        setLink(await apiRequest<Link>('/telegram/link', { method: 'POST' }));
      } else if (action === 'sync' && link) {
        const result = await apiRequest<Settings>('/telegram/sync', {
          method: 'POST',
          body: JSON.stringify({ nonce: link.nonce }),
        });
        setSettings(result);
        setLink(null);
        setNotice({ error: false, text: 'Đã kết nối Telegram. Bạn có thể gửi thử một tin nhắn.' });
      } else if (action === 'test') {
        const { sent } = await apiRequest<{ sent: boolean }>('/telegram/test', { method: 'POST' });
        setNotice(sent
          ? { error: false, text: 'Đã gửi tin nhắn thử. Hãy kiểm tra Telegram của bạn.' }
          : { error: true, text: 'Gửi thử không thành công. Hãy kiểm tra xem bạn có chặn bot không hoặc kết nối lại.' });
      } else if (action === 'disconnect') {
        setSettings(await apiRequest<Settings>('/telegram', { method: 'DELETE' }));
        setLink(null);
        setNotice({ error: false, text: 'Đã ngắt kết nối Telegram. Bạn vẫn nhận thông báo trong EduConnect.' });
      }
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : 'Không thể cập nhật kết nối Telegram.' });
    } finally {
      setPending(null);
    }
  }

  const busy = pending !== null;
  return (
    <section className="space-y-3 rounded-2xl border border-[#DCE9E7] bg-white p-5 text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">Thông báo qua Telegram</h3>
        {settings && (
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${settings.connected && settings.configured
            ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
            {!settings.configured ? 'Chưa cấu hình' : settings.connected ? 'Đã kết nối' : settings.needsVerification ? 'Cần xác nhận lại' : 'Chưa kết nối'}
          </span>
        )}
      </div>
      {!settings && !notice && <p className="text-xs text-slate-500">Đang kiểm tra kết nối…</p>}
      {settings && (
        <>
          <p className="text-xs leading-5 text-slate-600">
            {!settings.configured
              ? 'Trung tâm chưa cấu hình bot Telegram. Bạn vẫn có thể xem thông báo tại biểu tượng chuông.'
              : settings.needsVerification
                ? 'Để bảo vệ thông tin học viên, hãy xác nhận lại tài khoản Telegram cũ trước khi nhận thông báo.'
                : user?.role === 'PARENT'
                  ? 'Nhận thông báo về các học viên đã liên kết theo lựa chọn của bạn.'
                  : 'Nhận lời nhắc qua Telegram trước giờ học 15 phút.'}
          </p>
          {link && (
            <p className="rounded-xl bg-teal-50 p-3 text-xs leading-5 text-teal-900">
              Mở bot, bấm <strong>Start</strong> rồi quay lại đây để xác nhận.
              Liên kết riêng có hiệu lực 10 phút. Đừng chia sẻ với người khác.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {settings.configured && !settings.connected && (
              <>
                {link && (
                  <>
                    <a
                      className={primary}
                      href={`https://t.me/${encodeURIComponent(link.botUsername)}?start=${encodeURIComponent(link.nonce)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Mở bot Telegram
                    </a>
                    <button type="button" className={secondary} disabled={busy} onClick={() => run('sync')}>
                      {pending === 'sync' ? 'Đang xác nhận…' : 'Xác nhận kết nối'}
                    </button>
                  </>
                )}
                <button type="button" className={link ? secondary : primary} disabled={busy} onClick={() => run('link')}>
                  {pending === 'link' ? 'Đang tạo liên kết…' : link ? 'Tạo lại liên kết' : 'Kết nối Telegram'}
                </button>
              </>
            )}
            {settings.configured && settings.connected && (
              <button type="button" className={primary} disabled={busy} onClick={() => run('test')}>
                {pending === 'test' ? 'Đang gửi…' : 'Gửi tin nhắn thử'}
              </button>
            )}
            {(settings.connected || settings.needsVerification) && (
              <button type="button" className={`${secondary} text-red-600`} disabled={busy} onClick={() => run('disconnect')}>
                {pending === 'disconnect' ? 'Đang ngắt…' : 'Ngắt kết nối'}
              </button>
            )}
          </div>
        </>
      )}
      {notice && (
        <p role="status" className={`text-xs leading-5 ${notice.error ? 'text-red-600' : 'text-teal-700'}`}>
          {notice.text}
          {!settings && <button type="button" className="ml-2 font-semibold underline" onClick={() => setReload(n => n + 1)}>Thử lại</button>}
        </p>
      )}
    </section>
  );
}
