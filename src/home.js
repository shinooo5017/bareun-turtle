import { CALIBRATION, HEAD_LIMIT, TORSO_LIMIT, compare, fitBaseline, samplePose } from './posture.js'
import { GOAL, LOST_NOTICE, MAX_GAP, blankDay, clampAffinity, dayKey, loadSave, newRound, saveState, tick } from './game.js'
import { mountTurtle } from './pixels.js'

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm'
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const $ = id => document.getElementById(id)
const ui = {
  video: $('video'), overlay: $('overlay'), camera: $('camera'), dialog: $('setup-dialog'),
  panel: document.querySelector('.turtle-panel'), checks: [...document.querySelectorAll('.setup-check')],
  dots: [...document.querySelectorAll('.warning-dot')],
}
const data = loadSave()
const updateTurtle = mountTurtle($('turtle-scene'))
let active = null
let audio = null
let desktop = false
let dirty = false

function setStatus(title, detail, kind = '') {
  if ($('status-title').textContent !== title) $('status-title').textContent = title
  if ($('status-detail').textContent !== detail) $('status-detail').textContent = detail
  $('status-box').className = 'status-box' + (kind ? ' ' + kind : '')
}

function redraw(run) {
  const round = run?.round ?? newRound()
  const remaining = Math.ceil((GOAL - round.good) / 1000)
  $('goal-time').textContent = String(Math.floor(remaining / 60)).padStart(2, '0') + ':' + String(remaining % 60).padStart(2, '0')
  $('goal-progress').value = round.good / 1000
  $('goal-label').textContent = run?.paused ? '측정 일시정지' :
    run?.measuring ? (run.latest === 'missing' ? '신체 인식 대기 중' : '기준 자세 유지 중') : '개인 기준 등록 후 시작'
  $('warning-count').textContent = round.warnings + ' / 3'
  ui.dots.forEach((dot, index) => dot.classList.toggle('on', index < round.warnings))
  const mood = run?.latest === 'bad' && run.measuring && !run.paused ? (round.warnings ? 'angry' : 'worried') : ''
  const bond = updateTurtle(data.affinity, mood)
  $('turtle-emotion').textContent = mood === 'angry' ? '화났어요' : mood === 'worried' ? '걱정돼요' : bond.label
  $('affinity-value').textContent = data.affinity
  const remainingText = $('friendship-next')
  if (String(bond.next) !== remainingText.dataset.next) {
    remainingText.dataset.next = String(bond.next)
    const amount = document.createElement('b')
    amount.textContent = bond.next
    remainingText.replaceChildren(...(bond.next ? ['다음 단계까지 친밀도 ', amount] : ['최고 친밀도 달성']))
  }
}

function toggleMetrics(open) {
  $('live-metrics').hidden = !open
  $('show-metrics').hidden = open
  $('show-metrics').setAttribute('aria-expanded', String(open))
  ui.panel.classList.toggle('metrics-collapsed', !open)
  if (open) $('minimize-metrics').focus()
  else $('show-metrics').focus()
}

function updateMetrics(pose, result) {
  $('confidence-value').textContent = pose ? Math.round(pose.certainty * 100) + '%' : '—'
  $('head-value').textContent = result ? (result.head * 100).toFixed(1) + '%' : '—'
  $('torso-value').textContent = result ? result.torso.toFixed(1) + '°' : '—'
  $('head-metric').classList.toggle('over-limit', Boolean(result && Math.abs(result.head) > HEAD_LIMIT))
  $('torso-metric').classList.toggle('over-limit', Boolean(result && Math.abs(result.torso) > TORSO_LIMIT))
  $('metric-state').textContent = result ? (result.status === 'good' ? '기준 범위' : '허용 범위 초과') :
    pose ? '기준 자세 등록 필요' : active?.ready ? '신체 인식 대기' : '카메라 연결 전'
}

function drawOverlay(points = []) {
  const { videoWidth: w, videoHeight: h } = ui.video
  const ctx = ui.overlay.getContext('2d')
  if (w && h && (ui.overlay.width !== w || ui.overlay.height !== h)) {
    ui.overlay.width = w
    ui.overlay.height = h
  }
  ctx.clearRect(0, 0, ui.overlay.width, ui.overlay.height)
  if (!points.length || !w || !h) return
  ctx.lineWidth = Math.max(2, w / 220)
  ctx.strokeStyle = '#a2e7ab'
  ctx.fillStyle = '#eaf8c1'
  ctx.beginPath()
  points.forEach((p, i) => i ? ctx.lineTo(p.x * w, p.y * h) : ctx.moveTo(p.x * w, p.y * h))
  ctx.stroke()
  for (const point of points) {
    ctx.beginPath()
    ctx.arc(point.x * w, point.y * h, Math.max(4, w / 100), 0, Math.PI * 2)
    ctx.fill()
  }
}

function flush() {
  if (!dirty) return
  const saved = saveState(data)
  $('turtle-storage').hidden = saved
  if (saved) dirty = false
}

function notify(title, message) {
  if (desktop && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body: message, icon: './assets/bareun-turtle-shell-pixel-v2.svg', tag: 'bareun-turtle' }) } catch {}
  }
  if ($('sound').checked && audio?.state === 'running') {
    const node = audio.createOscillator()
    const volume = audio.createGain()
    const now = audio.currentTime
    node.frequency.setValueAtTime(520, now)
    node.frequency.setValueAtTime(660, now + .09)
    volume.gain.setValueAtTime(.085, now)
    volume.gain.exponentialRampToValueAtTime(.001, now + .24)
    node.connect(volume).connect(audio.destination)
    node.start(now)
    node.stop(now + .25)
  }
}

async function refreshDevices() {
  try {
    const devices = await navigator.mediaDevices?.enumerateDevices()
    if (!devices) return
    const selected = ui.camera.value
    ui.camera.replaceChildren(new Option('기본 카메라', ''))
    for (const device of devices.filter(item => item.kind === 'videoinput' && item.deviceId)) {
      ui.camera.add(new Option(device.label || '카메라 ' + ui.camera.options.length, device.deviceId))
    }
    if ([...ui.camera.options].some(option => option.value === selected)) ui.camera.value = selected
  } catch {}
}

function resetTracking(run) {
  run.lastAt = null
  run.round.previous = null
  run.round.bad = 0
  run.missingSince = null
  run.lostNotified = false
}

function disconnect(reason = '') {
  const run = active
  active = null
  if (run) {
    clearInterval(run.timer)
    run.stream?.getTracks().forEach(track => track.stop())
    run.detector?.close()
  }
  if (ui.dialog.open) ui.dialog.close()
  ui.video.srcObject = null
  ui.camera.disabled = false
  $('connect').disabled = false
  $('stop').disabled = true
  $('calibrate').disabled = true
  $('pause').disabled = true
  $('pause').textContent = '일시정지'
  $('open-setup').hidden = true
  $('cancel-calibration').hidden = true
  $('progress').value = 0
  $('placeholder').hidden = false
  $('live-tag').hidden = true
  $('camera-status').textContent = '카메라 꺼짐'
  $('background-state').textContent = '카메라 연결 후 측정 가능'
  drawOverlay()
  updateMetrics(null, null)
  redraw(null)
  setStatus(reason || '카메라 연결부터 시작해요',
    reason ? '카메라 연결과 브라우저 권한을 확인한 뒤 다시 시도하세요.' : '영상은 앱 서버에 업로드하거나 저장하지 않아요.',
    reason ? 'error' : '')
  flush()
}

async function connect() {
  if (active) return
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus('카메라를 열 수 없는 주소예요', 'localhost 또는 HTTPS에서 카메라를 연결해 주세요.', 'error')
    return
  }
  const run = { round: newRound(), lastFrame: -1, lastAt: null, lastSave: 0 }
  const deviceId = ui.camera.value
  active = run
  $('connect').disabled = true
  $('stop').disabled = false
  ui.camera.disabled = true
  $('camera-status').textContent = '카메라 연결 중'
  setStatus('카메라 권한을 허용해주세요', '옆 대각선에서 귀·어깨·골반이 보이도록 조정해요.')
  let loadingModel = false
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { width: { ideal: 640 }, height: { ideal: 480 }, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) },
    })
    if (active !== run) { stream.getTracks().forEach(track => track.stop()); return }
    run.stream = stream
    stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
      if (active === run) disconnect('카메라 연결이 끊겼어요')
    }))
    ui.video.srcObject = stream
    await ui.video.play()
    if (active !== run) return
    $('placeholder').hidden = true
    $('live-tag').hidden = false
    refreshDevices()
    loadingModel = true
    setStatus('자세 인식 모델을 불러오는 중이에요', '첫 연결은 인터넷 연결이 필요해요.')
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
    if (active !== run) return
    const files = await FilesetResolver.forVisionTasks(WASM)
    if (active !== run) return
    const detector = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL }, runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: .6, minPosePresenceConfidence: .6, minTrackingConfidence: .6,
    })
    if (active !== run) { detector.close(); return }
    run.detector = detector
    run.ready = true
    run.lastFresh = performance.now()
    $('camera-status').textContent = '카메라 연결됨'
    $('calibrate').disabled = false
    setStatus('개인 기준을 등록해주세요', '편안하게 앉은 자세를 5초 동안 유지해요.')
    run.timer = setInterval(() => frame(run), 95)
  } catch (error) {
    if (active !== run) return
    const message = loadingModel ? '자세 인식 모델을 불러오지 못했어요' : {
      NotAllowedError: '카메라 권한을 허용해주세요',
      NotFoundError: '사용할 수 있는 카메라가 없어요',
      OverconstrainedError: '선택한 카메라가 연결되어 있지 않아요',
      NotReadableError: '다른 앱이 카메라를 사용 중인지 확인해주세요',
    }[error.name] ?? '카메라를 연결하지 못했어요'
    disconnect(message)
  }
}

function calibrationStart() {
  const run = active
  if (!run?.ready) return
  if (ui.dialog.open) ui.dialog.close()
  run.measuring = false
  run.paused = false
  run.baseline = null
  run.candidate = null
  run.round = newRound()
  run.calibration = { started: performance.now(), first: null, samples: [], side: null }
  resetTracking(run)
  $('pause').disabled = true
  $('pause').textContent = '일시정지'
  $('calibrate').disabled = true
  $('cancel-calibration').hidden = false
  $('open-setup').hidden = true
  $('progress').value = 0
  setStatus('개인 기준 등록 중', '귀·어깨·골반이 잘 보이는 상태에서 편안하게 앉아주세요.')
  redraw(run)
}

function endCalibration(run, message) {
  run.calibration = null
  $('cancel-calibration').hidden = true
  $('calibrate').disabled = false
  $('progress').value = run.candidate ? 5 : 0
  if (message) setStatus(message, '카메라를 조정하고 기준 자세를 다시 등록할 수 있어요.')
}

function sampleForCalibration(run, pose, now, elapsed) {
  const cal = run.calibration
  if (now - cal.started > 18_000) {
    endCalibration(run, '5초 동안 안정적으로 인식되지 않았어요')
    return
  }
  if (!pose || elapsed > MAX_GAP) {
    cal.first = null
    cal.side = null
    cal.samples = []
    $('progress').value = 0
    return
  }
  cal.first ??= now
  cal.side ??= pose.side
  cal.samples.push(pose)
  $('progress').value = (now - cal.first) / 1000
  if (now - cal.first < CALIBRATION) return
  run.candidate = fitBaseline(cal.samples)
  if (!run.candidate) {
    endCalibration(run, '기준 자세가 크게 움직였어요')
    return
  }
  endCalibration(run)
  setStatus('기준 자세를 수집했어요', '체크리스트에서 지금 자세가 편안한지 확인해주세요.')
  $('open-setup').hidden = false
  $('open-setup').disabled = false
  openChecklist()
}

function openChecklist() {
  if (!active?.candidate) return
  ui.checks.forEach(check => { check.checked = false })
  $('final-register').disabled = true
  ui.dialog.showModal()
}

function track(run, status, elapsed, now) {
  run.latest = status
  if (status === 'missing') {
    run.missingSince ??= now
    if (!run.lostNotified && now - run.missingSince >= LOST_NOTICE) {
      run.lostNotified = true
      notify('신체가 화면에서 보이지 않아요', '귀·어깨·골반이 다시 보이면 측정이 이어져요.')
    }
  } else {
    run.missingSince = null
    run.lostNotified = false
  }
  const result = tick(run.round, status, elapsed)
  if (result.credited || result.recovered || result.warning || result.goal) {
    const key = dayKey()
    const row = data.days[key] ??= blankDay()
    if (run.sessionDay !== key && result.credited) {
      row.sessions += 1
      run.sessionDay = key
    }
    row.total += result.credited
    if (status === 'bad') row.bad += result.credited
    if (result.recovered) row.recoveries += 1
    if (result.warning) row.warnings += 1
    if (result.goal) row.goals += 1
    const updated = clampAffinity(data.affinity + result.points)
    if (updated > data.affinity) row.plus += 1
    if (updated < data.affinity) row.minus += 1
    data.affinity = row.affinity = updated
    dirty = true
  }
  if (result.warning) {
    const message = result.points < 0 ? '세 번째 경고예요. 친밀도 −1, 새 회차를 시작해요.' :
      '기준 자세를 30초 연속 벗어났어요. 10분 목표를 다시 시작해요.'
    $('game-feedback').textContent = message
    notify('거북이 자세 알림', message)
  } else if (result.goal) {
    $('game-feedback').textContent = result.points ? '경고 없이 10분 성공! 친밀도 +1' : '교정 회차를 완료했어요. 다음 회차에 다시 도전해요.'
  }
  if (now - run.lastSave >= 1000) { run.lastSave = now; flush() }
  redraw(run)
}

function frame(run) {
  if (active !== run) return
  const now = performance.now()
  const previous = run.lastAt
  const elapsed = previous == null ? 0 : now - previous
  const hasFrame = ui.video.readyState >= 2 && ui.video.videoHeight && ui.video.currentTime !== run.lastFrame
  if (!hasFrame && now - run.lastFresh <= MAX_GAP) return
  run.lastAt = now
  let pose = null
  if (hasFrame) {
    run.lastFrame = ui.video.currentTime
    run.lastFresh = now
    try {
      const detection = run.detector.detectForVideo(ui.video, now)
      if (performance.now() - now <= MAX_GAP) pose = samplePose(detection.landmarks[0],
        ui.video.videoWidth / ui.video.videoHeight, run.baseline?.side ?? run.calibration?.side)
    } catch {
      disconnect('자세 인식이 중단됐어요')
      return
    }
  }
  drawOverlay(pose?.points)
  const result = compare(pose, run.baseline)
  updateMetrics(pose, result)
  if (run.calibration) { sampleForCalibration(run, pose, now, elapsed); return }
  if (!run.measuring || run.paused) return
  const status = result?.status ?? 'missing'
  if (status === 'good') setStatus('기준 자세를 유지하고 있어요', '편안한 상태로 거북이와 함께 시간을 보내요.', 'success')
  if (status === 'bad') setStatus('자세가 기준에서 벗어났어요', '편안하게 몸을 다시 지지해 보세요.', 'warning')
  if (status === 'missing') setStatus('신체 인식을 기다리고 있어요', '귀·어깨·골반이 보이는지 확인해 주세요.')
  track(run, status, elapsed, now)
}

$('connect').addEventListener('click', connect)
$('stop').addEventListener('click', () => disconnect())
$('refresh-cameras').addEventListener('click', refreshDevices)
$('calibrate').addEventListener('click', calibrationStart)
$('cancel-calibration').addEventListener('click', () => { if (active) endCalibration(active, '기준 등록을 취소했어요') })
$('open-setup').addEventListener('click', openChecklist)
$('show-metrics').addEventListener('click', () => toggleMetrics(true))
$('minimize-metrics').addEventListener('click', () => toggleMetrics(false))
$('close-setup').addEventListener('click', () => ui.dialog.close())
$('recalibrate-setup').addEventListener('click', calibrationStart)
$('mirror').addEventListener('change', event => {
  for (const element of [ui.video, ui.overlay]) element.style.transform = event.target.checked ? 'scaleX(-1)' : ''
})
for (const check of ui.checks) check.addEventListener('change', () => {
  $('final-register').disabled = ui.checks.some(item => !item.checked)
})
$('final-register').addEventListener('click', () => {
  const run = active
  if (!run?.candidate || ui.checks.some(item => !item.checked)) return
  run.baseline = run.candidate
  run.measuring = true
  run.sessionDay = null
  run.latest = 'missing'
  resetTracking(run)
  ui.dialog.close()
  $('open-setup').hidden = true
  $('pause').disabled = false
  $('background-state').textContent = '카메라와 기준 자세로 측정 중'
  redraw(run)
})
$('pause').addEventListener('click', () => {
  const run = active
  if (!run?.measuring) return
  run.paused = !run.paused
  resetTracking(run)
  $('pause').textContent = run.paused ? '다시 시작' : '일시정지'
  $('background-state').textContent = run.paused ? '측정 일시정지' : '카메라와 기준 자세로 측정 중'
  if (run.paused) setStatus('측정을 잠시 멈췄어요', '준비되면 다시 시작을 눌러주세요.')
  flush()
  redraw(run)
})
$('sound').addEventListener('change', async event => {
  if (!event.target.checked) return
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    audio ??= new AudioContext()
    await audio.resume()
  } catch { event.target.checked = false }
})
$('desktop-toggle').addEventListener('click', async () => {
  const status = $('desktop-alert-status')
  if (!('Notification' in window) || !window.isSecureContext) {
    status.textContent = '이 브라우저에서는 데스크톱 알림을 지원하지 않아요.'
    return
  }
  try {
    desktop = !desktop && (Notification.permission === 'granted' || await Notification.requestPermission() === 'granted')
  } catch { desktop = false }
  $('desktop-toggle').setAttribute('aria-pressed', String(desktop))
  status.textContent = desktop ? '데스크톱 알림을 켰어요.' :
    Notification.permission === 'denied' ? '브라우저 설정에서 알림 권한을 확인해주세요.' : '데스크톱 알림이 꺼져 있어요.'
})
navigator.mediaDevices?.addEventListener('devicechange', refreshDevices)
document.addEventListener('visibilitychange', () => {
  if (active) resetTracking(active)
  if (document.hidden) flush()
})
window.addEventListener('pagehide', () => disconnect())
refreshDevices()
redraw(null)
