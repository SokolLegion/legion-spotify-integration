const DEBUG_MODE = true;

const EmojiAnimator = {
	emojis: [],
	container: null,
	animationClasses: [
		'animate-bounce',
		'animate-spin-bounce',
		'animate-wiggle',
		'animate-float',
		'animate-pulse',
		'animate-sway'
	],

	initialize() {
		if (DEBUG_MODE) console.log('Initializing emoji animator...');
		this.container = document.getElementById('emojiContainer');
		this.createEmojis();
	},

	createEmojis() {
		this.clearEmojis();

		const count = CONFIG.overlay.emojiCount;
		const availableEmojis = CONFIG.overlay.emojis;

		for (let i = 0; i < count; i++) {
			const emoji = document.createElement('div');
			emoji.className = 'dancing-emoji';

			const randomEmoji = availableEmojis[Math.floor(Math.random() * availableEmojis.length)];
			emoji.textContent = randomEmoji;

			const randomAnimation = this.animationClasses[Math.floor(Math.random() * this.animationClasses.length)];
			emoji.classList.add(randomAnimation);

			const randomX = Math.random() * 80 + 10;
			const randomY = Math.random() * 80 + 10;
			emoji.style.left = `${randomX}%`;
			emoji.style.top = `${randomY}%`;

			const randomDelay = Math.random() * 1;
			emoji.style.animationDelay = `${randomDelay}s`;

			const sizeVariation = 0.7 + Math.random() * 0.6;
			emoji.style.fontSize = `${40 * sizeVariation}px`;

			this.container.appendChild(emoji);
			this.emojis.push(emoji);

			if (DEBUG_MODE) console.log(`Created emoji ${i + 1}:`, randomEmoji, 'with animation:', randomAnimation);
		}
	},

	clearEmojis() {
		this.emojis.forEach(emoji => emoji.remove());
		this.emojis = [];
	},

	onTrackChange(tempo) {
		if (DEBUG_MODE) console.log('Track changed, tempo:', tempo);

		this.emojis.forEach(emoji => {
			const randomAnimation = this.animationClasses[Math.floor(Math.random() * this.animationClasses.length)];

			emoji.className = 'dancing-emoji';
			emoji.classList.add(randomAnimation);

			this.setAnimationSpeed(emoji, tempo);
		});
	},

	setAnimationSpeed(emoji, tempo) {
		let speed;

		if (typeof tempo === 'number') {
			if (tempo < 90) {
				speed = CONFIG.overlay.animationSpeed.slow;
			} else if (tempo > 140) {
				speed = CONFIG.overlay.animationSpeed.fast;
			} else {
				speed = CONFIG.overlay.animationSpeed.normal;
			}
		} else {
			speed = CONFIG.overlay.animationSpeed[tempo] || CONFIG.overlay.animationSpeed.normal;
		}

		const variation = 0.8 + Math.random() * 0.4;
		emoji.style.animationDuration = `${speed * variation}ms`;

		if (DEBUG_MODE) console.log('Set animation speed:', speed, 'ms with variation:', variation);
	},

	stop() {
		if (DEBUG_MODE) console.log('Stopping emoji animations...');
		this.emojis.forEach(emoji => {
			emoji.style.animationPlayState = 'paused';
		});
	},

	resume() {
		if (DEBUG_MODE) console.log('Resuming emoji animations...');
		this.emojis.forEach(emoji => {
			emoji.style.animationPlayState = 'running';
		});
	}
};
