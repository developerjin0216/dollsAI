import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const TIPS = [
  '출구(투입구)와 가까운 인형이 유리해요. 멀리 있는 인형은 옮기는 동안 떨어지기 쉬워요.',
  '벽에 붙은 인형은 먼저 벽에서 떼어내는 게 순서예요. 바로 잡으면 집게가 미끄러져요.',
  '인형이 서로 겹쳐 있으면 위에 있는 것부터 노리세요. 아래쪽은 집게가 들어가기 어려워요.',
  '집게보다 큰 인형은 정통 파지보다 후킹이나 굴리기가 나을 때가 많아요.',
  '성공률이 낮게 나오면 과감히 거르는 것도 공략이에요. 천 원 아끼는 게 이기는 거예요.',
  '사진은 기계 정면에서, 집게와 출구가 함께 보이게 찍으면 분석이 정확해져요.',
  '머리가 큰 인형은 몸통보다 목덜미 쪽을 잡는 게 안정적일 때가 많아요.',
];

export default function DailyTip() {
  const dayIndex = Math.floor(Date.now() / 86400000) % TIPS.length;
  const [index, setIndex] = useState(dayIndex);
  return (
    <TouchableOpacity
      style={styles.box}
      onPress={() => setIndex((i) => (i + 1) % TIPS.length)}
      activeOpacity={0.8}
    >
      <Text style={styles.label}>오늘의 뽑기 팁 · 눌러서 다음 팁</Text>
      <Text style={styles.tip}>{TIPS[index]}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,171,0,0.45)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  label: { color: '#ffab00', fontSize: 11, fontWeight: 'bold', marginBottom: 4 },
  tip: { color: '#fff', fontSize: 13, lineHeight: 19 },
});
