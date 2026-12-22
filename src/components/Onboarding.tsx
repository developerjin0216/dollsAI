import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SEEN_KEY = 'onboardingSeenV1';
const STORE_LINK = 'https://play.google.com/store/apps/details?id=com.dollsai.app';

export async function shareApp() {
  try {
    await Share.share({
      message: `천 원 넣기 전에 확인! 인형뽑기 기계 사진 한 장이면 AI가 뽑을 인형과 성공률을 알려주는 뽑기 AI\n${STORE_LINK}`,
    });
  } catch {}
}

export default function Onboarding() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY)
      .then((v) => setVisible(!v))
      .catch(() => {});
  }, []);

  if (!visible) return null;

  const close = () => {
    AsyncStorage.setItem(SEEN_KEY, '1').catch(() => {});
    setVisible(false);
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={styles.title}>뽑기 AI 사용법</Text>
        <Text style={styles.step}>1. 인형뽑기 기계를 정면에서 찍어요{'\n'}집게와 출구가 함께 보이게요.</Text>
        <Text style={styles.step}>2. AI가 추천 타겟과 성공률,{'\n'}집게 포인트를 알려줘요.</Text>
        <Text style={styles.step}>3. 성공률이 낮으면 거르는 것도 공략!{'\n'}결과는 공유해서 친구랑 비교해요.</Text>
        <TouchableOpacity style={styles.btn} onPress={close}>
          <Text style={styles.btnText}>시작하기</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 50,
  },
  card: {
    backgroundColor: '#0a0a1e',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,230,118,0.4)',
    padding: 22,
    width: '100%',
    maxWidth: 380,
  },
  title: { color: '#00e676', fontSize: 20, fontWeight: 'bold', marginBottom: 14 },
  step: { color: '#fff', fontSize: 15, lineHeight: 22, marginBottom: 12 },
  btn: {
    backgroundColor: '#00e676',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  btnText: { color: '#000', fontSize: 16, fontWeight: 'bold' },
});
