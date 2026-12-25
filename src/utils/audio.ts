class BuzzerAudioManager {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private active = false;

  update(shouldPlay: boolean, enabled: boolean, freqHz = 760): void {
    if (!enabled || !shouldPlay) {
      this.stop();
      return;
    }
    if (this.active) {
      if (this.osc && this.ctx) {
        this.osc.frequency.setTargetAtTime(freqHz, this.ctx.currentTime, 0.03);
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freqHz;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      this.osc = osc;
      this.gain = gain;
      this.active = true;
    } catch {
      // Audio blocked by browser policy until user gesture
    }
  }

  stop(): void {
    if (!this.active) return;
    try {
      if (this.gain && this.ctx) {
        this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      }
      if (this.osc) {
        this.osc.stop();
        this.osc.disconnect();
      }
    } catch {
      // Ignore cleanup errors
    }
    this.osc = null;
    this.gain = null;
    this.active = false;
  }

  playTripClick(): void {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(75, this.ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.11);
    } catch {
      // Ignore audio errors
    }
  }
}

export const buzzerAudio = new BuzzerAudioManager();
