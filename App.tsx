import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { hydrateStorage } from './src/dom/storage';
import { hydrateToken } from './src/webutils/common';

/** 저장된 설정·토큰을 먼저 메모리에 올린 뒤 화면 코드를 부른다(화면 코드는 불러오는 순간 저장값을 바로 읽는다). */
export default function App() {
  const [Root, setRoot] = useState<React.ComponentType | null>(null);
  useEffect(() => {
    Promise.all([hydrateStorage(), hydrateToken()]).finally(() => setRoot(() => require('./src/app/Root').default));
  }, []);
  return (
    <SafeAreaProvider>
      <View style={styles.fill}>{Root ? <Root /> : null}</View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: '#FBF6EE' } });
