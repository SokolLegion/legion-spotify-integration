const DEBUG_MODE = true;

const SpotifyAuth = {
	ACCESS_TOKEN_KEY: 'spotify_access_token',
	REFRESH_TOKEN_KEY: 'spotify_refresh_token',
	TOKEN_EXPIRY_KEY: 'spotify_token_expiry',

	async initialize() {
		if (DEBUG_MODE) console.log('Initializing Spotify authentication...');

		const urlParams = new URLSearchParams(window.location.search);
		const code = urlParams.get('code');

		if (code) {
			if (DEBUG_MODE) console.log('Authorization code found, exchanging for tokens...');
			await this.exchangeCodeForTokens(code);
			window.history.replaceState({}, document.title, window.location.pathname);
		}

		if (this.isTokenExpired()) {
			if (DEBUG_MODE) console.log('Token expired, attempting refresh...');
			await this.refreshAccessToken();
		}

		if (!this.isAuthenticated()) {
			if (DEBUG_MODE) console.log('Not authenticated, redirecting to Spotify...');
			this.redirectToSpotifyAuth();
		}
	},

	isAuthenticated() {
		const token = localStorage.getItem(this.ACCESS_TOKEN_KEY);
		return token !== null && !this.isTokenExpired();
	},

	isTokenExpired() {
		const expiry = localStorage.getItem(this.TOKEN_EXPIRY_KEY);
		if (!expiry) return true;
		return Date.now() >= parseInt(expiry);
	},

	redirectToSpotifyAuth() {
		const authUrl = new URL('https://accounts.spotify.com/authorize');
		authUrl.searchParams.append('client_id', CONFIG.spotify.clientId);
		authUrl.searchParams.append('response_type', 'code');
		authUrl.searchParams.append('redirect_uri', CONFIG.spotify.redirectUri);
		authUrl.searchParams.append('scope', CONFIG.spotify.scopes.join(' '));

		if (DEBUG_MODE) console.log('Redirecting to:', authUrl.toString());
		window.location.href = authUrl.toString();
	},

	async exchangeCodeForTokens(code) {
		const tokenUrl = 'http://localhost:8888/token';

		try {
			const response = await fetch(tokenUrl, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ code })
			});

			if (!response.ok) {
				throw new Error(`Token exchange failed: ${response.status}`);
			}

			const data = await response.json();
			this.storeTokens(data.access_token, data.refresh_token, data.expires_in);

			if (DEBUG_MODE) console.log('Tokens obtained successfully!');
		} catch (error) {
			console.error('Error exchanging code for tokens:', error);
		}
	},

	async refreshAccessToken() {
		const refreshToken = localStorage.getItem(this.REFRESH_TOKEN_KEY);
		if (!refreshToken) {
			if (DEBUG_MODE) console.log('No refresh token available');
			return;
		}

		const refreshUrl = 'http://localhost:8888/refresh';

		try {
			const response = await fetch(refreshUrl, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ refresh_token: refreshToken })
			});

			if (!response.ok) {
				throw new Error(`Token refresh failed: ${response.status}`);
			}

			const data = await response.json();
			this.storeTokens(data.access_token, refreshToken, data.expires_in);

			if (DEBUG_MODE) console.log('Token refreshed successfully!');
		} catch (error) {
			console.error('Error refreshing token:', error);
			localStorage.clear();
			this.redirectToSpotifyAuth();
		}
	},

	storeTokens(accessToken, refreshToken, expiresIn) {
		localStorage.setItem(this.ACCESS_TOKEN_KEY, accessToken);
		localStorage.setItem(this.REFRESH_TOKEN_KEY, refreshToken);

		const expiryTime = Date.now() + (expiresIn * 1000);
		localStorage.setItem(this.TOKEN_EXPIRY_KEY, expiryTime.toString());

		if (DEBUG_MODE) console.log('Tokens stored, expires in', expiresIn, 'seconds');
	},

	getAccessToken() {
		return localStorage.getItem(this.ACCESS_TOKEN_KEY);
	},

	logout() {
		localStorage.removeItem(this.ACCESS_TOKEN_KEY);
		localStorage.removeItem(this.REFRESH_TOKEN_KEY);
		localStorage.removeItem(this.TOKEN_EXPIRY_KEY);
		if (DEBUG_MODE) console.log('Logged out, tokens cleared');
	}
};
