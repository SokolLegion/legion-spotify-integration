const http = require('http');
const url = require('url');

const CONFIG = require('./config.js');

const PORT = 8888;

const server = http.createServer(async (req, res) => {
	const parsedUrl = url.parse(req.url, true);
	const pathname = parsedUrl.pathname;

	res.setHeader('Access-Control-Allow-Origin', '*');
	res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
	res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

	if (req.method === 'OPTIONS') {
		res.writeHead(200);
		res.end();
		return;
	}

	if (pathname === '/callback') {
		const code = parsedUrl.query.code;
		if (code) {
			res.writeHead(200, { 'Content-Type': 'text/html' });
			res.end(`
				<html>
					<head>
						<style>
							body {
								font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
								text-align: center;
								padding: 50px;
								background: linear-gradient(135deg, #1db954 0%, #191414 100%);
								color: white;
								margin: 0;
								min-height: 100vh;
								display: flex;
								flex-direction: column;
								justify-content: center;
								align-items: center;
							}
							h2 { margin-bottom: 20px; font-size: 32px; }
							p { font-size: 18px; line-height: 1.6; }
							.success-icon { font-size: 64px; margin-bottom: 20px; }
						</style>
					</head>
					<body>
						<div class="success-icon">✅</div>
						<h2>Authentication Successful!</h2>
						<p>You can close this window and return to OBS.</p>
						<p>Refresh your browser source in OBS to start the overlay.</p>
					</body>
				</html>
			`);
			console.log('✅ Authentication successful! User can now use the overlay.');
		} else {
			res.writeHead(400, { 'Content-Type': 'text/html' });
			res.end(`
				<html>
					<head>
						<style>
							body {
								font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
								text-align: center;
								padding: 50px;
								background: #191414;
								color: white;
							}
							h2 { color: #ff4444; }
						</style>
					</head>
					<body>
						<h2>❌ Authentication Failed</h2>
						<p>No authorization code received. Please try again.</p>
					</body>
				</html>
			`);
			console.error('❌ No authorization code received');
		}
	}

	if (pathname === '/token' && req.method === 'POST') {
		let body = '';
		req.on('data', chunk => body += chunk);
		req.on('end', async () => {
			try {
				const { code } = JSON.parse(body);

				const params = new URLSearchParams();
				params.append('grant_type', 'authorization_code');
				params.append('code', code);
				params.append('redirect_uri', CONFIG.spotify.redirectUri);

				const authString = Buffer.from(
					`${CONFIG.spotify.clientId}:${CONFIG.spotify.clientSecret}`
				).toString('base64');

				console.log('🔄 Exchanging authorization code for tokens...');

				const response = await fetch('https://accounts.spotify.com/api/token', {
					method: 'POST',
					headers: {
						'Authorization': `Basic ${authString}`,
						'Content-Type': 'application/x-www-form-urlencoded'
					},
					body: params
				});

				const data = await response.json();

				if (response.ok) {
					console.log('✅ Access token obtained successfully!');
					res.writeHead(200, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify(data));
				} else {
					console.error('❌ Token exchange failed:', data);
					res.writeHead(response.status, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify(data));
				}
			} catch (error) {
				console.error('❌ Error exchanging token:', error.message);
				res.writeHead(500);
				res.end(JSON.stringify({ error: error.message }));
			}
		});
	}

	if (pathname === '/refresh' && req.method === 'POST') {
		let body = '';
		req.on('data', chunk => body += chunk);
		req.on('end', async () => {
			try {
				const { refresh_token } = JSON.parse(body);

				const params = new URLSearchParams();
				params.append('grant_type', 'refresh_token');
				params.append('refresh_token', refresh_token);

				const authString = Buffer.from(
					`${CONFIG.spotify.clientId}:${CONFIG.spotify.clientSecret}`
				).toString('base64');

				console.log('🔄 Refreshing access token...');

				const response = await fetch('https://accounts.spotify.com/api/token', {
					method: 'POST',
					headers: {
						'Authorization': `Basic ${authString}`,
						'Content-Type': 'application/x-www-form-urlencoded'
					},
					body: params
				});

				const data = await response.json();

				if (response.ok) {
					console.log('✅ Token refreshed successfully!');
					res.writeHead(200, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify(data));
				} else {
					console.error('❌ Token refresh failed:', data);
					res.writeHead(response.status, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify(data));
				}
			} catch (error) {
				console.error('❌ Error refreshing token:', error.message);
				res.writeHead(500);
				res.end(JSON.stringify({ error: error.message }));
			}
		});
	}
});

server.listen(PORT, () => {
	console.log('🎵 Spotify OAuth Server');
	console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
	console.log(`✅ Server running on http://localhost:${PORT}`);
	console.log('📝 Keep this server running while using the overlay!');
	console.log('🔒 Waiting for authentication requests...');
	console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
});

server.on('error', (error) => {
	if (error.code === 'EADDRINUSE') {
		console.error(`❌ Port ${PORT} is already in use!`);
		console.error('   Another instance of the server might be running.');
		console.error('   Please close it or use a different port.');
	} else {
		console.error('❌ Server error:', error.message);
	}
	process.exit(1);
});
