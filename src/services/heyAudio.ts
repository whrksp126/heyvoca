import type { RefObject } from 'react';
import { NativeModules } from 'react-native';

// 웹(v2/lib/feel/nativeAudio.js) ↔ 앱 소리 재생기(HeyAudio, iOS·Android) 연결.
// 웹이 window.__hvNativeAudio 를 보고 audio_* 메시지를 보낸다. 결과는 같은 type 이름 규칙으로 돌려준다.
export const HEY_AUDIO_VERSION = 1;

const HeyAudio = NativeModules.HeyAudio as
  | {
      preload: (items: unknown[]) => Promise<{ ok: string[]; failed: string[] }>;
      sfx: (key: string, gain: number, rate: number, delay: number) => void;
      bgmStart: (key: string, gain: number) => void;
      bgmStop: () => void;
      tts: (id: string, key: string, data: string, rate: number) => Promise<{ duration: number }>;
      ttsEnd: (id: string) => Promise<boolean>;
      ttsStop: () => void;
    }
  | undefined;

export const heyAudioAvailable = () => !!HeyAudio;

const reply = (ref: RefObject<any>, type: string, props: Record<string, unknown>) => {
  try { ref.current?.postMessage(JSON.stringify({ type, props })); } catch { /* noop */ }
};

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** audio_* 메시지면 처리하고 true */
export const handleAudioMessage = (type: string, props: any, ref: RefObject<any>): boolean => {
  if (!type || !type.startsWith('audio_')) return false;
  if (!HeyAudio) return true;
  const p = props || {};
  switch (type) {
    case 'audio_preload':
      HeyAudio.preload(Array.isArray(p.items) ? p.items : [])
        .then(r => reply(ref, 'audio_preload_done', { reqId: p.reqId, ok: r?.ok || [], failed: r?.failed || [] }))
        .catch(() => reply(ref, 'audio_preload_done', { reqId: p.reqId, ok: [], failed: [] }));
      return true;
    case 'audio_sfx':
      if (typeof p.key === 'string') HeyAudio.sfx(p.key, num(p.gain, 1), num(p.rate, 1), num(p.delay, 0));
      return true;
    case 'audio_bgm':
      if (p.action === 'start' && typeof p.key === 'string') HeyAudio.bgmStart(p.key, num(p.gain, 0.32));
      else HeyAudio.bgmStop();
      return true;
    case 'audio_tts': {
      const id = String(p.id || '');
      HeyAudio.tts(id, String(p.key || id), String(p.data || ''), num(p.rate, 1))
        .then(r => {
          reply(ref, 'audio_tts_event', { id, kind: 'start', duration: r?.duration });
          return HeyAudio.ttsEnd(id).then(() => reply(ref, 'audio_tts_event', { id, kind: 'end' }));
        })
        .catch(() => reply(ref, 'audio_tts_event', { id, kind: 'error' }));
      return true;
    }
    case 'audio_tts_stop':
      HeyAudio.ttsStop();
      return true;
    default:
      return true;
  }
};
