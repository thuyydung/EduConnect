export type FocusClassName = 'FOCUSED' | 'DISTRACTED' | 'DROWSY' | 'ABSENT';

export type FocusBehaviorCode =
  | 'FOCUSED'
  | 'SMILING'
  | 'YAWNING'
  | 'EYES_CLOSED'
  | 'LOOKING_AWAY'
  | 'ABSENT';

export interface FocusFeatureVector {
  ear_left: number;
  ear_right: number;
  mar: number;
  yaw_deg: number;
  pitch_deg: number;
  roll_deg: number;
  gaze_offset: number;
  face_detected: number;
  smile_score?: number;
}

interface DenseLayer {
  activation: 'relu' | 'softmax';
  weights: number[][];
  bias: number[];
}

export interface FocusWeightsFile {
  modelName: string;
  features: string[];
  classes: FocusClassName[];
  scalerMean: number[];
  scalerScale: number[];
  layers: DenseLayer[];
  metrics?: {
    testAccuracy: number;
    totalSamples: number;
  };
}

export interface FocusPrediction {
  label: FocusClassName;
  behaviorCode: FocusBehaviorCode;
  behaviorText: string;
  confidence: number;
  probabilities: Record<FocusClassName, number>;
  features: FocusFeatureVector;
}

interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

let cachedWeights: FocusWeightsFile | null = null;

export async function loadFocusModelWeights(): Promise<FocusWeightsFile> {
  if (cachedWeights) return cachedWeights;
  const res = await fetch('/models/focus-ai/weights.json');
  if (!res.ok) {
    throw new Error('Không tải được file trọng số AI Focus Model.');
  }
  cachedWeights = (await res.json()) as FocusWeightsFile;
  return cachedWeights;
}

function softmax(logits: number[]): number[] {
  const maxVal = Math.max(...logits);
  const exps = logits.map(v => Math.exp(v - maxVal));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map(v => v / sum);
}

export function predictFocusFromFeatures(
  features: FocusFeatureVector,
  model: FocusWeightsFile,
): FocusPrediction {
  const raw = [
    features.ear_left,
    features.ear_right,
    features.mar,
    features.yaw_deg,
    features.pitch_deg,
    features.roll_deg,
    features.gaze_offset,
    features.face_detected,
  ];

  let activations = raw.map((val, idx) => {
    const scale = model.scalerScale[idx] || 1;
    return (val - (model.scalerMean[idx] || 0)) / scale;
  });

  for (const layer of model.layers) {
    const outSize = layer.bias.length;
    const next = new Array<number>(outSize).fill(0);
    for (let j = 0; j < outSize; j += 1) {
      let sum = layer.bias[j];
      for (let i = 0; i < activations.length; i += 1) {
        sum += activations[i] * layer.weights[i][j];
      }
      next[j] = layer.activation === 'relu' ? Math.max(0, sum) : sum;
    }
    activations = layer.activation === 'softmax' ? softmax(next) : next;
  }

  let bestIdx = 0;
  for (let i = 1; i < activations.length; i += 1) {
    if (activations[i] > activations[bestIdx]) bestIdx = i;
  }

  const probabilities = {
    FOCUSED: activations[0] ?? 0,
    DISTRACTED: activations[1] ?? 0,
    DROWSY: activations[2] ?? 0,
    ABSENT: activations[3] ?? 0,
  };

  const label = model.classes[bestIdx] ?? 'FOCUSED';
  const earAvg = (features.ear_left + features.ear_right) / 2;
  const smileScore = features.smile_score ?? 0;

  let behaviorCode: FocusBehaviorCode = 'FOCUSED';
  let behaviorText = 'Đang tập trung';

  if (features.face_detected === 0 || label === 'ABSENT') {
    behaviorCode = 'ABSENT';
    behaviorText = 'Rời khung hình';
  } else if (features.mar >= 0.42) {
    behaviorCode = 'YAWNING';
    behaviorText = 'Đang ngáp';
  } else if (earAvg < 0.21 || label === 'DROWSY') {
    behaviorCode = 'EYES_CLOSED';
    behaviorText = 'Đang nhắm mắt / Buồn ngủ';
  } else if (Math.abs(features.yaw_deg) >= 18 || Math.abs(features.pitch_deg) >= 16 || label === 'DISTRACTED') {
    behaviorCode = 'LOOKING_AWAY';
    behaviorText = 'Đang quay đi / Nhìn chỗ khác';
  } else if (smileScore >= 0.40) {
    behaviorCode = 'SMILING';
    behaviorText = 'Đang cười';
  }

  return {
    label,
    behaviorCode,
    behaviorText,
    confidence: activations[bestIdx] ?? 0,
    probabilities,
    features,
  };
}

function dist(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function computeEar(lm: LandmarkPoint[], indices: [number, number, number, number, number, number]): number {
  const [p1, p2, p3, p4, p5, p6] = indices.map(i => lm[i]);
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.3;
  const horiz = dist(p1, p4) || 1e-5;
  return (dist(p2, p6) + dist(p3, p5)) / (2 * horiz);
}

export function extractFeaturesFromLandmarks(lm?: LandmarkPoint[]): FocusFeatureVector {
  if (!lm || lm.length < 468) {
    return {
      ear_left: 0,
      ear_right: 0,
      mar: 0,
      yaw_deg: 0,
      pitch_deg: 0,
      roll_deg: 0,
      gaze_offset: 0,
      face_detected: 0,
    };
  }

  const ear_left = computeEar(lm, [33, 160, 158, 133, 153, 144]);
  const ear_right = computeEar(lm, [362, 385, 387, 263, 373, 380]);

  const mouthTop = lm[13];
  const mouthBot = lm[14];
  const mouthLeft = lm[78];
  const mouthRight = lm[308];
  const mar =
    mouthTop && mouthBot && mouthLeft && mouthRight
      ? dist(mouthTop, mouthBot) / (dist(mouthLeft, mouthRight) || 1e-5)
      : 0.18;

  // Approximate head pose angles (degrees) from nose tip, cheeks, forehead, chin
  const nose = lm[1];
  const leftCheek = lm[234];
  const rightCheek = lm[454];
  const forehead = lm[10];
  const chin = lm[152];
  const leftEye = lm[33];
  const rightEye = lm[263];

  let yaw_deg = 0;
  let pitch_deg = 0;
  let roll_deg = 0;

  if (nose && leftCheek && rightCheek) {
    const faceWidth = Math.abs(rightCheek.x - leftCheek.x) || 1e-5;
    const midX = (leftCheek.x + rightCheek.x) / 2;
    yaw_deg = ((nose.x - midX) / faceWidth) * 90;
  }
  if (nose && forehead && chin) {
    const faceHeight = Math.abs(chin.y - forehead.y) || 1e-5;
    const midY = (forehead.y + chin.y) / 2;
    pitch_deg = ((nose.y - midY) / faceHeight) * 75;
  }
  if (leftEye && rightEye) {
    roll_deg = (Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * 180) / Math.PI;
  }

  // Iris gaze offset when 478 landmarks are present (468 = left iris center, 473 = right iris center)
  let gaze_offset = Math.min(0.6, Math.abs(yaw_deg) / 90);
  if (lm.length >= 474 && lm[468] && lm[33] && lm[133]) {
    const eyeMidX = (lm[33].x + lm[133].x) / 2;
    const eyeWidth = Math.abs(lm[133].x - lm[33].x) || 1e-5;
    gaze_offset = Math.abs(lm[468].x - eyeMidX) / eyeWidth;
  }

  // Smile detection: mouth width relative to face width + mouth corners raised above mouth center
  let smile_score = 0;
  const mouthCenter = lm[13] && lm[14] ? { x: (lm[13].x + lm[14].x) / 2, y: (lm[13].y + lm[14].y) / 2 } : null;
  if (mouthLeft && mouthRight && leftCheek && rightCheek && mouthCenter) {
    const faceWidth = Math.abs(rightCheek.x - leftCheek.x) || 1e-5;
    const mouthWidthRatio = dist(mouthLeft, mouthRight) / faceWidth;
    const cornerAvgY = (mouthLeft.y + mouthRight.y) / 2;
    const cornerLift = (mouthCenter.y - cornerAvgY) / faceWidth;
    smile_score = Math.max(0, Math.min(1, (mouthWidthRatio - 0.34) * 4.5 + Math.max(0, cornerLift) * 8.0));
  }

  return {
    ear_left,
    ear_right,
    mar,
    yaw_deg,
    pitch_deg,
    roll_deg,
    gaze_offset,
    face_detected: 1,
    smile_score,
  };
}

interface MediaPipeFaceLandmarker {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): { faceLandmarks?: LandmarkPoint[][] };
  close?: () => void;
}

export class BrowserFocusTracker {
  private landmarker: MediaPipeFaceLandmarker | null = null;
  private model: FocusWeightsFile | null = null;
  private initPromise: Promise<boolean> | null = null;

  async init(): Promise<boolean> {
    if (this.landmarker && this.model) return true;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        this.model = await loadFocusModelWeights();
        const visionUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
        const vision = (await import(/* @vite-ignore */ visionUrl)) as {
          FilesetResolver: { forVisionTasks: (wasmPath: string) => Promise<unknown> };
          FaceLandmarker: {
            createFromOptions: (fileset: unknown, opts: Record<string, unknown>) => Promise<MediaPipeFaceLandmarker>;
          };
        };
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
        );
        this.landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
        });
        return true;
      } catch {
        return false;
      }
    })();
    return this.initPromise;
  }

  analyzeVideoFrame(video: HTMLVideoElement | null): FocusPrediction | null {
    if (!video || !this.landmarker || !this.model || video.readyState < 2 || video.videoWidth === 0) {
      return null;
    }
    try {
      const result = this.landmarker.detectForVideo(video, performance.now());
      const landmarks = result.faceLandmarks?.[0];
      const features = extractFeaturesFromLandmarks(landmarks);
      return predictFocusFromFeatures(features, this.model);
    } catch {
      return null;
    }
  }

  dispose() {
    this.landmarker?.close?.();
    this.landmarker = null;
  }
}
