// js/interactions.js
(function () {
    'use strict';

    const FP = window.FigPal;

    function init() {
        if (FP.isInitialized) return;
        FP.isInitialized = true;

        // Register DOM elements
        FP.state.elements = {
            container: document.getElementById('figpal-container'),
            follower: document.getElementById('figpal-follower'),
            home: document.getElementById('figpal-home'),
            panelOverlay: document.getElementById('figpal-panel-overlay')
        };

        const { container, follower, home } = FP.state.elements;

        // Sprite Re-rendering handler
        const reRender = () => {
            follower.innerHTML = FP.sprite.assemble({
                ...FP.state.activePal,
                flipped: FP.state.isFlipped
            });
        };
        FP.on('sprite-update', reRender);

        // Update Namepost Text
        const setHomeText = (newName) => {
            const homeText = document.getElementById('figpal-home-text');
            if (homeText) {
                homeText.textContent = newName || "FigBot";
            }
        };

        FP.on('pal-name-changed', setHomeText);

        // Character Interactions
        follower.addEventListener('click', (e) => {
            e.stopPropagation();
            FP.panel.toggle(true);
        });

        // Signpost Interaction
        home.addEventListener('click', (e) => {
            e.stopPropagation();
            FP.panel.toggle(true);
        });

        // Initialize modules
        FP.panel.init();

        // Now that panel.init() loaded from localStorage, set text
        setHomeText(FP.state.activePal?.name);

        // Universal Media Lightbox Logic
        const initLightbox = () => {
            const lightbox = document.getElementById('video-lightbox');
            const lightboxVid = document.getElementById('lightbox-video');
            const lightboxImg = document.getElementById('lightbox-image');
            const closeBtn = document.querySelector('.lightbox-close');
            const articleVideos = document.querySelectorAll('article video');
            const articleImages = document.querySelectorAll('article img');

            if (!lightbox || !lightboxVid || !lightboxImg || !closeBtn) return;

            // Handle Video Click
            articleVideos.forEach(vid => {
                vid.addEventListener('click', () => {
                    const activeSource = vid.querySelector('source');
                    if (activeSource) {
                        lightboxImg.style.display = 'none';
                        lightboxVid.style.display = 'block';
                        lightboxVid.src = activeSource.getAttribute('src');
                        lightboxVid.load(); // Force browser to parse metadata
                        lightbox.style.display = 'flex';
                        lightbox.offsetHeight; // Force reflow
                        lightbox.classList.add('visible');
                        lightboxVid.play();
                    }
                });
            });

            // Handle Image Click
            articleImages.forEach(img => {
                img.addEventListener('click', () => {
                    lightboxVid.pause();
                    lightboxVid.src = '';
                    lightboxVid.style.display = 'none';
                    lightboxImg.style.display = 'block';
                    lightboxImg.src = img.getAttribute('src');
                    lightbox.style.display = 'flex';
                    lightbox.offsetHeight; // Force reflow
                    lightbox.classList.add('visible');
                });
            });

            const closeLightbox = () => {
                lightbox.classList.remove('visible');
                lightboxVid.pause();
                lightboxVid.src = '';
                lightboxImg.src = '';
                setTimeout(() => {
                    lightbox.style.display = 'none';
                }, 300);
            };

            closeBtn.addEventListener('click', closeLightbox);
            lightbox.addEventListener('click', (e) => {
                if (e.target === lightbox) {
                    closeLightbox();
                }
            });

            lightboxVid.addEventListener('click', (e) => e.stopPropagation());
            lightboxImg.addEventListener('click', (e) => e.stopPropagation());
        };

        initLightbox();

        FP.character.startAnimation();
        reRender();
    }

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
