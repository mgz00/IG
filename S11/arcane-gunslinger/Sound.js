// Efectos sintetizados. El navegador activa el audio tras un gesto del jugador.
let audioContext;
let shotNoise;
let soundEnabled = true;
const lastSound = {};
const cues = {
  hit: ["sine", 480, 210, 0.09, 0.08],
  weak: ["triangle", 900, 600, 0.12, 0.07],
  shield: ["triangle", 190, 275, 0.12, 0.07],
  break: ["sawtooth", 210, 58, 0.25, 0.06],
  warning: ["sine", 270, 520, 0.27, 0.065],
  enemy: ["triangle", 150, 81, 0.20, 0.07],
  hurt: ["sawtooth", 167, 47, 0.27, 0.11],
  reload: ["triangle", 380, 100, 0.11, 0.085],
  loaded: ["triangle", 510, 210, 0.10, 0.085],
  chronos: ["sine", 660, 220, 0.42, 0.09],
  frost: ["triangle", 1720, 960, 0.32, 0.05],
  nexus: ["sine", 170, 590, 0.38, 0.10],
  phase2: ["triangle", 123, 61, 0.65, 0.14],
  phase3: ["sawtooth", 55, 116, 0.78, 0.085],
  split: ["sine", 690, 1040, 0.12, 0.06],
  page: ["triangle", 510, 420, 0.055, 0.035],
  won: ["triangle", 380, 760, 0.52, 0.08],
  lost: ["triangle", 205, 55, 0.58, 0.08]
};

function enableAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || !soundEnabled) return;
  if (!audioContext) {
    audioContext = new Audio();
    const length = Math.floor(audioContext.sampleRate * 0.28);
    shotNoise = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const samples = shotNoise.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  }
  if (audioContext.state === "suspended") audioContext.resume().catch(function () {});
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  const button = document.getElementById("sound");
  button.textContent = soundEnabled ? "Sonido activado" : "Sonido desactivado";
  button.setAttribute("aria-pressed", soundEnabled);
  if (soundEnabled) enableAudio();
}

function playSound(name) {
  if (!soundEnabled || !audioContext || audioContext.state !== "running") return;
  const now = audioContext.currentTime;
  if (now - (lastSound[name] ?? -1) < 0.05) return;
  lastSound[name] = now;
  if (name === "shot") {
    revolverSound(now);
    return;
  }
  if (name === "empty") {
    dryClick(now);
    return;
  }
  tone(cues[name], now);
  if (name === "frost") tone(["sine", 2350, 1780, 0.22, 0.035], now + 0.06);
  if (name === "chronos") tone(["sine", 440, 220, 0.14, 0.05], now + 0.16);
  if (name === "nexus") tone(["triangle", 310, 460, 0.22, 0.045], now + 0.12);
  if (name === "phase3") tone(["triangle", 83, 55, 0.48, 0.1], now + 0.18);
}

function revolverSound(now) {
  crack(now, "lowpass", 7400, 0.28, (filter, gain) => {
    filter.frequency.exponentialRampToValueAtTime(390, now + 0.13);
    gain.exponentialRampToValueAtTime(0.13, now + 0.022);
    gain.exponentialRampToValueAtTime(0.002, now + 0.24);
  });
  tone(["triangle", 140, 42, 0.12, 0.28], now);
}

function dryClick(now) {
  crack(now, "bandpass", 2900, 0.055, (filter, gain) => {
    filter.Q.value = 2.4;
    gain.exponentialRampToValueAtTime(0.002, now + 0.016);
    gain.setValueAtTime(0.24, now + 0.024);
    gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  });
  tone(["triangle", 1300, 550, 0.033, 0.07], now);
}

function crack(now, type, frequency, duration, envelope) {
  const noise = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  noise.buffer = shotNoise;
  filter.type = type;
  filter.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.65, now);
  envelope(filter, gain.gain);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioContext.destination);
  noise.start(now, 0, duration);
  noise.onended = function () { noise.disconnect(); filter.disconnect(); gain.disconnect(); };
}

function tone(cue, now) {
  const [type, start, end, time, volume] = cue;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(start, now);
  oscillator.frequency.exponentialRampToValueAtTime(end, now + time);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + time);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + time + 0.01);
  oscillator.onended = function () { oscillator.disconnect(); gain.disconnect(); };
}
