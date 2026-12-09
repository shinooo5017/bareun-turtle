export const GOAL = 600_000
export const WARNING = 30_000
export const LOST_NOTICE = 10_000
export const MAX_GAP = 420
export const KEY = 'bareun-turtle:submission:v1'
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })

export const dayKey = (date = new Date()) => dateFormatter.format(date)
export const newRound = () => ({ good: 0, bad: 0, warnings: 0, previous: null })
export const blankDay = () => ({ total: 0, bad: 0, warnings: 0, recoveries: 0, sessions: 0, goals: 0, plus: 0, minus: 0 })

export function tick(round, status, elapsed) {
  const result = { warning: false, recovered: false, goal: false, points: 0, credited: 0 }
  const previous = round.previous
  if (status !== 'bad') round.bad = 0
  round.previous = status
  if (status === 'missing' || previous !== status || elapsed <= 0 || elapsed > MAX_GAP) {
    if (status === 'bad') round.bad = 0
    result.recovered = status === 'good' && previous === 'bad'
    return result
  }
  result.credited = elapsed
  if (status === 'good') {
    round.good += elapsed
    if (round.good >= GOAL) {
      result.goal = true
      result.points = round.warnings === 0 ? 1 : 0
      Object.assign(round, newRound())
    }
  } else {
    round.bad += elapsed
    if (round.bad >= WARNING) {
      round.bad = 0
      round.good = 0
      round.warnings += 1
      result.warning = true
      if (round.warnings === 3) {
        result.points = -1
        Object.assign(round, newRound())
      }
    }
  }
  return result
}

const TIERS = [
  [0, 'rage', '극대노', '극대노', 'storm', '번개가 치는 바다', '친밀도 0–29 · 거북이가 많이 속상해해요. 붉어진 얼굴과 폭풍우가 마음을 보여줘요. 편안한 기준 자세로 돌아와 다시 친해져요.'],
  [30, 'angry', '화남', '화났어요', 'rain', '비바람이 부는 바다', '친밀도 30–39 · 관심이 필요한 거북이예요. 화난 표정과 비바람이 보여요. 작은 자세 습관부터 함께 되찾아봐요.'],
  [40, 'sad', '서운함', '서운해요', 'cloudy', '구름이 가득한 바다', '친밀도 40–45 · 거북이가 조금 서운해해요. 풀이 죽은 표정 위로 구름이 가득해요. 다음 단계는 친밀도 46부터예요.'],
  [46, 'happy', '함께하는 친구', '기분 좋아요', 'partlyCloudy', '구름에 살짝 가린 햇살', '친밀도 46–59 · 함께하는 기본 친구예요. 환한 미소와 구름 사이 햇살을 만날 수 있어요. 처음 시작하는 50점도 이 단계예요.'],
  [60, 'fond', '다정한 친구', '반가워요', 'mostlyClear', '구름이 적은 바다', '친밀도 60–79 · 함께하는 시간이 즐거운 친구예요. 거북이가 반갑게 손을 흔들고 하늘의 구름도 줄어들어요.'],
  [80, 'loving', '아끼는 단짝', '사랑해요', 'sun', '구름 없는 따뜻한 햇살', '친밀도 80–99 · 서로 아끼는 단짝이에요. 하트 눈과 맑고 잔잔한 바다가 반겨줘요. 100점이면 마지막 단계에 도달해요.'],
  [100, 'royal', '평생 단짝', '최고의 단짝', 'sun', '구름 없는 따뜻한 햇살', '친밀도 100 · 평생 함께할 단짝이에요. 반짝이는 눈과 황금 왕관, 구름 없는 햇살이 함께해요. 최고 친밀도는 100으로 유지돼요.'],
]

export const clampAffinity = score => Math.min(100, Math.max(0, Number.isFinite(score) ? Math.round(score) : 50))
export function tier(score) {
  score = clampAffinity(score)
  const index = TIERS.findLastIndex(row => row[0] <= score)
  const [, emotion, name, label, weather, badge, description] = TIERS[index]
  return { index, emotion, name, label, weather, badge, description, next: TIERS[index + 1]?.[0] - score || 0 }
}

export function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY))
    if (data?.version === 1 && data.days && typeof data.days === 'object' && !Array.isArray(data.days)) {
      const days = {}
      for (const [date, row] of Object.entries(data.days)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !row) continue
        days[date] = Object.fromEntries(Object.keys(blankDay()).map(key =>
          [key, Number.isFinite(row[key]) && row[key] >= 0 ? row[key] : 0]))
        days[date].affinity = clampAffinity(row.affinity)
      }
      return { version: 1, affinity: clampAffinity(data.affinity), days }
    }
  } catch {}
  return { version: 1, affinity: 50, days: {} }
}

export function saveState(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true } catch { return false }
}
