class SoundManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.isMuted = false;
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.masterGain.gain.value = 0.3; // Low volume by default
        this.oscillators = [];
        this.isPlaying = false;
        this.tempo = 200; // ms per beat
        this.noteIndex = 0;
        this.melody = [
            'C4', 'E4', 'G4', 'C5', 'G4', 'E4', 'C4', null,
            'D4', 'F4', 'A4', 'D5', 'A4', 'F4', 'D4', null,
            'E4', 'G4', 'B4', 'E5', 'B4', 'G4', 'E4', null,
            'F4', 'A4', 'C5', 'F5', 'C5', 'A4', 'F4', null
        ];
        this.freqMap = {
            'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'G4': 392.00, 'A4': 440.00, 'B4': 493.88,
            'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46
        };
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.isMuted) {
            this.masterGain.gain.value = 0;
            if (this.ctx.state === 'running') this.ctx.suspend();
        } else {
            this.masterGain.gain.value = 0.3;
            if (this.ctx.state === 'suspended') this.ctx.resume();
        }
        return this.isMuted;
    }

    playTone(freq, duration, type = 'sine') {
        if (this.isMuted || !freq) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playBGM() {
        if (this.isPlaying) return;
        this.isPlaying = true;
        this.nextNote();
    }

    stopBGM() {
        this.isPlaying = false;
        if (this.bgmTimeout) clearTimeout(this.bgmTimeout);
    }

    nextNote() {
        if (!this.isPlaying) return;

        const note = this.melody[this.noteIndex];
        if (note && this.freqMap[note]) {
            this.playTone(this.freqMap[note], 0.1, 'triangle');
        }

        this.noteIndex = (this.noteIndex + 1) % this.melody.length;
        this.bgmTimeout = setTimeout(() => this.nextNote(), this.tempo);
    }

    playEatSound() {
        this.playTone(600, 0.1, 'sine');
        setTimeout(() => this.playTone(800, 0.1, 'sine'), 50);
    }

    playGameOverSound() {
        this.playTone(300, 0.3, 'sawtooth');
        setTimeout(() => this.playTone(200, 0.3, 'sawtooth'), 300);
        setTimeout(() => this.playTone(100, 0.6, 'sawtooth'), 600);
    }
}
