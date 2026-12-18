// Sistem Audio Warkop 3D: Suara Pembeli Google Voice (Android TTS + Web Speech), Lagu Backsound, Efek Tombol & Motor Jalan

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true; // Efek tombol & dapur
    this.motorEnabled = true;
    this.voiceEnabled = true;
    this.musicEnabled = true;

    this.sfxVolume = 1.0;
    this.voiceVolume = 1.0;
    this.musicVolume = 0.7;

    this.lastVoiceAt = 0;
    this.lastMotorAt = 0;

    this.bgmAudio = null;
    this.unlocked = false;
    this._duckUntil = 0;
    this._cachedIdVoice = null;
  }

  _initMediaElements() {
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio('./assets/audio/backsound.mp3');
      this.bgmAudio.loop = true;
      this.bgmAudio.preload = 'auto';
    }
  }

  unlock() {
    this.unlocked = true;
    this._ensureCtx();
    this._initMediaElements();
    this.syncMediaState();
    this._warmupWebVoices();
  }

  _warmupWebVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const voices = window.speechSynthesis.getVoices();
        if (voices && voices.length > 0) {
          this._pickIndonesianVoice(voices);
        } else {
          window.speechSynthesis.onvoiceschanged = () => {
            this._pickIndonesianVoice(window.speechSynthesis.getVoices());
          };
        }
      } catch {
        // abaikan
      }
    }
  }

  _pickIndonesianVoice(voices) {
    if (!voices || voices.length === 0) return null;
    const googleId = voices.find(
      (v) =>
        v.lang &&
        v.lang.toLowerCase().startsWith('id') &&
        v.name &&
        v.name.toLowerCase().includes('google')
    );
    this._cachedIdVoice =
      googleId ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id')) ||
      voices[0];
    return this._cachedIdVoice;
  }

  _targetBgmVolume() {
    const base = Math.min(1.0, Math.max(0.0, this.musicVolume * 0.65));
    return performance.now() < this._duckUntil ? base * 0.42 : base;
  }

  syncMediaState() {
    this._initMediaElements();
    if (this.bgmAudio) {
      this.bgmAudio.volume = this._targetBgmVolume();
      if (this.musicEnabled && this.musicVolume > 0.01) {
        if (this.unlocked && this.bgmAudio.paused) {
          this.bgmAudio.play().catch(() => {});
        }
      } else if (!this.bgmAudio.paused) {
        this.bgmAudio.pause();
      }
    }
  }

  _ensureCtx() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.09, type = 'sine', gainVal = 0.08, delay = 0, ignoreSfxFlag = false) {
    if (!ignoreSfxFlag && !this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const volScale = ignoreSfxFlag ? 1 : this.sfxVolume;
    const effectiveGain = Math.max(0.0005, gainVal * volScale);
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(effectiveGain, t);
    gain.gain.exponentialRampToValueAtTime(0.0004, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  tap() {
    if (!this.enabled) return;
    this.playTone(540, 0.05, 'triangle', 0.06);
    if (window.AndroidBridge?.hapticTap) window.AndroidBridge.hapticTap();
  }

  coin() {
    if (!this.enabled) return;
    this.playTone(1046, 0.08, 'sine', 0.085, 0);
    this.playTone(1318, 0.16, 'sine', 0.095, 0.07);
  }

  doorBell() {
    if (!this.enabled) return;
    this.playTone(784, 0.1, 'triangle', 0.05, 0);
    this.playTone(659, 0.14, 'triangle', 0.05, 0.09);
  }

  sizzle() {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.24;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.value = 0.18 * this.sfxVolume;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  brew() {
    if (!this.enabled) return;
    this.playTone(280, 0.12, 'sine', 0.07, 0);
    this.playTone(420, 0.14, 'sine', 0.07, 0.1);
  }

  perfectCook() {
    if (!this.enabled) return;
    this.playTone(659, 0.08, 'triangle', 0.09, 0);
    this.playTone(880, 0.14, 'triangle', 0.1, 0.07);
  }

  levelUp() {
    if (!this.enabled) return;
    this.playTone(523, 0.1, 'sine', 0.09, 0);
    this.playTone(659, 0.1, 'sine', 0.09, 0.09);
    this.playTone(784, 0.12, 'sine', 0.1, 0.18);
    this.playTone(1046, 0.24, 'sine', 0.11, 0.28);
  }

  playMotorPass(isCar = false) {
    if (!this.enabled || !this.motorEnabled) return;
    const now = performance.now();
    if (now - this.lastMotorAt < 4200) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.lastMotorAt = now;

    const t = ctx.currentTime;
    const dur = isCar ? 1.15 : 0.9;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    const startFreq = isCar ? 76 : 122;
    const peakFreq = isCar ? 94 : 158;
    const endFreq = isCar ? 56 : 86;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.linearRampToValueAtTime(peakFreq, t + dur * 0.38);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isCar ? 260 : 420, t);

    gain.gain.setValueAtTime(0.002, t);
    gain.gain.linearRampToValueAtTime((isCar ? 0.055 : 0.07) * this.sfxVolume, t + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  updateBacksound() {
    if (!this.bgmAudio) return;
    const targetVol = this._targetBgmVolume();
    if (Math.abs(this.bgmAudio.volume - targetVol) > 0.02) {
      this.bgmAudio.volume = targetVol;
    }
    if (this.musicEnabled && this.musicVolume > 0.01 && this.unlocked && this.bgmAudio.paused) {
      this.bgmAudio.play().catch(() => {});
    }
  }

  speakIndonesian(text, force = false) {
    if (!this.voiceEnabled || this.voiceVolume <= 0.01 || !text) return;
    const now = performance.now();
    if (!force && now - this.lastVoiceAt < 5000) return;
    this.lastVoiceAt = now;

    // Turunkan volume backsound sejenak agar suara Google terdengar jelas
    this._duckUntil = now + 2200;
    if (this.bgmAudio) {
      this.bgmAudio.volume = this._targetBgmVolume();
    }

    const vol = Math.min(1.0, Math.max(0.0, this.voiceVolume));
    if (window.AndroidBridge?.speakIndonesianWithVolume) {
      window.AndroidBridge.speakIndonesianWithVolume(text, vol);
      return;
    }
    if (window.AndroidBridge?.speakIndonesian) {
      window.AndroidBridge.speakIndonesian(text);
      return;
    }

    // Fallback suara Google Indonesia di browser
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'id-ID';
        utter.rate = 1.0;
        utter.pitch = 1.05;
        utter.volume = vol;
        const voice = this._cachedIdVoice || this._pickIndonesianVoice(window.speechSynthesis.getVoices());
        if (voice) utter.voice = voice;
        window.speechSynthesis.speak(utter);
      } catch {
        // abaikan jika Web Speech API diblokir
      }
    }
  }
}
