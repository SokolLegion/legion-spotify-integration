const WebSocketAudioClient = {
	ws: null,
	isConnected: false,
	role: null,
	lastFrequencyData: null,
	onFrequencyData: null,

	connect(role) {
		this.role = role;
		const wsUrl = 'ws://localhost:8889';

		if (DEBUG_MODE) console.log(`Connecting to WebSocket as ${role}...`);

		this.ws = new WebSocket(wsUrl);

		this.ws.onopen = () => {
			this.isConnected = true;
			if (DEBUG_MODE) console.log('WebSocket connected');
			this.ws.send(JSON.stringify({
				type: 'register',
				role: this.role
			}));
		};

		this.ws.onmessage = async (event) => {
			try {
				let payload = event.data;

				if (payload instanceof Blob) {
					payload = await payload.text();
				}

				const msg = JSON.parse(payload);

				if (msg.type === 'registered') {
					if (DEBUG_MODE) console.log(`Registered as ${msg.role}`);
				} else if (msg.type === 'frequency_data' && this.role === 'viewer') {
					this.lastFrequencyData = new Uint8Array(msg.frequencies);
					if (DEBUG_MODE && Math.random() < 0.01) {
						console.log('Received frequency data:', this.lastFrequencyData.length, 'bins');
					}
					if (this.onFrequencyData) {
						this.onFrequencyData(this.lastFrequencyData);
					}
				} else if (msg.type === 'error') {
					console.error('WebSocket error:', msg.message);
				}
			} catch (error) {
				console.error('Error parsing WebSocket message:', error);
			}
		};

		this.ws.onclose = () => {
			this.isConnected = false;
			if (DEBUG_MODE) console.log('WebSocket disconnected');
			setTimeout(() => this.connect(this.role), 5000);
		};

		this.ws.onerror = (error) => {
			console.error('WebSocket error:', error);
		};
	},

	sendFrequencyData(frequencyData) {
		if (this.isConnected && this.role === 'source' && this.ws.readyState === WebSocket.OPEN) {
			this.ws.send(JSON.stringify({
				type: 'frequency_data',
				frequencies: Array.from(frequencyData)
			}));
		}
	},

	getFrequencyData() {
		return this.lastFrequencyData;
	}
};

window.WebSocketAudioClient = WebSocketAudioClient;
