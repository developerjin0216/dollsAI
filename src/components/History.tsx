import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AnalysisResult } from '../services/gemini';
import {
  EMPTY_PROGRESS,
  Progress,
  clearProgress,
  levelFor,
  loadProgress,
} from '../services/progress';

const STORE_LINK = 'https://play.google.com/store/apps/details?id=com.dollsai.app';

const HISTORY_KEY = 'analysisHistory';
const MAX_HISTORY = 20;

export interface HistoryEntry {
  at: number;
  target: string;
  successRate: number;
  grabPoint: string;
}

export function saveHistory(result: AnalysisResult) {
  if (result.noMachine || !result.bestTarget) return;
  const entry: HistoryEntry = {
    at: Date.now(),
    target: result.bestTarget.name,
    successRate: result.bestTarget.successRate,
    grabPoint: result.bestTarget.grabPoint ?? '',
  };
  AsyncStorage.getItem(HISTORY_KEY)
    .then((raw) => {
      const list: HistoryEntry[] = raw ? JSON.parse(raw) : [];
      const next = [entry, ...list].slice(0, MAX_HISTORY);
      return AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    })
    .catch(() => {});
}

const rateColor = (r: number) => (r >= 70 ? '#00e676' : r >= 40 ? '#ffab00' : '#ff1744');

export default function History() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<HistoryEntry[]>([]);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);

  const load = useCallback(() => {
    AsyncStorage.getItem(HISTORY_KEY)
      .then((raw) => setList(raw ? JSON.parse(raw) : []))
      .catch(() => setList([]));
    loadProgress().then(setProgress);
  }, []);

  useEffect(load, [load]);

  if (!open) {
    return (
      <TouchableOpacity
        style={styles.chip}
        onPress={() => {
          load();
          setOpen(true);
        }}
      >
        <Text style={styles.chipText}>
          내 분석 기록{list.length ? ` ${list.length}` : ''}
          {progress.wins > 0 ? ` · 🏆 ${progress.wins}` : ''}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>내 분석 기록</Text>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {(list.length > 0 || progress.wins + progress.losses > 0) && (
            <TouchableOpacity
              onPress={() => {
                AsyncStorage.removeItem(HISTORY_KEY).catch(() => {});
                clearProgress();
                setList([]);
                setProgress(EMPTY_PROGRESS);
              }}
            >
              <Text style={styles.close}>기록 지우기</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => setOpen(false)}>
            <Text style={styles.close}>닫기</Text>
          </TouchableOpacity>
        </View>
      </View>
      {list.length > 0 && (
        <Text style={styles.stats}>
          총 {list.length}회 분석 · 평균 성공률{' '}
          {Math.round(list.reduce((s, e) => s + e.successRate, 0) / list.length)}% · 최고{' '}
          {Math.max(...list.map((e) => e.successRate))}%
        </Text>
      )}
      <ProgressSection progress={progress} />
      {list.length === 0 ? (
        <Text style={styles.empty}>아직 기록이 없어요. 첫 분석을 해보세요!</Text>
      ) : (
        <ScrollView style={styles.scroll}>
          {list.map((e, i) => (
            <View key={`${e.at}-${i}`} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.target} numberOfLines={1}>
                  {e.target}
                </Text>
                {!!e.grabPoint && (
                  <Text style={styles.grab} numberOfLines={2}>
                    {e.grabPoint}
                  </Text>
                )}
                <Text style={styles.date}>{new Date(e.at).toLocaleString('ko-KR')}</Text>
              </View>
              <Text style={[styles.rate, { color: rateColor(e.successRate) }]}>
                {e.successRate}%
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function ProgressSection({ progress }: { progress: Progress }) {
  const played = progress.wins + progress.losses;
  if (played === 0) {
    return (
      <Text style={styles.progressHint}>
        분석한 인형을 실제로 뽑으면 여기에 컬렉션과 등급이 쌓여요 🏆
      </Text>
    );
  }
  const { current, next, remaining } = levelFor(progress.wins);
  const winRate = Math.round((progress.wins / played) * 100);
  const shareCollection = () => {
    Share.share({
      message: `뽑기 AI로 인형 ${progress.wins}개 뽑았어요! 지금 등급은 「${current.title}」 🏆\n천 원 넣기 전에 성공률부터 확인하세요\n${STORE_LINK}`,
    }).catch(() => {});
  };
  return (
    <View style={styles.progressBox}>
      <Text style={styles.progressTitle}>
        🏆 뽑은 인형 {progress.wins}개 · {current.title}
      </Text>
      <Text style={styles.progressSub}>
        전적 {progress.wins}승 {progress.losses}패 · 승률 {winRate}%
        {next ? ` · 다음 등급 「${next.title}」까지 성공 ${remaining}개` : ' · 최고 등급이에요!'}
      </Text>
      {progress.collection.length > 0 && (
        <View style={styles.collectionRow}>
          {progress.collection.slice(0, 10).map((e, i) => (
            <View key={`${e.at}-${i}`} style={styles.collectionChip}>
              <Text style={styles.collectionChipText} numberOfLines={1}>
                {e.name}
              </Text>
            </View>
          ))}
        </View>
      )}
      {progress.wins > 0 && (
        <TouchableOpacity onPress={shareCollection} style={styles.shareBtn}>
          <Text style={styles.shareBtnText}>내 컬렉션 자랑하기 ›</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(0,230,118,0.5)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 8,
  },
  chipText: { color: '#00e676', fontSize: 13, fontWeight: '600' },
  panel: {
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: 'rgba(10,10,30,0.92)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,230,118,0.35)',
    padding: 14,
    maxHeight: 430,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  close: { color: '#00e676', fontSize: 13, fontWeight: '600' },
  empty: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 10 },
  stats: { color: '#00e676', fontSize: 12, fontWeight: '600', marginTop: 8 },
  progressHint: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 10, lineHeight: 17 },
  progressBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,171,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,171,0,0.35)',
  },
  progressTitle: { color: '#ffab00', fontSize: 14, fontWeight: 'bold' },
  progressSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 4, lineHeight: 17 },
  collectionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  collectionChip: {
    maxWidth: '100%',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  collectionChipText: { color: '#fff', fontSize: 12 },
  shareBtn: { marginTop: 10 },
  shareBtnText: { color: '#00e676', fontSize: 13, fontWeight: 'bold' },
  scroll: { marginTop: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  target: { color: '#fff', fontSize: 14, fontWeight: '600' },
  grab: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  date: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2 },
  rate: { fontSize: 20, fontWeight: 'bold' },
});
