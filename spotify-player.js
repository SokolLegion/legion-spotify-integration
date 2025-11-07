const SpotifyPlayer = {
	currentTrackId: null,
	pollInterval: null,
	progressInterval: null,
	currentProgress: 0,
	trackDuration: 0,
	lastUpdateTime: 0,

	start() {
		if (DEBUG_MODE) console.log('Starting Spotify player...');
		this.fetchCurrentTrack();
		this.pollInterval = setInterval(() => {
			this.fetchCurrentTrack();
		}, CONFIG.overlay.refreshInterval);
	},

	stop() {
		if (this.pollInterval) {
			clearInterval(this.pollInterval);
			this.pollInterval = null;
		}
		if (this.progressInterval) {
			clearInterval(this.progressInterval);
			this.progressInterval = null;
		}
	},

	async fetchCurrentTrack() {
		const token = SpotifyAuth.getAccessToken();
		if (!token) {
			if (DEBUG_MODE) console.log('No access token available');
			return;
		}

		try {
			const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
				headers: {
					'Authorization': `Bearer ${token}`
				}
			});

			if (res.status === 204 || res.status === 202) {
				this.handleNoTrack();
				return;
			}

			if (res.status === 401) {
				if (DEBUG_MODE) console.log('Token expired, refreshing...');
				await SpotifyAuth.refreshAccessToken();
				return;
			}

			if (!res.ok) throw new Error(`API request failed: ${res.status}`);

			const state = await res.json();
			this.handleTrackData(state);
		} catch (error) {
			console.error('Error fetching current track:', error);
		}
	},

	handleTrackData(state) {
		if (!state || !state.item) {
			this.handleNoTrack();
			return;
		}

		const track = state.item;
		const trackId = track.id;
		const isNew = trackId !== this.currentTrackId;

		if (isNew) {
			if (DEBUG_MODE) console.log('New track detected:', track.name);
			this.currentTrackId = trackId;
			this.updateUI(track, state.progress_ms, state.is_playing);
		}

		this.currentProgress = state.progress_ms;
		this.trackDuration = track.duration_ms;
		this.lastUpdateTime = Date.now();

		if (state.is_playing) {
			this.startProgressAnimation();
			if (window.AudioVisualizer) AudioVisualizer.resume();
		} else {
			this.stopProgressAnimation();
			if (window.AudioVisualizer) AudioVisualizer.pause();
		}

		this.updateProgressBar();
	},

	handleNoTrack() {
		if (DEBUG_MODE) console.log('No track currently playing');
		document.getElementById('songTitle').textContent = 'No song playing';
		document.getElementById('artistName').textContent = 'Play something on Spotify';
		document.getElementById('albumArt').src = '';
		this.currentTrackId = null;
		this.stopProgressAnimation();

		if (window.AudioVisualizer) {
			AudioVisualizer.applySpotifyAudioFeatures({ energy: 0.1, tempo: 60, loudness: -60 });
			AudioVisualizer.setBeats([]);
			AudioVisualizer.pause();
		}
	},

	updateUI(track, progressMs, isPlaying) {
		const songTitle = document.getElementById('songTitle');
		const artistName = document.getElementById('artistName');
		const albumArt = document.getElementById('albumArt');

		songTitle.classList.add('fade-out');
		artistName.classList.add('fade-out');

		setTimeout(() => {
			songTitle.textContent = track.name;
			artistName.textContent = track.artists.map(artist => artist.name).join(', ');

			if (track.album.images.length > 0) {
				albumArt.src = track.album.images[0].url;
			}

			songTitle.classList.remove('fade-out');
			artistName.classList.remove('fade-out');
			songTitle.classList.add('fade-in');
			artistName.classList.add('fade-in');

			setTimeout(() => {
				songTitle.classList.remove('fade-in');
				artistName.classList.remove('fade-in');
			}, 500);
		}, 500);

		if (DEBUG_MODE) console.log('UI updated:', track.name, '-', track.artists[0].name);
	},

	startProgressAnimation() {
		this.stopProgressAnimation();

		this.progressInterval = setInterval(() => {
			const elapsed = Date.now() - this.lastUpdateTime;
			this.currentProgress += elapsed;
			this.lastUpdateTime = Date.now();

			this.updateProgressBar();

			if (window.AudioVisualizer) {
				AudioVisualizer.updatePlaybackPosition(this.currentProgress);
			}
		}, 100);
	},

	stopProgressAnimation() {
		if (this.progressInterval) {
			clearInterval(this.progressInterval);
			this.progressInterval = null;
		}
	},

	updateProgressBar() {
		if (!CONFIG.overlay.showProgressBar) return;

		const progressBar = document.getElementById('progressBar');
		const percentage = (this.currentProgress / this.trackDuration) * 100;
		progressBar.style.width = `${Math.min(percentage, 100)}%`;
	}
};
