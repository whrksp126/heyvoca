// 말로 찾기 — 기기 음성 인식(Android SpeechRecognizer, 네이티브 모듈 HeySpeech)으로 한 번 듣고 글자를 웹에 돌려준다.
// 웹 → { type: 'startSpeech', props: { lang: 'en-US' | 'ko-KR' | 'ja-JP' } } / { type: 'stopSpeech' }
// 앱 → speechStart · speechPartial{text} · speechResult{text, alts} · speechError{code, message} · speechEnd
// 네이티브: Android HeySpeechModule.kt · iOS HeySpeech.swift(권한도 여기서 묻는다). 모듈이 없는 예전 빌드는 old_app 으로 답한다.
import React from 'react';
import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

const Native = NativeModules.HeySpeech as
  | { isAvailable(): Promise<boolean>; start(lang: string): void; stop(): void; cancel(): void }
  | undefined;

let ref: React.RefObject<any> | null = null;
let sub: { remove(): void } | null = null;
const send = (type: string, data: Record<string, unknown> = {}) =>
  ref?.current?.postMessage(JSON.stringify({ type, data }));

type Ev = { kind: string; text?: string; alts?: string[]; code?: string };

function listen() {
  if (sub || !Native) return;
  sub = new NativeEventEmitter(NativeModules.HeySpeech).addListener('heySpeech', (e: Ev) => {
    if (e.kind === 'start') send('speechStart');
    else if (e.kind === 'partial') send('speechPartial', { text: e.text || '' });
    else if (e.kind === 'result') send('speechResult', { text: e.text || '', alts: e.alts || [] });
    else if (e.kind === 'error') send('speechError', { code: e.code || '', message: '' });
    else if (e.kind === 'end') send('speechEnd');
  });
}

export async function startSpeech(webViewRef: React.RefObject<any>, lang: string) {
  ref = webViewRef;
  if (!Native) {
    send('speechError', { code: 'old_app', message: '' });
    return;
  }
  try {
    const ok = Platform.OS === 'android' ? await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO) : PermissionsAndroid.RESULTS.GRANTED;
    if (ok !== PermissionsAndroid.RESULTS.GRANTED) { send('speechError', { code: 'permission', message: '마이크 권한이 필요해요' }); return; }
    if (!(await Native.isAvailable())) { send('speechError', { code: 'unavailable', message: '이 기기에서는 음성 인식을 쓸 수 없어요' }); return; }
    listen();
    Native.start(lang || 'en-US');
  } catch (e: any) {
    send('speechError', { code: 'start', message: e?.message || '음성 인식을 시작하지 못했어요' });
  }
}

export function stopSpeech() {
  try { Native?.stop(); } catch { /* noop */ }
}
