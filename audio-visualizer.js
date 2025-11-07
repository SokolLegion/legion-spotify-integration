const AudioVisualizer = {
	canvas: null,
	ctx: null,
	animationFrame: null,
	intervalBackup: null,
	bars: [],
	barCount: 93,
	centerFrequencies: [],
	isPlaying: false,
	beats: [],
	currentBeatIndex: 0,
	lastBeatTime: 0,
	logoImage: null,
	logoLoaded: false,
	audioFeatures: {
		energy: 0.5,
		tempo: 120,
		loudness: -10
	},

	initialize() {
		this.canvas = document.getElementById('visualizerCanvas');
		if (!this.canvas) {
			console.error('Visualizer canvas not found');
			return;
		}

		this.ctx = this.canvas.getContext('2d');
		this.resizeCanvas();
		window.addEventListener('resize', () => this.resizeCanvas());

		const minFreq = 25;
		const maxFreq = 20000;
		const logMin = Math.log2(minFreq);
		const logMax = Math.log2(maxFreq);
		const logStep = (logMax - logMin) / (this.barCount - 1);

		for (let i = 0; i < this.barCount; i++) {
			const freq = Math.pow(2, logMin + i * logStep);
			this.centerFrequencies.push(Math.round(freq * 10) / 10);
		}

		for (let i = 0; i < this.barCount; i++) {
			this.bars.push({
				height: Math.random() * 100,
				targetHeight: Math.random() * 100,
				speed: 0.1 + Math.random() * 0.2
			});
		}

		this.logoImage = new Image();
		this.logoImage.onload = () => {
			this.logoLoaded = true;
			if (DEBUG_MODE) console.log('Legion logo loaded');
		};
		this.logoImage.src = 'assets/MINItrsp.png';

		this.animate();
		this.intervalBackup = setInterval(() => this.render(), 1000 / 30);
		if (DEBUG_MODE) console.log('Audio visualizer initialized with', this.barCount, 'bands (1/6-octave)');
	},

	resizeCanvas() {
		const container = this.canvas.parentElement;
		this.canvas.width = container.offsetWidth;
		this.canvas.height = container.offsetHeight;
	},

	applySpotifyAudioFeatures(features) {
		this.audioFeatures.energy = features.energy || 0.5;
		this.audioFeatures.tempo = features.tempo || 120;
		this.audioFeatures.loudness = Math.max(0, (features.loudness + 60) / 60) || 0.5;

		const intensity = this.audioFeatures.energy * this.audioFeatures.loudness;
		const tempoMult = this.audioFeatures.tempo / 120;

		for (let i = 0; i < this.bars.length; i++) {
			this.bars[i].targetHeight = (Math.random() * 80 + 20) * intensity;
			this.bars[i].speed = (0.1 + Math.random() * 0.2) * tempoMult;
		}
	},

	render() {
		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

		if (DEBUG_MODE && Math.random() < 0.001) {
			console.log('Animate running. BeatDetector exists:', !!window.BeatDetector, 'Initialized:', window.BeatDetector?.isInitialized);
		}

		let frequencyData = null;

		if (window.WebSocketAudioClient && WebSocketAudioClient.isConnected && WebSocketAudioClient.role === 'viewer') {
			frequencyData = WebSocketAudioClient.getFrequencyData();
			if (DEBUG_MODE && Math.random() < 0.001) {
				console.log('Using WebSocket data as viewer:', !!frequencyData);
			}
		} else if (window.BeatDetector && BeatDetector.isInitialized) {
			frequencyData = BeatDetector.getFrequencyData();
			if (frequencyData && window.WebSocketAudioClient && WebSocketAudioClient.role === 'source') {
				WebSocketAudioClient.sendFrequencyData(frequencyData);
			}
		}

		if (frequencyData) {
			const sampleRate = (BeatDetector.audioContext && BeatDetector.audioContext.sampleRate) || 48000;
			const nyquist = sampleRate / 2;
			const binWidth = nyquist / frequencyData.length;

			for (let i = 0; i < this.bars.length; i++) {
				const centerFreq = this.centerFrequencies[i];
				const binIndex = centerFreq / binWidth;
				const bin0 = Math.floor(binIndex);
				const bin1 = Math.min(bin0 + 1, frequencyData.length - 1);

				const ratio = binIndex - bin0;
				const value = frequencyData[bin0] + (frequencyData[bin1] - frequencyData[bin0]) * ratio;

				const normalized = value / 255;
				this.bars[i].targetHeight = normalized * 100;
			}

			if (window.BeatDetector && BeatDetector.isInitialized) {
				const beat = BeatDetector.detectBeat();
				if (beat) {
					if (DEBUG_MODE) console.log('Beat detected!', beat);
					const numBarsToBoost = Math.floor(this.bars.length / 3);
					for (let i = 0; i < numBarsToBoost; i++) {
						const barIndex = Math.floor(Math.random() * this.bars.length);
						this.bars[barIndex].targetHeight = Math.min(110, this.bars[barIndex].targetHeight + (40 * beat.strength));
					}
				}
			}
		} else {
			const time = Date.now() / 1000;
			const bpm = 120;
			const beatInterval = 60 / bpm;
			const beatPhase = (time % beatInterval) / beatInterval;

			for (let i = 0; i < this.bars.length; i++) {
				const freqFactor = Math.log(this.centerFrequencies[i] / 25) / Math.log(20000 / 25);
				const offset = freqFactor * Math.PI * 2;
				const wave = Math.sin(time * 2 + offset) * 0.5 + 0.5;
				const beatPulse = Math.max(0, 1 - beatPhase * 2);
				this.bars[i].targetHeight = (wave * 40 + beatPulse * 30) * this.audioFeatures.energy;
			}
		}

		const barWidth = this.canvas.width / this.barCount;
		const barGradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
		barGradient.addColorStop(0, 'rgba(12, 22, 27, 0.7)');
		barGradient.addColorStop(0.3, 'rgba(12, 22, 27, 0.6)');
		barGradient.addColorStop(0.6, 'rgba(184, 134, 11, 0.5)');
		barGradient.addColorStop(0.85, 'rgba(154, 115, 16, 0.4)');
		barGradient.addColorStop(1, 'rgba(148, 163, 184, 0.3)');

		this.bars.forEach((bar, i) => {
			if (this.isPlaying) {
				bar.height += (bar.targetHeight - bar.height) * bar.speed;
			} else {
				bar.height += (5 - bar.height) * 0.1;
			}

			const x = this.canvas.width - ((i + 1) * barWidth);
			const heightPercent = Math.min(bar.height, 100) / 100;
			const height = heightPercent * this.canvas.height;
			const y = this.canvas.height - height;

			this.ctx.fillStyle = barGradient;
			this.ctx.fillRect(x, y, barWidth - 2, height);
		});

		if (this.logoLoaded) {
			const logoAspect = this.logoImage.width / this.logoImage.height;
			const canvasAspect = this.canvas.width / this.canvas.height;
			let drawWidth, drawHeight, drawX, drawY;

			if (logoAspect > canvasAspect) {
				drawWidth = this.canvas.width;
				drawHeight = this.canvas.width / logoAspect;
				drawX = 0;
				drawY = (this.canvas.height - drawHeight) / 2;
			} else {
				drawHeight = this.canvas.height;
				drawWidth = this.canvas.height * logoAspect;
				drawX = (this.canvas.width - drawWidth) / 2;
				drawY = 0;
			}

			this.bars.forEach((bar, i) => {
				const x = this.canvas.width - ((i + 1) * barWidth);
				const heightPercent = Math.min(bar.height, 100) / 100;
				const height = heightPercent * this.canvas.height;
				const y = this.canvas.height - height;

				this.ctx.save();
				this.ctx.beginPath();
				this.ctx.rect(x, y, barWidth - 2, height);
				this.ctx.clip();
				this.ctx.drawImage(this.logoImage, drawX, drawY, drawWidth, drawHeight);
				this.ctx.restore();
			});
		}

	},

	animate() {
		this.render();
		this.animationFrame = requestAnimationFrame(() => this.animate());
	},

	setBeats(beats) {
		this.beats = beats;
		this.currentBeatIndex = 0;
		if (DEBUG_MODE) console.log('Loaded', beats.length, 'beats for visualizer');
	},

	updatePlaybackPosition(progressMs) {
		if (!this.beats.length) return;

		const currentTime = progressMs / 1000;

		while (this.currentBeatIndex < this.beats.length - 1 &&
				this.beats[this.currentBeatIndex + 1].start < currentTime) {
			this.currentBeatIndex++;
		}

		const currentBeat = this.beats[this.currentBeatIndex];
		const timeSinceBeat = currentTime - currentBeat.start;

		if (timeSinceBeat < 0.1) {
			const beatStrength = currentBeat.confidence || 0.5;
			const intensity = this.audioFeatures.energy * beatStrength;

			for (let i = 0; i < this.bars.length; i += Math.floor(this.bars.length / 8)) {
				this.bars[i].targetHeight = (60 + Math.random() * 40) * intensity;
			}
		}
	},

	pause() {
		this.isPlaying = false;
		if (DEBUG_MODE) console.log('Visualizer paused');
	},

	resume() {
		this.isPlaying = true;
		if (DEBUG_MODE) console.log('Visualizer resumed');
	},

	stop() {
		if (this.animationFrame) {
			cancelAnimationFrame(this.animationFrame);
		}
		if (this.intervalBackup) {
			clearInterval(this.intervalBackup);
		}
	}
};
