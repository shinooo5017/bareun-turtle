export const CALIBRATION = 5000
export const HEAD_LIMIT = 0.15
export const TORSO_LIMIT = 15
const MIN = 0.65
const sideIndices = { left: [7, 11, 23], right: [8, 12, 24] }

function confidence(point) {
  if (!point || ![point.x, point.y, point.visibility].every(Number.isFinite) ||
      point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return 0
  const presence = point.presence ?? 1
  return Number.isFinite(presence) ? Math.min(point.visibility, presence) : 0
}

export function samplePose(points, ratio, lockedSide) {
  if (!points || !Number.isFinite(ratio) || ratio <= 0) return null
  const score = side => Math.min(...sideIndices[side].map(i => confidence(points[i])))
  const side = lockedSide ?? (score('left') >= score('right') ? 'left' : 'right')
  const certainty = score(side)
  if (certainty < MIN) return null
  const [ear, shoulder, hip] = sideIndices[side].map(i => points[i])
  const torsoHeight = hip.y - shoulder.y
  if (torsoHeight < 0.10 || shoulder.y - ear.y < 0.04) return null
  const torsoOffset = (shoulder.x - hip.x) * ratio
  const length = Math.hypot(torsoHeight, torsoOffset)
  return {
    side, points: [ear, shoulder, hip], certainty,
    head: (ear.x - shoulder.x) * ratio / length,
    torso: Math.atan2(torsoOffset, torsoHeight) * 180 / Math.PI,
  }
}

const quantile = (values, q) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * q)]

export function fitBaseline(samples) {
  if (samples.length < 15 || samples.some(item => item.side !== samples[0].side)) return null
  const heads = samples.map(item => item.head)
  const torsos = samples.map(item => item.torso)
  if (quantile(heads, .9) - quantile(heads, .1) > .12 ||
      quantile(torsos, .9) - quantile(torsos, .1) > 10) return null
  return { side: samples[0].side, head: quantile(heads, .5), torso: quantile(torsos, .5) }
}

export function compare(pose, baseline) {
  if (!pose || !baseline || pose.side !== baseline.side) return null
  const head = pose.head - baseline.head
  const torso = pose.torso - baseline.torso
  return { head, torso, status: Math.abs(head) <= HEAD_LIMIT && Math.abs(torso) <= TORSO_LIMIT ? 'good' : 'bad' }
}
