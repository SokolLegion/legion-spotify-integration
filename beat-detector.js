console.log('beat-detector.js loading...');

const BeatDetector = {
	audioContext: null,
	analyser: null,
	dataArray: null,
	bufferLength: 0,
	mediaStream: null,
	isInitialized: false,
	beatThreshold: 1.2,
	beatCooldown: 200,
	lastBeatTime: 0,
	lastSnareTime: 0,
	lastHiHatTime: 0,
	energyHistory: [],
	snareEnergyHistory: [],
	hiHatEnergyHistory: [],
	historySize: 43,

	async initialize() {
		try {
			const stream = await navigator.mediaDevices.getDisplayMedia({
				audio: {
					echoCancellation: false,
					noiseSuppression: false,
					autoGainControl: false
				},
				video: {
					width: 1,
					height: 1,
					frameRate: 1
				}
			});

			this.mediaStream = stream;

			const audioTracks = stream.getAudioTracks();
			if (audioTracks.length === 0) {
				throw new Error('No audio track - check "Share audio" when sharing');
			}

			const audioStream = new MediaStream(audioTracks);

			stream.getVideoTracks().forEach(track => track.stop());

			this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
			this.analyser = this.audioContext.createAnalyser();
			this.analyser.fftSize = 512;
			this.analyser.smoothingTimeConstant = 0.8;

			const source = this.audioContext.createMediaStreamSource(audioStream);
			source.connect(this.analyser);

			this.bufferLength = this.analyser.frequencyBinCount;
			this.dataArray = new Uint8Array(this.bufferLength);

			this.isInitialized = true;
			if (DEBUG_MODE) console.log('Beat detector initialized with desktop audio');

			return true;
		} catch (error) {
			console.error('Failed to initialize beat detector:', error);
			return false;
		}
	},

	detectBeat() {
		if (!this.isInitialized) return null;

		this.analyser.getByteFrequencyData(this.dataArray);

		const sampleRate = this.audioContext.sampleRate;
		const nyquist = sampleRate / 2;
		const binWidth = nyquist / this.bufferLength;

		const hzToBin = (hz) => Math.floor(hz / binWidth);

		const bassStart = hzToBin(20);
		const bassEnd = hzToBin(150);
		const snareStart = hzToBin(150);
		const snareEnd = hzToBin(4000);
		const hiHatStart = hzToBin(5000);
		const hiHatEnd = Math.min(hzToBin(17000), this.bufferLength);

		let bassEnergy = 0;
		let snareEnergy = 0;
		let hiHatEnergy = 0;

		for (let i = bassStart; i < bassEnd; i++) {
			bassEnergy += this.dataArray[i];
		}
		bassEnergy = bassEnergy / (bassEnd - bassStart);

		for (let i = snareStart; i < snareEnd; i++) {
			snareEnergy += this.dataArray[i];
		}
		snareEnergy = snareEnergy / (snareEnd - snareStart);

		for (let i = hiHatStart; i < hiHatEnd; i++) {
			hiHatEnergy += this.dataArray[i];
		}
		hiHatEnergy = hiHatEnergy / (hiHatEnd - hiHatStart);

		if (DEBUG_MODE && Math.random() < 0.01) {
			console.log('Bass:', bassEnergy, 'Snare:', snareEnergy, 'HiHat:', hiHatEnergy);
		}

		this.energyHistory.push(bassEnergy);
		if (this.energyHistory.length > this.historySize) {
			this.energyHistory.shift();
		}

		this.snareEnergyHistory.push(snareEnergy);
		if (this.snareEnergyHistory.length > this.historySize) {
			this.snareEnergyHistory.shift();
		}

		this.hiHatEnergyHistory.push(hiHatEnergy);
		if (this.hiHatEnergyHistory.length > this.historySize) {
			this.hiHatEnergyHistory.shift();
		}

		const averageBassEnergy = this.energyHistory.reduce((a, b) => a + b, 0) / this.energyHistory.length;
		const averageSnareEnergy = this.snareEnergyHistory.reduce((a, b) => a + b, 0) / this.snareEnergyHistory.length;
		const averageHiHatEnergy = this.hiHatEnergyHistory.reduce((a, b) => a + b, 0) / this.hiHatEnergyHistory.length;

		const currentTime = Date.now();
		const timeSinceLastBeat = currentTime - this.lastBeatTime;
		const timeSinceLastSnare = currentTime - this.lastSnareTime;
		const timeSinceLastHiHat = currentTime - this.lastHiHatTime;

		let beatDetected = null;

		if (bassEnergy > averageBassEnergy * this.beatThreshold && timeSinceLastBeat > this.beatCooldown) {
			this.lastBeatTime = currentTime;
			beatDetected = {
				energy: bassEnergy,
				strength: bassEnergy / averageBassEnergy,
				type: 'bass'
			};
		}

		if (snareEnergy > averageSnareEnergy * this.beatThreshold && timeSinceLastSnare > this.beatCooldown) {
			this.lastSnareTime = currentTime;
			const snareStrength = snareEnergy / averageSnareEnergy;
			if (!beatDetected || snareStrength > beatDetected.strength) {
				beatDetected = {
					energy: snareEnergy,
					strength: snareStrength,
					type: 'snare'
				};
			}
		}

		if (hiHatEnergy > averageHiHatEnergy * this.beatThreshold && timeSinceLastHiHat > this.beatCooldown) {
			this.lastHiHatTime = currentTime;
			const hiHatStrength = hiHatEnergy / averageHiHatEnergy;
			if (!beatDetected || hiHatStrength > beatDetected.strength) {
				beatDetected = {
					energy: hiHatEnergy,
					strength: hiHatStrength,
					type: 'hihat'
				};
			}
		}

		return beatDetected;
	},

	getFrequencyData() {
		if (!this.isInitialized) {
			if (DEBUG_MODE && Math.random() < 0.01) console.log('Beat detector not initialized');
			return null;
		}

		this.analyser.getByteFrequencyData(this.dataArray);

		if (DEBUG_MODE && Math.random() < 0.01) {
			const sum = this.dataArray.reduce((a, b) => a + b, 0);
			console.log('Frequency data sum:', sum, 'First values:', this.dataArray[0], this.dataArray[1], this.dataArray[2]);
		}

		return this.dataArray;
	},

	stop() {
		if (this.mediaStream) {
			this.mediaStream.getTracks().forEach(track => track.stop());
		}
		if (this.audioContext) {
			this.audioContext.close();
		}
		this.isInitialized = false;
		if (DEBUG_MODE) console.log('Beat detector stopped');
	}
};

window.BeatDetector = BeatDetector;
console.log('BeatDetector attached to window:', !!window.BeatDetector);
