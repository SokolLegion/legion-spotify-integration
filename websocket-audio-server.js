const WebSocket = require('ws');

const PORT = 8889;
const wss = new WebSocket.Server({ port: PORT });

let audioSource = null;
const viewers = new Set();

console.log(`WebSocket audio relay server running on ws://localhost:${PORT}`);
console.log('Waiting for audio source and viewers to connect...');

wss.on('connection', (ws) => {
	console.log('New connection established');

	ws.on('message', (raw) => {
		try {
			const msg = JSON.parse(raw);

			if (msg.type === 'register') {
				if (msg.role === 'source') {
					if (audioSource && audioSource !== ws) {
						audioSource.send(JSON.stringify({ type: 'error', message: 'Another source already connected' }));
					}
					audioSource = ws;
					console.log('Audio source registered');
					ws.send(JSON.stringify({ type: 'registered', role: 'source' }));
				} else if (msg.role === 'viewer') {
					viewers.add(ws);
					console.log(`Viewer registered. Total viewers: ${viewers.size}`);
					ws.send(JSON.stringify({ type: 'registered', role: 'viewer' }));
				}
			} else if (msg.type === 'frequency_data') {
				if (ws === audioSource) {
					viewers.forEach(viewer => {
						if (viewer.readyState === WebSocket.OPEN) viewer.send(raw);
					});
				}
			}
		} catch (error) {
			console.error('Error processing message:', error);
		}
	});

	ws.on('close', () => {
		if (ws === audioSource) {
			console.log('Audio source disconnected');
			audioSource = null;
		} else if (viewers.has(ws)) {
			viewers.delete(ws);
			console.log(`Viewer disconnected. Total viewers: ${viewers.size}`);
		}
	});

	ws.on('error', (error) => {
		console.error('WebSocket error:', error);
	});
});

console.log('\nInstructions:');
console.log('1. Open your overlay in a browser window (as audio source)');
console.log('2. Click "Enable Audio Visualizer" and capture audio');
console.log('3. Add the same URL as Browser Source in OBS (as viewer)');
console.log('4. OBS will receive audio data from the browser window\n');
