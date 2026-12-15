import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { socketService, type QuizQuestionPayload, type SignalingPayload } from '../../services/socketService';
import { apiRequest, uploadFile } from '../../services/apiClient';
import { BrowserFocusTracker, type FocusBehaviorCode, type FocusClassName } from '../../utils/focusAiModel';
import { env } from '../../config/env';

export interface CallEndSummary {
  durationSeconds: number;
  recordUrl?: string;
}

export interface LiveClassroomProps {
  roomId: string;
  role: 'TEACHER' | 'STUDENT';
  selfName: string;
  peerName: string;
  courseTitle: string;
  onLeave: (summary: CallEndSummary) => void;
}

interface ChatMessage {
  id: string;
  senderName: string;
  senderRole: 'TEACHER' | 'STUDENT';
  message: string;
  timestamp: string;
}

interface FloatingReaction {
  id: number;
  emoji: string;
  senderName: string;
}

type IceConfigResponse = { iceServers: RTCIceServer[] };

const QUICK_REACTIONS = [
  { emoji: '👍', label: 'Tuyệt vời' },
  { emoji: '❤️', label: 'Thả tim' },
  { emoji: '👏', label: 'Vỗ tay' },
  { emoji: '🎉', label: 'Chúc mừng' },
  { emoji: '❓', label: 'Cần hỏi' },
  { emoji: '✋', label: 'Giơ tay' },
];

const SAMPLE_QUIZZES: QuizQuestionPayload[] = [
  {
    id: 'q1',
    question: 'Choose the correct sentence in Present Perfect:',
    options: [
      'She has lived in Da Nang since 2020.',
      'She have lived in Da Nang since 2020.',
      'She is living in Da Nang since 2020.',
      'She lived in Da Nang since 2020 yet.',
    ],
    correctIndex: 0,
  },
  {
    id: 'q2',
    question: 'Which word is a synonym of "confident"?',
    options: ['Shy', 'Self-assured', 'Nervous', 'Doubtful'],
    correctIndex: 1,
  },
  {
    id: 'q3',
    question: 'What is the time complexity of Binary Search on a sorted array?',
    options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(1)'],
    correctIndex: 2,
  },
];

const PEN_COLORS = ['#267B75', '#EF4444', '#10B981', '#F59E0B'];

export function LiveClassroom({
  roomId,
  role,
  selfName,
  peerName,
  courseTitle,
  onLeave,
}: LiveClassroomProps) {
  const [wsConnected, setWsConnected] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const [rtcState, setRtcState] = useState<string>('waiting');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [peerScreenSharing, setPeerScreenSharing] = useState(false);
  const [peerRecording, setPeerRecording] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Interactive overlays (toggled by toolbar icons)
  const [showQuizPanel, setShowQuizPanel] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const lastRecordUrlRef = useRef<string | undefined>(undefined);
  const recordUploadRef = useRef<Promise<void> | null>(null);
  const callStartedRef = useRef(false);
  const callEndedRef = useRef(false);
  const callStartPromiseRef = useRef<Promise<void> | null>(null);
  const recordingStopPromiseRef = useRef<Promise<void> | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingAudioContextRef = useRef<AudioContext | null>(null);
  const recordingDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const recordingConnectedTracksRef = useRef<Set<string>>(new Set());
  const recordingFrameRef = useRef<number | null>(null);
  const autoStartedRecordRef = useRef(false);
  const [focusStats, setFocusStats] = useState<{ scorePct: number; label: FocusClassName; behaviorCode: FocusBehaviorCode; behaviorText: string; samples: number } | null>(null);
  const focusCountsRef = useRef<{ total: number; focused: number }>({ total: 0, focused: 0 });
  const showChatRef = useRef(false);
  useEffect(() => {
    showChatRef.current = showChat;
    if (showChat) setUnreadCount(0);
  }, [showChat]);

  useEffect(() => {
    if (!wsConnected || !peerOnline) return;
    socketService.send({ type: 'media-state', roomId, micOn, camOn, screenSharing, recording });
  }, [camOn, micOn, peerOnline, recording, roomId, screenSharing, wsConnected]);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');

  // Floating reactions
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  // Interactive Quiz state
  const [activeQuiz, setActiveQuiz] = useState<QuizQuestionPayload | null>(null);
  const [studentAnswer, setStudentAnswer] = useState<{ selectedIndex: number; studentName: string } | null>(null);
  const [customQuestion, setCustomQuestion] = useState('');
  const [customOptions, setCustomOptions] = useState(['', '', '', '']);
  const [customCorrect, setCustomCorrect] = useState(0);

  // Whiteboard state
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  // WebRTC & media refs
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenPreviewRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>([{ urls: 'stun:stun.l.google.com:19302' }]);
  const hasTurnServerRef = useRef(false);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const restartInProgressRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const spawnReaction = useCallback((emoji: string, senderName: string) => {
    const id = Date.now() + Math.random();
    setReactions((prev) => [...prev.slice(-6), { id, emoji, senderName }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2600);
  }, []);

  const drawSegment = useCallback((x0: number, y0: number, x1: number, y1: number, color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 * canvas.width, y0 * canvas.height);
    ctx.lineTo(x1 * canvas.width, y1 * canvas.height);
    ctx.stroke();
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
    }
    const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
    pcRef.current = pc;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketService.send({
          type: 'ice-candidate',
          candidate: event.candidate.toJSON(),
          roomId,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      setRtcState(pc.connectionState);
    };

    return pc;
  }, [roomId]);

  const sendOffer = useCallback(async (iceRestart = false) => {
    const pc = pcRef.current ?? createPeerConnection();
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true, iceRestart });
      await pc.setLocalDescription(offer);
      socketService.send({ type: 'offer', sdp: offer, roomId });
    } catch {
      // Ignore transient negotiation errors
    }
  }, [createPeerConnection, roomId]);

  useEffect(() => {
    if (rtcState !== 'connected') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [rtcState]);

  useEffect(() => {
    let active = true;
    const tracker = new BrowserFocusTracker();
    let timer: ReturnType<typeof setInterval> | null = null;

    void tracker.init().then(ready => {
      if (!active || !ready) return;
      timer = setInterval(() => {
        const targetVideo = role === 'STUDENT' ? localVideoRef.current : remoteVideoRef.current;
        const pred = tracker.analyzeVideoFrame(targetVideo);
        if (!pred) return;
        focusCountsRef.current.total += 1;
        if (pred.label === 'FOCUSED') focusCountsRef.current.focused += 1;
        const scorePct = Math.round((focusCountsRef.current.focused / focusCountsRef.current.total) * 100);
        setFocusStats({
          scorePct,
          label: pred.label,
          behaviorCode: pred.behaviorCode,
          behaviorText: pred.behaviorText,
          samples: focusCountsRef.current.total,
        });
      }, 1000);
    });

    return () => {
      active = false;
      if (timer) clearInterval(timer);
      tracker.dispose();
    };
  }, [role]);

  useEffect(() => {
    if (rtcState === 'connected') {
      restartInProgressRef.current = false;
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
      return;
    }
    if (rtcState !== 'failed' && rtcState !== 'disconnected') return;
    const restart = () => {
      const pc = pcRef.current;
      if (!pc || (pc.connectionState !== 'failed' && pc.connectionState !== 'disconnected') || restartInProgressRef.current) return;
      restartInProgressRef.current = true;
      if (role === 'TEACHER') {
        void sendOffer(true).finally(() => {
          restartTimerRef.current = setTimeout(() => { restartInProgressRef.current = false; }, 8000);
        });
      } else {
        socketService.send({ type: 'ice-restart-request', roomId });
        restartTimerRef.current = setTimeout(() => { restartInProgressRef.current = false; }, 8000);
      }
    };
    if (rtcState === 'failed') restart();
    else restartTimerRef.current = setTimeout(restart, 5000);
    return () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    };
  }, [roomId, role, rtcState, sendOffer]);

  useEffect(() => {
    if (rtcState !== 'connected' || callStartedRef.current) return;
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const registerStart = () => {
      attempts += 1;
      const request = apiRequest<void>(`/classroom/sessions/${roomId}/start`, { method: 'POST' });
      callStartPromiseRef.current = request;
      request.then(() => {
        callStartedRef.current = true;
      }).catch((error) => {
        setMediaNotice(error instanceof Error ? error.message : 'Không ghi nhận được thời điểm bắt đầu buổi học.');
        if (active && attempts < 5) retryTimer = setTimeout(registerStart, Math.min(1000 * 2 ** attempts, 10_000));
      }).finally(() => {
        if (callStartPromiseRef.current === request) callStartPromiseRef.current = null;
      });
    };
    registerStart();
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [roomId, rtcState]);

  useEffect(() => {
    const onPageHide = () => {
      if (!callStartedRef.current || callEndedRef.current) return;
      callEndedRef.current = true;
      const token = localStorage.getItem('educonnect_token');
      void fetch(`${env.apiBaseUrl}/classroom/sessions/${roomId}/end`, {
        method: 'POST',
        keepalive: true,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => undefined);
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [roomId]);

  useEffect(() => {
    let active = true;
    const tracker = new BrowserFocusTracker();
    let timer: ReturnType<typeof setInterval> | null = null;

    void tracker.init().then(ready => {
      if (!active || !ready) return;
      timer = setInterval(() => {
        const targetVideo = role === 'STUDENT' ? localVideoRef.current : remoteVideoRef.current;
        const pred = tracker.analyzeVideoFrame(targetVideo);
        if (!pred) return;
        focusCountsRef.current.total += 1;
        if (pred.label === 'FOCUSED') focusCountsRef.current.focused += 1;
        const scorePct = Math.round((focusCountsRef.current.focused / focusCountsRef.current.total) * 100);
        setFocusStats({
          scorePct,
          label: pred.label,
          behaviorCode: pred.behaviorCode,
          behaviorText: pred.behaviorText,
          samples: focusCountsRef.current.total,
        });
      }, 1000);
    });

    return () => {
      active = false;
      if (timer) clearInterval(timer);
      tracker.dispose();
    };
  }, [role]);

  useEffect(() => {
    if (rtcState === 'connected') {
      setMediaNotice('');
    } else if (rtcState === 'failed' && !hasTurnServerRef.current) {
      setMediaNotice('Kết nối trực tiếp thất bại trên mạng hiện tại. Cần cấu hình TURN_URLS và TURN_SHARED_SECRET cho backend để hỗ trợ mạng NAT/firewall chặt.');
    }
  }, [rtcState]);

  useEffect(() => {
    let mounted = true;

    async function initClassroom() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        if (!autoStartedRecordRef.current) {
          autoStartedRecordRef.current = true;
          window.setTimeout(() => {
            if (mounted && !mediaRecorderRef.current) {
              void startRecording();
            }
          }, 500);
        }
      } catch {
        if (mounted) {
          setMicOn(false);
          setCamOn(false);
          setMediaNotice('Không tìm thấy Camera/Micro hoặc chưa cấp quyền. Bạn vẫn có thể nghe, chat và tương tác.');
        }
      }

      try {
        const config = await apiRequest<IceConfigResponse>('/classroom/ice-config');
        if (mounted && config.iceServers?.length) {
          iceServersRef.current = config.iceServers;
          hasTurnServerRef.current = config.iceServers.some(server => {
            const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
            return urls.some(url => typeof url === 'string' && url.startsWith('turn:'));
          });
        }
      } catch { /* STUN fallback remains available when TURN is not configured. */ }

      if (!mounted) return;

      createPeerConnection();
      const token = localStorage.getItem('educonnect_token') || '';

      socketService.connect(
        roomId,
        token,
        async (payload: SignalingPayload) => {
          if (!mounted) return;
          switch (payload.type) {
            case 'peer-ready': {
              setPeerOnline(true);
              await sendOffer();
              break;
            }
            case 'peer-joined': {
              setPeerOnline(true);
              break;
            }
            case 'peer-left': {
              setPeerOnline(false);
              setPeerRecording(false);
              setRtcState('waiting');
              pendingCandidatesRef.current = [];
              if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = null;
              }
              createPeerConnection();
              break;
            }
            case 'offer': {
              setPeerOnline(true);
              const pc = pcRef.current ?? createPeerConnection();
              await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
              for (const cand of pendingCandidatesRef.current) {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              }
              pendingCandidatesRef.current = [];
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              socketService.send({ type: 'answer', sdp: answer, roomId });
              break;
            }
            case 'answer': {
              const pc = pcRef.current;
              if (pc) {
                await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
                for (const cand of pendingCandidatesRef.current) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand));
                }
                pendingCandidatesRef.current = [];
              }
              break;
            }
            case 'ice-candidate': {
              const pc = pcRef.current;
              if (pc && pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
              } else {
                pendingCandidatesRef.current.push(payload.candidate);
              }
              break;
            }
            case 'chat': {
              setMessages((prev) => [
                ...prev,
                {
                  id: `${Date.now()}-${Math.random()}`,
                  senderName: payload.senderName,
                  senderRole: payload.senderRole,
                  message: payload.message,
                  timestamp: payload.timestamp,
                },
              ]);
              if (!showChatRef.current) {
                setUnreadCount((c) => c + 1);
              }
              break;
            }
            case 'reaction': {
              spawnReaction(payload.emoji, payload.senderName);
              break;
            }
            case 'quiz-push': {
              setActiveQuiz(payload.quiz);
              setStudentAnswer(null);
              setShowQuizPanel(true);
              break;
            }
            case 'quiz-answer': {
              setStudentAnswer({
                selectedIndex: payload.selectedIndex,
                studentName: payload.studentName,
              });
              break;
            }
            case 'draw': {
              drawSegment(payload.x0, payload.y0, payload.x1, payload.y1, payload.color);
              break;
            }
            case 'clear-board': {
              clearCanvas();
              break;
            }
            case 'media-state': {
              setPeerScreenSharing(payload.screenSharing);
              setPeerRecording(Boolean(payload.recording));
              break;
            }
            case 'ice-restart-request': {
              if (role === 'TEACHER') await sendOffer(true);
              break;
            }
          }
        },
        (connected) => {
          if (mounted) {
            setWsConnected(connected);
            if (!connected) {
              setPeerOnline(false);
              setPeerRecording(false);
            }
          }
        },
      );
    }

    initClassroom();

    return () => {
      mounted = false;
      socketService.disconnect();
      if (callStartedRef.current && !callEndedRef.current) {
        callEndedRef.current = true;
        const token = localStorage.getItem('educonnect_token');
        void fetch(`${env.apiBaseUrl}/classroom/sessions/${roomId}/end`, {
          method: 'POST',
          keepalive: true,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }).catch(() => undefined);
      }
      pcRef.current?.close();
      pcRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      recordingStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (recordingFrameRef.current != null) cancelAnimationFrame(recordingFrameRef.current);
      void recordingAudioContextRef.current?.close();
    };
  }, [clearCanvas, createPeerConnection, drawSegment, roomId, sendOffer, spawnReaction]);

  const toggleMic = () => {
    const next = !micOn;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOn;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamOn(next);
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      if (screenPreviewRef.current) {
        screenPreviewRef.current.srcObject = null;
      }
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) {
        await sender.replaceTrack(camTrack);
      }
      setScreenSharing(false);
      socketService.send({ type: 'media-state', roomId, micOn, camOn, screenSharing: false, recording });
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;

      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(screenTrack);
      } else if (pcRef.current) {
        pcRef.current.addTrack(screenTrack, displayStream);
        await sendOffer();
      }
      if (screenPreviewRef.current) {
        screenPreviewRef.current.srcObject = displayStream;
      }
      screenTrack.onended = () => {
        setScreenSharing(false);
        if (screenPreviewRef.current) {
          screenPreviewRef.current.srcObject = null;
        }
        const camTrack = localStreamRef.current?.getVideoTracks()[0];
        if (sender && camTrack) {
          sender.replaceTrack(camTrack);
        }
        socketService.send({ type: 'media-state', roomId, micOn, camOn, screenSharing: false, recording });
      };
      setScreenSharing(true);
      socketService.send({ type: 'media-state', roomId, micOn, camOn, screenSharing: true, recording });
    } catch {
      // User cancelled screen picker
    }
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    const timestamp = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const msg: ChatMessage = {
      id: `${Date.now()}`,
      senderName: selfName,
      senderRole: role,
      message: text,
      timestamp,
    };
    setMessages((prev) => [...prev, msg]);
    socketService.send({
      type: 'chat',
      message: text,
      roomId,
      senderName: selfName,
      senderRole: role,
      timestamp,
    });
    setChatDraft('');
  };

  const handleReaction = (emoji: string, label: string) => {
    spawnReaction(emoji, selfName);
    socketService.send({ type: 'reaction', emoji, label, roomId, senderName: selfName });
  };

  const handlePushQuiz = (quiz: QuizQuestionPayload) => {
    setActiveQuiz(quiz);
    setStudentAnswer(null);
    setShowQuizPanel(true);
    socketService.send({ type: 'quiz-push', roomId, quiz });
  };

  const handleCreateCustomQuiz = (e: FormEvent) => {
    e.preventDefault();
    if (!customQuestion.trim() || customOptions.some((o) => !o.trim())) return;
    const quiz: QuizQuestionPayload = {
      id: `custom-${Date.now()}`,
      question: customQuestion.trim(),
      options: customOptions.map((o) => o.trim()),
      correctIndex: customCorrect,
    };
    handlePushQuiz(quiz);
    setCustomQuestion('');
    setCustomOptions(['', '', '', '']);
  };

  const handleSelectQuizOption = (idx: number) => {
    if (!activeQuiz || role !== 'STUDENT') return;
    setStudentAnswer({ selectedIndex: idx, studentName: selfName });
    socketService.send({
      type: 'quiz-answer',
      roomId,
      quizId: activeQuiz.id,
      selectedIndex: idx,
      studentName: selfName,
    });
  };

  const getRelativePoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  };

  const handlePointerDown = (clientX: number, clientY: number) => {
    drawingRef.current = true;
    lastPointRef.current = getRelativePoint(clientX, clientY);
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    const next = getRelativePoint(clientX, clientY);
    if (!next) return;
    drawSegment(lastPointRef.current.x, lastPointRef.current.y, next.x, next.y, penColor);
    socketService.send({
      type: 'draw',
      roomId,
      x0: lastPointRef.current.x,
      y0: lastPointRef.current.y,
      x1: next.x,
      y1: next.y,
      color: penColor,
    });
    lastPointRef.current = next;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const formatDuration = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const createRecordingStream = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const context = canvas.getContext('2d');
    if (!context || !canvas.captureStream) throw new Error('Trình duyệt không hỗ trợ quay màn hình lớp học.');

    const drawVideo = (video: HTMLVideoElement | null, x: number, y: number, width: number, height: number, label: string) => {
      context.fillStyle = '#0f172a';
      context.fillRect(x, y, width, height);
      if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
        const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
        const drawWidth = video.videoWidth * scale;
        const drawHeight = video.videoHeight * scale;
        try { context.drawImage(video, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight); } catch { /* Wait for the next animation frame. */ }
      }
      context.fillStyle = 'rgba(15, 23, 42, 0.72)';
      context.fillRect(x + 12, y + height - 42, Math.min(width - 24, 240), 30);
      context.fillStyle = '#fff';
      context.font = '16px sans-serif';
      context.fillText(label, x + 22, y + height - 22, width - 44);
    };

    const drawFrame = () => {
      context.fillStyle = '#020617';
      context.fillRect(0, 0, canvas.width, canvas.height);
      drawVideo(screenStreamRef.current ? screenPreviewRef.current : localVideoRef.current, 10, 10, 625, 700, selfName);
      drawVideo(remoteVideoRef.current, 645, 10, 625, 700, peerName);
      recordingFrameRef.current = requestAnimationFrame(drawFrame);
    };
    drawFrame();

    const videoStream = canvas.captureStream(24);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    try {
      const audioContext = new AudioContext();
      recordingAudioContextRef.current = audioContext;
      const destination = audioContext.createMediaStreamDestination();
      recordingDestinationRef.current = destination;
      recordingConnectedTracksRef.current = new Set();
      const remoteStream = remoteVideoRef.current?.srcObject instanceof MediaStream ? remoteVideoRef.current.srcObject : null;
      const sourceStreams = [localStreamRef.current, remoteStream].filter((stream): stream is MediaStream => Boolean(stream));
      sourceStreams.flatMap(stream => stream.getAudioTracks()).forEach(track => {
        if (recordingConnectedTracksRef.current.has(track.id) || track.readyState !== 'live') return;
        recordingConnectedTracksRef.current.add(track.id);
        try { audioContext.createMediaStreamSource(new MediaStream([track])).connect(destination); } catch { /* Continue with available audio sources. */ }
      });
      tracks.push(...destination.stream.getAudioTracks());
      await audioContext.resume();
    } catch { /* Video can still be recorded if audio mixing is unavailable. */ }

    const recordingStream = new MediaStream(tracks);
    recordingStreamRef.current = recordingStream;
    return recordingStream;
  };

  const cleanupRecordingStream = () => {
    if (recordingFrameRef.current != null) cancelAnimationFrame(recordingFrameRef.current);
    recordingFrameRef.current = null;
    recordingStreamRef.current?.getTracks().forEach(track => track.stop());
    recordingStreamRef.current = null;
    void recordingAudioContextRef.current?.close();
    recordingAudioContextRef.current = null;
    recordingDestinationRef.current = null;
    recordingConnectedTracksRef.current.clear();
  };

  useEffect(() => {
    if (rtcState !== 'connected') return;
    const ctx = recordingAudioContextRef.current;
    const dest = recordingDestinationRef.current;
    const remoteStream = remoteVideoRef.current?.srcObject instanceof MediaStream ? remoteVideoRef.current.srcObject : null;
    if (!ctx || !dest || !remoteStream) return;
    remoteStream.getAudioTracks().forEach(track => {
      if (recordingConnectedTracksRef.current.has(track.id) || track.readyState !== 'live') return;
      recordingConnectedTracksRef.current.add(track.id);
      try { ctx.createMediaStreamSource(new MediaStream([track])).connect(dest); } catch { /* Ignore */ }
    });
  }, [rtcState]);

  const stopAndSaveRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== 'recording') return recordingStopPromiseRef.current ?? Promise.resolve();
    setRecording(false);
    socketService.send({ type: 'media-state', roomId, micOn, camOn, screenSharing, recording: false });
    const stopped = new Promise<void>((resolve) => {
      recorder.addEventListener('stop', () => {
        const mimeType = recorder.mimeType || 'video/webm';
        if (recordedChunksRef.current.length) {
          const blob = new Blob(recordedChunksRef.current, { type: mimeType });
          recordUploadRef.current = persistRecording(blob);
        }
        recordedChunksRef.current = [];
        cleanupRecordingStream();
        resolve();
      }, { once: true });
    });
    recordingStopPromiseRef.current = stopped;
    recorder.stop();
    return stopped;
  };

  const startRecording = async () => {
    if (mediaRecorderRef.current?.state === 'recording') return;
    try {
      recordedChunksRef.current = [];
      recordingStopPromiseRef.current = null;
      const stream = await createRecordingStream();
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        .find(type => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordedChunksRef.current.push(event.data);
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setRecording(true);
      socketService.send({ type: 'media-state', roomId, micOn, camOn, screenSharing, recording: true });
      setMediaNotice('');
    } catch (error) {
      cleanupRecordingStream();
      setMediaNotice(error instanceof Error ? error.message : 'Trình duyệt không hỗ trợ ghi hình lớp học.');
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      void stopAndSaveRecording();
      return;
    }
    await startRecording();
  };

  const endingCallRef = useRef(false);

  const handleEndCall = async () => {
    if (endingCallRef.current) return;
    endingCallRef.current = true;
    await stopAndSaveRecording();
    await recordUploadRef.current?.catch(() => undefined);
    await callStartPromiseRef.current?.catch(() => undefined);
    if (!callEndedRef.current) {
      callEndedRef.current = true;
      try { await apiRequest<void>(`/classroom/sessions/${roomId}/end`, { method: 'POST' }); } catch { /* Still leave the call if metadata cannot be saved. */ }
    }
    onLeave({ durationSeconds: elapsedSeconds, recordUrl: lastRecordUrlRef.current });
  };

  const persistRecording = async (blob: Blob) => {
    if (blob.size > 20 * 1024 * 1024) {
      setMediaNotice('Bản ghi vượt quá giới hạn tải lên 20 MB nên chưa được lưu vào lịch sử.');
      return;
    }
    try {
      const { storagePath } = await uploadFile(new File([blob], 'class-recording.webm', { type: 'video/webm' }), roomId);
      lastRecordUrlRef.current = storagePath;
    } catch (error) {
      setMediaNotice(error instanceof Error ? error.message : 'Không tải được bản ghi lên kho lưu trữ.');
      lastRecordUrlRef.current = undefined;
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      {/* Top status bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-[#E7F2F0] px-2.5 py-0.5 text-xs font-semibold text-[#267B75]">
              Phòng học 1:1
            </span>
            <h2 className="text-base font-bold text-[#1E293B]">{courseTitle}</h2>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            {role === 'TEACHER' ? 'Học viên' : 'Giáo viên'}: <strong className="text-[#1E293B]">{peerName}</strong> · Mã phòng: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">{roomId.slice(0, 8)}</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {focusStats && (
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                focusStats.behaviorCode === 'FOCUSED' || focusStats.behaviorCode === 'SMILING'
                  ? 'bg-emerald-50 text-emerald-700'
                  : focusStats.behaviorCode === 'ABSENT'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-amber-50 text-amber-700'
              }`}
              title={`EduConnect FocusNet MLP · Tập trung ${focusStats.scorePct}% (${focusStats.samples} mẫu)`}
            >
              AI: {focusStats.behaviorText} · Tập trung {focusStats.scorePct}%
            </span>
          )}
          {peerRecording && <span className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">Giáo viên đang ghi hình</span>}
          <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs font-semibold text-[#1E293B]">
            {formatDuration(elapsedSeconds)}
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${rtcState === 'connected'
              ? 'bg-emerald-50 text-emerald-700'
              : wsConnected
                ? 'bg-amber-50 text-amber-700'
                : 'bg-slate-100 text-slate-600'
            }`}>
            <span className={`h-2 w-2 rounded-full ${rtcState === 'connected' ? 'bg-emerald-500' : wsConnected ? 'bg-amber-500' : 'bg-slate-400'
              }`} />
            {rtcState === 'connected'
              ? 'Đã kết nối P2P'
              : peerOnline
                ? 'Đối phương đã vào phòng'
                : wsConnected
                  ? 'Đang chờ đối phương'
                  : 'Đang kết nối máy chủ'}
          </span>
        </div>
      </div>

      {mediaNotice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {mediaNotice}
        </div>
      )}

      {/* Main grid: Stage + Optional Chat */}
      <div className={`grid min-h-0 flex-1 gap-3 ${showChat ? 'grid-cols-[minmax(0,1fr)_320px] max-xl:grid-cols-1' : 'grid-cols-1'}`}>
        <div className="flex min-h-0 flex-col gap-3">
          {/* Stage */}
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#142233]">
            {/* Floating emoji reactions */}
            <div className="pointer-events-none absolute right-5 top-5 z-30 flex flex-col items-end gap-2">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#1E293B] shadow-lg animate-bounce"
                >
                  <span className="text-lg">{r.emoji}</span>
                  <span>{r.senderName}</span>
                </div>
              ))}
            </div>

            {/* Video mode (always main stage) */}
            <div className="relative flex h-full w-full items-center justify-center bg-[#0F172A]">
              <video
                ref={screenPreviewRef}
                autoPlay
                muted
                playsInline
                className={screenSharing ? 'h-full w-full object-contain' : 'hidden'}
              />
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className={screenSharing ? 'hidden' : `h-full w-full ${peerScreenSharing ? 'object-contain' : 'object-cover'}`}
              />
              {!peerOnline && !screenSharing && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center text-slate-300">
                  <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-2xl font-bold text-white">
                    {peerName.charAt(0).toUpperCase()}
                  </div>
                  <p className="text-sm font-semibold text-white">{peerName}</p>
                  <p className="mt-1 text-xs text-slate-400">Đang chờ {role === 'TEACHER' ? 'học viên' : 'giáo viên'} tham gia phòng...</p>
                </div>
              )}

              {/* Self PIP */}
              <div className="absolute bottom-4 right-4 z-10 h-32 w-48 overflow-hidden rounded-xl border border-white/20 bg-[#223346] shadow-lg">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-1.5 left-2 rounded bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white">
                  {selfName} {screenSharing ? '(Đang chia sẻ)' : ''}
                </span>
              </div>
            </div>

            {/* Transparent Annotation / Whiteboard Canvas Overlay */}
            <canvas
              ref={canvasRef}
              width={960}
              height={540}
              onMouseDown={(e) => drawMode && handlePointerDown(e.clientX, e.clientY)}
              onMouseMove={(e) => drawMode && handlePointerMove(e.clientX, e.clientY)}
              onMouseUp={handlePointerUp}
              onMouseLeave={handlePointerUp}
              className={`absolute inset-0 z-20 h-full w-full bg-transparent ${
                drawMode ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
              }`}
            />

            {/* Floating Annotation Toolbar (only visible when drawMode is active) */}
            {drawMode && (
              <div className="absolute left-4 top-4 z-30 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/95 px-3 py-2 shadow-lg">
                <span className="text-xs font-semibold text-[#64748B]">Bút vẽ:</span>
                {PEN_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPenColor(c)}
                    style={{ backgroundColor: c }}
                    className={`size-5 rounded-full border-2 ${penColor === c ? 'scale-110 border-[#1E293B]' : 'border-transparent'}`}
                    aria-label={`Màu ${c}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => {
                    clearCanvas();
                    socketService.send({ type: 'clear-board', roomId });
                  }}
                  className="ml-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Xóa nét
                </button>
                <button
                  type="button"
                  onClick={() => setDrawMode(false)}
                  className="rounded-lg bg-[#267B75] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1D625D]"
                >
                  Xong
                </button>
              </div>
            )}

            {/* Interactive Quiz Overlay (only visible when showQuizPanel is active) */}
            {showQuizPanel && (
              <div className="absolute inset-0 z-30 flex flex-col justify-between overflow-y-auto bg-slate-900/60 p-5 text-[#1E293B] backdrop-blur-[2px]">
                <div className="mb-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowQuizPanel(false)}
                    className="rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#1E293B] shadow hover:bg-white"
                  >
                    ✕ Đóng bảng đáp án
                  </button>
                </div>
                {activeQuiz ? (
                  <div className="mx-auto w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#E7F2F0] px-3 py-1 text-xs font-semibold text-[#267B75]">
                        Câu hỏi tương tác trực tiếp
                      </span>
                      {studentAnswer && role === 'TEACHER' && activeQuiz.correctIndex != null && (
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${studentAnswer.selectedIndex === activeQuiz.correctIndex
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                          }`}>
                          {studentAnswer.studentName}: {studentAnswer.selectedIndex === activeQuiz.correctIndex ? 'Chính xác!' : 'Chưa đúng'}
                        </span>
                      )}
                      {studentAnswer && role === 'STUDENT' && <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">Đã gửi câu trả lời</span>}
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-[#1E293B]">{activeQuiz.question}</h3>
                    <div className="mt-5 grid grid-cols-1 gap-3">
                      {activeQuiz.options.map((opt, idx) => {
                        const isSelected = studentAnswer?.selectedIndex === idx;
                        const isCorrect = activeQuiz.correctIndex != null && idx === activeQuiz.correctIndex;
                        const showResult = role === 'TEACHER' && Boolean(studentAnswer);
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={role === 'TEACHER'}
                            onClick={() => handleSelectQuizOption(idx)}
                            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${showResult && isSelected && isCorrect
                                ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-800'
                                : showResult && isSelected && !isCorrect
                                  ? 'border-red-400 bg-red-50 font-semibold text-red-800'
                                  : showResult && isCorrect && role === 'TEACHER'
                                    ? 'border-emerald-400 bg-emerald-50/50'
                                    : 'border-[#E2E8F0] bg-white hover:border-[#267B75] hover:bg-[#E7F2F0]/40'
                              }`}
                          >
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-xs font-bold text-[#267B75]">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="flex-1">{opt}</span>
                            {isSelected && <span className="text-xs font-semibold">Đã chọn</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="my-auto text-center text-sm text-[#64748B]">
                    {role === 'TEACHER'
                      ? 'Chọn câu hỏi mẫu hoặc tạo câu hỏi bên dưới để đẩy lên màn hình cho học viên chọn đáp án.'
                      : 'Chờ giáo viên gửi câu hỏi tương tác lên màn hình...'}
                  </div>
                )}

                {role === 'TEACHER' && (
                  <div className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#64748B]">Đẩy nhanh câu hỏi mẫu:</span>
                      {SAMPLE_QUIZZES.map((q, idx) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => handlePushQuiz(q)}
                          className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#267B75] hover:bg-[#E7F2F0]"
                        >
                          Câu mẫu #{idx + 1}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={handleCreateCustomQuiz} className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3">
                      <input
                        value={customQuestion}
                        onChange={(e) => setCustomQuestion(e.target.value)}
                        placeholder="Hoặc nhập câu hỏi mới..."
                        className="col-span-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs outline-none focus:border-[#267B75]"
                      />
                      {customOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name="correctIdx"
                            checked={customCorrect === idx}
                            onChange={() => setCustomCorrect(idx)}
                            title="Đáp án đúng"
                          />
                          <input
                            value={opt}
                            onChange={(e) => setCustomOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                            placeholder={`Đáp án ${String.fromCharCode(65 + idx)}`}
                            className="w-full rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs outline-none focus:border-[#267B75]"
                          />
                        </div>
                      ))}
                      <div className="col-span-full flex justify-end">
                        <button type="submit" className="rounded-lg bg-[#267B75] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D625D]">
                          Đẩy câu hỏi lên màn hình
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Controls + Quick Reactions */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={toggleMic}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${micOn ? 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200' : 'bg-red-50 text-red-600'
                  }`}
              >
                {micOn ? '🎙️ Mic' : '🔇 Bật Mic'}
              </button>
              <button
                type="button"
                onClick={toggleCam}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${camOn ? 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200' : 'bg-red-50 text-red-600'
                  }`}
              >
                {camOn ? '📷 Cam' : '🚫 Bật Cam'}
              </button>
              <button
                type="button"
                onClick={toggleScreenShare}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${screenSharing ? 'bg-[#E7F2F0] text-[#267B75]' : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200'
                  }`}
              >
                {screenSharing ? '🖥️ Dừng' : '🖥️ Chia sẻ'}
              </button>
              <button
                type="button"
                title="Bật/tắt bảng chọn đáp án tương tác"
                onClick={() => { setShowQuizPanel((v) => !v); setDrawMode(false); }}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${showQuizPanel ? 'bg-[#267B75] text-white' : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200'
                  }`}
              >
                📝 Đáp án {activeQuiz && !showQuizPanel ? '•' : ''}
              </button>
              <button
                type="button"
                title="Bật/tắt bút vẽ trực tiếp lên màn hình"
                onClick={() => { setDrawMode((v) => !v); setShowQuizPanel(false); }}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${drawMode ? 'bg-[#267B75] text-white' : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200'
                  }`}
              >
                ✏️ Vẽ
              </button>
              <button
                type="button"
                title="Mở/đóng khung trò chuyện"
                onClick={() => setShowChat((v) => !v)}
                className={`relative rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${showChat ? 'bg-[#267B75] text-white' : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200'
                  }`}
              >
                💬 Chat
                {unreadCount > 0 && !showChat && (
                  <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {role === 'TEACHER' && <button
                type="button"
                title="Ghi hình lớp học gồm hình và tiếng của cả hai bên"
                onClick={toggleRecording}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${recording ? 'bg-red-50 text-red-600' : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-slate-200'
                  }`}
              >
                {recording ? '⏹️ Đang ghi' : '⏺️ Ghi hình'}
              </button>}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {QUICK_REACTIONS.map((item) => (
                <button
                  key={item.emoji}
                  type="button"
                  title={item.label}
                  onClick={() => handleReaction(item.emoji, item.label)}
                  className="flex h-7 items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs transition hover:scale-105 hover:border-[#267B75] hover:bg-[#E7F2F0]"
                >
                  <span>{item.emoji}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleEndCall}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-red-700"
            >
              Kết thúc
            </button>
          </div>
        </div>

        {/* Realtime Chat Panel (only rendered when showChat is true) */}
        {showChat && (
        <aside className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-bold text-[#1E293B]">Trò chuyện trong lớp</h3>
              <p className="text-[11px] text-[#64748B]">Lớp học trực tuyến thời gian thực</p>
            </div>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-[#64748B] hover:bg-slate-100"
              aria-label="Đóng khung chat"
            >
              ✕
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-xs text-[#94A3B8]">
                Chưa có tin nhắn nào. Hãy gửi lời chào!
              </div>
            ) : (
              messages.map((m) => {
                const isSelf = m.senderRole === role && m.senderName === selfName;
                return (
                  <div key={m.id} className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                    <span className="mb-1 text-[10px] text-[#64748B]">
                      {m.senderName} · {m.timestamp}
                    </span>
                    <div
                      className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-xs leading-5 ${isSelf
                          ? 'rounded-br-xs bg-[#267B75] text-white'
                          : 'rounded-bl-xs bg-[#F1F5F9] text-[#1E293B]'
                        }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-2 border-t border-[#E2E8F0] p-3">
            <input
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Nhập tin nhắn..."
              className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs outline-none focus:border-[#267B75]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#267B75] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D625D]"
            >
              Gửi
            </button>
          </form>
        </aside>
        )}
      </div>
    </div>
  );
}
