import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { AnalysisResult, Target } from '../services/gemini';
import { ADMOB_BANNER_ID } from '../constants/Config';
import ShareCard from './ShareCard';
import { rememberAnalysis } from './FeedbackPrompt';

interface Props {
  result: AnalysisResult;
  imageUri: string;
  /** 원본 사진의 가로/세로 비율. 마커 좌표계를 사진과 일치시키는 데 쓴다. */
  imageAspect?: number;
  onClose: () => void;
}

const MARKER_SIZE = 28;
const CLAW_MARKER_SIZE = 32;

const difficultyColor = (d: string) => {
  switch (d) {
    case 'easy':
      return '#00e676';
    case 'medium':
      return '#ffab00';
    case 'hard':
      return '#ff1744';
    default:
      return '#fff';
  }
};

const difficultyLabel = (d: string) => {
  switch (d) {
    case 'easy':
      return '쉬움';
    case 'medium':
      return '보통';
    case 'hard':
      return '어려움';
    default:
      return d;
  }
};

const typeLabel = (t: string) => {
  switch (t) {
    case 'plush':
      return '인형';
    case 'box':
      return '상자';
    case 'figure':
      return '피규어';
    default:
      return '기타';
  }
};

const rateColor = (r: number) =>
  r >= 70 ? '#00e676' : r >= 40 ? '#ffab00' : '#ff1744';

// 프롬프트가 grabDetail을 "1) … 2) … 3) …" 한 문단으로 주므로 단계별 줄로 나눈다. 번호가 없으면 원문 그대로.
function splitSteps(text: string): string[] {
  const parts = text
    .split(/\s*(?=\b[1-9]\)\s?)/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : [text];
}

function TargetMarker({
  target,
  index,
  isBest,
}: {
  target: Target;
  index: number;
  isBest: boolean;
}) {
  const color = isBest ? '#00e676' : difficultyColor(target.difficulty);
  return (
    <View
      style={[
        styles.marker,
        {
          left: `${target.positionX}%`,
          top: `${target.positionY}%`,
          borderColor: color,
          backgroundColor: isBest ? 'rgba(0,230,118,0.3)' : 'rgba(0,0,0,0.5)',
        },
      ]}
    >
      <Text style={[styles.markerText, { color }]}>
        {isBest ? '\u2605' : index + 1}
      </Text>
    </View>
  );
}

function TargetCard({
  target,
  index,
  isBest,
}: {
  target: Target;
  index: number;
  isBest: boolean;
}) {
  const color = isBest ? '#00e676' : difficultyColor(target.difficulty);
  return (
    <View style={[styles.targetCard, isBest && styles.bestTargetCard]}>
      <View style={styles.targetHeader}>
        <View
          style={[
            styles.cardMarker,
            {
              borderColor: color,
              backgroundColor: isBest
                ? 'rgba(0,230,118,0.3)'
                : 'rgba(0,0,0,0.5)',
            },
          ]}
        >
          <Text style={[styles.cardMarkerText, { color }]}>
            {isBest ? '\u2605' : index + 1}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          {isBest && (
            <View style={styles.bestBadge}>
              <Text style={styles.bestBadgeText}>BEST TARGET</Text>
            </View>
          )}
          <Text style={styles.targetName}>{target.name}</Text>
        </View>
      </View>
      <View style={styles.targetMeta}>
        {target.type && (
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>유형</Text>
            <Text style={styles.metaValue}>{typeLabel(target.type)}</Text>
          </View>
        )}
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>위치</Text>
          <Text style={styles.metaValue}>{target.position}</Text>
        </View>
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>크기</Text>
          <Text style={styles.metaValue}>{target.size}</Text>
        </View>
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>난이도</Text>
          <Text
            style={[
              styles.metaValue,
              { color: difficultyColor(target.difficulty) },
            ]}
          >
            {difficultyLabel(target.difficulty)}
          </Text>
        </View>
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>성공률</Text>
          <Text style={[styles.metaValue, { color: rateColor(target.successRate) }]}>
            {target.successRate}%
          </Text>
        </View>
      </View>
      <Text style={styles.targetReason}>{target.reason}</Text>
      <View style={styles.grabPointBox}>
        <Text style={styles.grabPointLabel}>집게 포인트</Text>
        <Text style={styles.grabPointText}>{target.grabPoint}</Text>
      </View>
      {target.grabDetail && (
        <View style={styles.grabDetailBox}>
          <Text style={styles.grabDetailLabel}>상세 공략법</Text>
          {splitSteps(target.grabDetail).map((step, i) => (
            <Text key={i} style={styles.grabDetailText}>
              {step}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export default function AnalysisOverlay({ result, imageUri, imageAspect, onClose }: Props) {
  const [sharing, setSharing] = React.useState(false);
  // 배너를 못 받아오면(no-fill 등) 빈 칸을 남기지 않고 접는다.
  const [bannerFailed, setBannerFailed] = React.useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const confidencePercent = Math.round(result.confidence * 100);
  const best = result.bestTarget;
  const noMachine = !!result.noMachine;

  // 실제로 화면에 보여준 결과만 "다음에 성공 여부 묻기" 대상으로 기록한다.
  React.useEffect(() => {
    rememberAnalysis(result);
  }, [result]);

  // 안드로이드 뒤로가기: 공유 카드가 열려 있으면 그것부터 닫고, 아니면 카메라로 돌아간다.
  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sharing) setSharing(false);
      else onClose();
      return true;
    });
    return () => sub.remove();
  }, [sharing, onClose]);
  const claw = result.claw;
  // 사진 비율이 없으면 4:3으로 가정 (마커가 어긋나지 않도록 contain으로 렌더)
  const aspect = imageAspect && imageAspect > 0 ? imageAspect : 4 / 3;

  // bestTarget이 targets에 중복돼 있으면 정확히 그 항목 하나만 제외한다.
  // (이름/위치 문자열 비교로 걸러내면 표현이 조금 달라질 때 카드가 두 번 그려지거나
  //  이름이 같은 다른 상품이 사라진다.)
  const otherTargets = React.useMemo(() => {
    const b = result.bestTarget;
    let bestIdx = result.targets.indexOf(b);
    if (bestIdx === -1) {
      bestIdx = result.targets.findIndex(
        (t) =>
          t.name === b.name &&
          Math.abs(t.positionX - b.positionX) < 5 &&
          Math.abs(t.positionY - b.positionY) < 5,
      );
    }
    return bestIdx === -1
      ? result.targets
      : result.targets.filter((_, i) => i !== bestIdx);
  }, [result]);

  return (
    <View style={styles.overlay}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>분석 결과</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => setSharing(true)} style={styles.shareBtn}>
            <Text style={styles.shareBtnText}>공유</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>X</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
        {/* 요약 — 사진이 첫 화면을 거의 다 차지하므로 가장 중요한 정보를 사진 위에 둔다 */}
        {noMachine ? (
          <View style={styles.noMachineBox}>
            <Text style={styles.noMachineTitle}>인형뽑기 기계를 찾지 못했어요</Text>
            <Text style={styles.noMachineDesc}>
              집게와 상품, 출구(투입구)가 함께 보이도록 기계 정면에서 다시 찍어주세요.
            </Text>
          </View>
        ) : (
          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryStar}>{'★'}</Text>
              <Text style={styles.summaryName} numberOfLines={1}>
                {best.name}
              </Text>
              <Text style={[styles.summaryRate, { color: rateColor(best.successRate) }]}>
                {best.successRate}%
              </Text>
            </View>
            {!!best.grabPoint && (
              <Text style={styles.summaryGrab} numberOfLines={2}>
                집게 포인트 · {best.grabPoint}
              </Text>
            )}
            <Text style={[styles.verdict, { color: rateColor(best.successRate) }]}>
              {best.successRate >= 70
                ? '판정 · 도전할 만해요'
                : best.successRate >= 40
                  ? '판정 · 신중하게, 위치부터 다듬어요'
                  : '판정 · 거르는 게 나아요, 천 원 아끼세요'}
              {best.successRate > 0
                ? ` · 평균 ${Math.max(1, Math.round(100 / best.successRate))}번 시도 예상`
                : ''}
            </Text>
          </View>
        )}

        {/* Image with markers */}
        <View style={[styles.imageContainer, { aspectRatio: aspect }]}>
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            resizeMode="contain"
          />
          {/* 기계 미검출이면 마커 좌표가 의미 없으므로 그리지 않는다 */}
          {!noMachine && claw && (
            <View
              style={[
                styles.clawMarker,
                {
                  left: `${claw.positionX ?? 50}%`,
                  top: `${claw.positionY ?? 20}%`,
                },
              ]}
            >
              <Text style={styles.clawMarkerText}>{'\u2B07'}</Text>
            </View>
          )}
          {!noMachine && (
            <>
              {/* Best target marker */}
              <TargetMarker target={result.bestTarget} index={0} isBest />
              {/* Other target markers */}
              {otherTargets.map((target, i) => (
                <TargetMarker key={i} target={target} index={i} isBest={false} />
              ))}
            </>
          )}
        </View>

        {!noMachine && (
          <View style={styles.legend}>
            <Text style={styles.legendItem}>
              <Text style={{ color: '#e040fb' }}>{'⬇'}</Text> 집게 위치
            </Text>
            <Text style={styles.legendItem}>
              <Text style={{ color: '#00e676' }}>{'★'}</Text> 추천 타겟
            </Text>
            {otherTargets.length > 0 && <Text style={styles.legendItem}>1·2·3 기타 후보</Text>}
          </View>
        )}

        {/* Claw Info */}
        {claw && (
          <View style={styles.clawBox}>
            <Text style={styles.sectionTitle}>집게 분석</Text>
            <View style={styles.clawMeta}>
              <View style={styles.clawMetaItem}>
                <Text style={styles.metaLabel}>크기</Text>
                <Text style={styles.clawMetaValue}>{claw.size}</Text>
              </View>
              <View style={styles.clawMetaItem}>
                <Text style={styles.metaLabel}>파지력</Text>
                <Text style={styles.clawMetaValue}>{claw.strength}</Text>
              </View>
              <View style={styles.clawMetaItem}>
                <Text style={styles.metaLabel}>벌림 폭</Text>
                <Text style={styles.clawMetaValue}>{claw.openWidth}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Confidence */}
        {!noMachine && (
          <View style={styles.confidenceBar}>
            <Text style={styles.confidenceLabel}>성공 확률</Text>
            <View style={styles.confidenceTrack}>
              <View
                style={[
                  styles.confidenceFill,
                  {
                    width: `${confidencePercent}%`,
                    backgroundColor:
                      confidencePercent >= 70
                        ? '#00e676'
                        : confidencePercent >= 40
                          ? '#ffab00'
                          : '#ff1744',
                  },
                ]}
              />
            </View>
            <Text style={styles.confidenceText}>{confidencePercent}%</Text>
          </View>
        )}

        {/* Best Target */}
        <TargetCard target={result.bestTarget} index={0} isBest />

        {/* Strategy */}
        <View style={styles.strategyBox}>
          <Text style={styles.sectionTitle}>공략 전략</Text>
          <Text style={styles.strategyText}>{result.strategy}</Text>
        </View>

        {/* 배너 광고 — AdMob 정책: 버튼과 떨어진 콘텐츠 사이에 두고 "광고"로 구분한다.
            결과 화면은 머무는 시간이 길어 분석 용량을 쓰지 않고 노출을 얻는다. */}
        {!bannerFailed && (
          <View style={styles.adBox}>
            <Text style={styles.adLabel}>광고</Text>
            <BannerAd
              unitId={ADMOB_BANNER_ID}
              size={BannerAdSize.INLINE_ADAPTIVE_BANNER}
              width={Math.floor(windowWidth - 32)}
              maxHeight={250}
              onAdFailedToLoad={() => setBannerFailed(true)}
            />
          </View>
        )}

        {/* Tips */}
        {result.tips && result.tips.length > 0 && (
          <View style={styles.tipsBox}>
            <Text style={styles.sectionTitle}>꿀팁</Text>
            {result.tips.map((tip, i) => (
              <View key={i} style={styles.tipRow}>
                <Text style={styles.tipBullet}>*</Text>
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Other Targets */}
        {otherTargets.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: 16 }]}>
              기타 타겟 ({otherTargets.length}개)
            </Text>
            {otherTargets.map((target, i) => (
              <TargetCard key={i} target={target} index={i} isBest={false} />
            ))}
          </>
        )}

        <TouchableOpacity style={styles.retakeBtn} onPress={onClose}>
          <Text style={styles.retakeBtnText}>다시 찍기</Text>
        </TouchableOpacity>

        {result.apiSource && (
          <Text style={styles.apiSource}>Powered by {result.apiSource}</Text>
        )}

        {/* 안전 영역 인셋을 모르므로(edge-to-edge) 내비게이션 바에 가리지 않도록 넉넉히 비운다 */}
        <View style={{ height: 80 }} />
      </ScrollView>

      {sharing && (
        <ShareCard
          result={result}
          imageUri={imageUri}
          imageAspect={imageAspect}
          otherTargets={otherTargets}
          onClose={() => setSharing(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0a0a1e',
    paddingTop: Platform.OS === 'ios' ? 50 : 38,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shareBtn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#00e676',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareBtnText: {
    color: '#000',
    fontSize: 14,
    fontWeight: 'bold',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollArea: {
    flex: 1,
    paddingHorizontal: 16,
  },
  // Image + markers
  imageContainer: {
    width: '100%',
    // height는 aspectRatio(원본 사진 비율)로 결정된다 — 마커 %좌표가 사진과 정확히 일치해야 한다.
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    backgroundColor: '#000',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  marker: {
    position: 'absolute',
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    borderRadius: MARKER_SIZE / 2,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -MARKER_SIZE / 2,
    marginTop: -MARKER_SIZE / 2,
  },
  markerText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  clawMarker: {
    position: 'absolute',
    width: CLAW_MARKER_SIZE,
    height: CLAW_MARKER_SIZE,
    borderRadius: CLAW_MARKER_SIZE / 2,
    borderWidth: 2.5,
    borderColor: '#e040fb',
    backgroundColor: 'rgba(224,64,251,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -CLAW_MARKER_SIZE / 2,
    marginTop: -CLAW_MARKER_SIZE / 2,
  },
  clawMarkerText: {
    fontSize: 16,
    color: '#e040fb',
  },
  // Claw info
  clawBox: {
    backgroundColor: 'rgba(224,64,251,0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#e040fb',
  },
  clawMeta: {
    flexDirection: 'row',
    gap: 16,
  },
  clawMetaItem: {
    flex: 1,
  },
  clawMetaValue: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  // Confidence
  confidenceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  confidenceLabel: {
    color: '#aaa',
    fontSize: 13,
  },
  confidenceTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 4,
  },
  confidenceText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    minWidth: 42,
    textAlign: 'right',
  },
  // Target cards
  targetCard: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  bestTargetCard: {
    borderColor: '#00e676',
    borderWidth: 2,
    backgroundColor: 'rgba(0, 230, 118, 0.08)',
  },
  targetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  cardMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMarkerText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  bestBadge: {
    backgroundColor: '#00e676',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 4,
  },
  bestBadgeText: {
    color: '#000',
    fontSize: 11,
    fontWeight: 'bold',
  },
  targetName: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  targetMeta: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  metaItem: {
    alignItems: 'center',
  },
  metaLabel: {
    color: '#888',
    fontSize: 11,
    marginBottom: 2,
  },
  metaValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  targetReason: {
    color: '#ccc',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  grabPointBox: {
    backgroundColor: 'rgba(255,171,0,0.12)',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#ffab00',
    marginBottom: 8,
  },
  grabPointLabel: {
    color: '#ffab00',
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  grabPointText: {
    color: '#fff',
    fontSize: 13,
    lineHeight: 19,
  },
  grabDetailBox: {
    backgroundColor: 'rgba(41,121,255,0.1)',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#2979ff',
  },
  grabDetailLabel: {
    color: '#2979ff',
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  grabDetailText: {
    color: '#ddd',
    fontSize: 13,
    lineHeight: 20,
  },
  // Strategy
  strategyBox: {
    backgroundColor: 'rgba(41, 121, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#2979ff',
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  strategyText: {
    color: '#ddd',
    fontSize: 14,
    lineHeight: 22,
  },
  // Tips
  tipsBox: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  tipRow: {
    flexDirection: 'row',
    marginBottom: 6,
    gap: 8,
  },
  tipBullet: {
    color: '#ffab00',
    fontSize: 14,
    fontWeight: 'bold',
  },
  tipText: {
    color: '#ccc',
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
  },
  apiSource: {
    color: '#555',
    fontSize: 11,
    textAlign: 'center' as const,
    marginTop: 16,
  },
  // Summary
  summary: {
    backgroundColor: 'rgba(0,230,118,0.1)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#00e676',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryStar: {
    color: '#00e676',
    fontSize: 18,
  },
  summaryName: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  summaryRate: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  summaryGrab: {
    color: '#ffcc80',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  verdict: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 8,
  },
  noMachineBox: {
    backgroundColor: 'rgba(255,171,0,0.12)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#ffab00',
  },
  noMachineTitle: {
    color: '#ffab00',
    fontSize: 16,
    fontWeight: 'bold',
  },
  noMachineDesc: {
    color: '#ddd',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  // Legend
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: -8,
    marginBottom: 14,
  },
  legendItem: {
    color: '#999',
    fontSize: 12,
  },
  // Banner ad
  adBox: {
    alignItems: 'center',
    marginVertical: 12,
  },
  adLabel: {
    alignSelf: 'flex-start',
    color: '#777',
    fontSize: 11,
    marginBottom: 4,
  },
  // Retake
  retakeBtn: {
    marginTop: 20,
    backgroundColor: '#00e676',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  retakeBtnText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
