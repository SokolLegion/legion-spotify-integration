const DEBUG_MODE = true;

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
			const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
				headers: {
					'Authorization': `Bearer ${token}`
				}
			});

			if (response.status === 204 || response.status === 202) {
				this.handleNoTrackPlaying();
				return;
			}

			if (response.status === 401) {
				if (DEBUG_MODE) console.log('Token expired, refreshing...');
				await SpotifyAuth.refreshAccessToken();
				return;
			}

			if (!response.ok) {
				throw new Error(`API request failed: ${response.status}`);
			}

			const data = await response.json();
			this.handleTrackData(data);
		} catch (error) {
			console.error('Error fetching current track:', error);
		}
	},

	handleTrackData(data) {
		if (!data || !data.item) {
			this.handleNoTrackPlaying();
			return;
		}

		const track = data.item;
		const trackId = track.id;
		const isNewTrack = trackId !== this.currentTrackId;

		if (isNewTrack) {
			if (DEBUG_MODE) console.log('New track detected:', track.name);
			this.currentTrackId = trackId;
			this.updateUI(track, data.progress_ms, data.is_playing);

			if (window.EmojiAnimator) {
				const tempo = this.estimateTempo(track);
				EmojiAnimator.onTrackChange(tempo);
			}
		}

		this.currentProgress = data.progress_ms;
		this.trackDuration = track.duration_ms;
		this.lastUpdateTime = Date.now();

		if (data.is_playing) {
			this.startProgressAnimation();
		} else {
			this.stopProgressAnimation();
		}

		this.updateProgressBar();
	},

	handleNoTrackPlaying() {
		if (DEBUG_MODE) console.log('No track currently playing');
		document.getElementById('songTitle').textContent = 'No song playing';
		document.getElementById('artistName').textContent = 'Play something on Spotify';
		document.getElementById('albumArt').src = '';
		this.currentTrackId = null;
		this.stopProgressAnimation();

		if (window.EmojiAnimator) {
			EmojiAnimator.stop();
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
	},

	estimateTempo(track) {
		if (track.tempo) {
			return track.tempo;
		}

		const artistNames = track.artists.map(a => a.name.toLowerCase()).join(' ');
		const trackName = track.name.toLowerCase();

		if (artistNames.includes('metal') || trackName.includes('metal')) {
			return 'fast';
		} else if (artistNames.includes('lofi') || trackName.includes('chill') || trackName.includes('slow')) {
			return 'slow';
		}

		return 'normal';
	}
};
