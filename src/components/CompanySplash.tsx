import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/*
 * 앱 시작 스플래시 — 회사(슬기로운 사업) 로고가 화면 가운데서 돌며 커지고, 세 고리가 선으로 그려진 뒤 색이 채워진다.
 * 모든 서비스 공통 연출. 끝나면(그리고 웹이 준비되면) 흰 판이 걷히고 웹 로딩 스플래시가 이어진다.
 *   ready: 웹이 첫 화면을 그렸는지(webSplashReady). 그 전에는 로고를 다 그려도 기다린다.
 */

const AnimatedPath = Animated.createAnimatedComponent(Path);

// 로고 세 고리(viewBox 0 0 310 310) — len 은 각 고리 둘레(브라우저 getTotalLength 로 잰 값)
const RINGS = [
  { d: 'M27.5645 151.109C-6.53035 117.026 -6.53019 61.7665 27.5645 27.6831L31.1846 24.064C63.2801 -8.01998 115.317 -8.02148 147.414 24.0611L135.392 36.0806L123.369 48.0992C104.553 29.2913 74.0462 29.2923 55.2305 48.1011L51.6104 51.7203C30.7957 72.5282 30.7956 106.264 51.6104 127.072L147.415 222.841L123.369 246.878L27.5645 151.109Z', len: 775 },
  { d: 'M151.162 282.041C117.067 316.124 61.7869 316.124 27.6914 282.041L24.0723 278.422C-8.02317 246.338 -8.02455 194.32 24.0693 162.235L36.0928 174.252L48.1162 186.271C29.3016 205.081 29.3025 235.576 48.1182 254.385L51.7373 258.003C72.5526 278.811 106.301 278.811 127.116 258.003L180.582 204.558L105.481 129.485L87.1885 147.77L63.1426 123.733L158.945 27.9644C191.058 -5.70447 250.303 -5.7054 282.416 27.9634L286.036 31.5816C311.828 56.5891 317.585 99.0567 299.489 130.104C295.823 136.587 291.278 142.535 286.039 147.77C278.023 139.758 270.008 131.745 261.992 123.733C265.099 120.627 267.75 117.151 269.891 113.368C280.459 95.2527 277.137 70.254 261.99 55.6197L258.37 52.0006C238.811 31.4417 202.551 31.4422 182.991 52.0015L129.527 105.447L204.628 180.52L222.92 162.234L246.966 186.271L151.162 282.041Z', len: 1694 },
  { d: 'M278.112 285.936C246.017 318.02 193.98 318.021 161.883 285.938L173.905 273.919L185.929 261.9C204.745 280.708 235.251 280.707 254.066 261.898L257.687 258.28C278.501 237.472 278.501 203.736 257.687 182.928L161.883 87.1587L185.929 63.1216L281.732 158.891C315.827 192.975 315.827 248.234 281.732 282.317L278.112 285.936Z', len: 775 }
];

const DRAW_MS = 1150;
const FILL_MS = 380;
const MIN_HOLD_MS = 250;

type Props = { ready: boolean; onDone: () => void };

export default function CompanySplash({ ready, onDone }: Props) {
  const draw = useRef(new Animated.Value(0)).current; // 0 → 1 : 선 그리기 + 회전
  const fill = useRef(new Animated.Value(0)).current; // 0 → 1 : 색 채우기
  const fade = useRef(new Animated.Value(1)).current; // 1 → 0 : 판 걷기
  const drawn = useRef(false);
  const leaving = useRef(false);
  const readyRef = useRef(ready);
  readyRef.current = ready;

  const leave = () => {
    if (leaving.current || !drawn.current || !readyRef.current) return;
    leaving.current = true;
    Animated.timing(fade, { toValue: 0, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone());
  };

  useEffect(() => {
    Animated.sequence([
      Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: Easing.bezier(0.45, 0, 0.25, 1), useNativeDriver: false }),
      Animated.timing(fill, { toValue: 1, duration: FILL_MS, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.delay(MIN_HOLD_MS),
    ]).start(() => { drawn.current = true; leave(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (ready) leave(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const rotate = draw.interpolate({ inputRange: [0, 1], outputRange: ['-200deg', '0deg'] });
  const scale = draw.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const strokeWidth = fill.interpolate({ inputRange: [0, 1], outputRange: [6, 0] });

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wrap, { opacity: fade }]}>
      <Animated.View style={{ transform: [{ rotate }, { scale }] }}>
        <Svg width={112} height={112} viewBox="-20 -20 350 350">
          <Defs>
            <LinearGradient id="g" x1="0" y1="309.5" x2="309.5" y2="-0.1" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#0C533E" />
              <Stop offset="1" stopColor="#5FA779" />
            </LinearGradient>
          </Defs>
          {RINGS.map((r, i) => (
            <AnimatedPath
              key={i}
              d={r.d}
              fill="url(#g)"
              fillOpacity={fill}
              stroke="url(#g)"
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
              strokeDasharray={[r.len, r.len]}
              strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [r.len, 0] })}
            />
          ))}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 100 },
});
