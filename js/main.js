// Entry point. Later deliveries bootstrap the store, the audio engine and the components from here.

// Lets automated browser tests wait until the page's scripts have run, instead of guessing with timeouts.
document.documentElement.dataset.appReady = "true";
