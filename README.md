# Lethabo Letsoalo | Software engineering portfolio

[View the portfolio](https://lethabocodes.github.io/)

I’m a full-stack software engineer in Cape Town. My work at DigiOutsource focuses on .NET backend services, event-driven integrations and supporting distributed applications in production.

The site covers my progression from graduate to Software Engineer I, the Graduate Innovation Challenge, practical engineering skills and my approach to coding agents. Selected projects include Nabbit, Hair by Emy, TuToR, PAYU and HIKE.

## Local preview

Run `python -m http.server 8000 --bind 127.0.0.1` from this directory and open [the local site](http://127.0.0.1:8000/). GitHub Pages serves the files directly. No package installation or build step is required.

- `index.html` holds the content, metadata and native disclosure elements.
- `styles.css` defines the layout, responsive behaviour and motion preferences.
- `portfolio.js` enhances navigation, carousel controls and the optional GitHub update date.
- `profile.png` is the original portrait and social preview. The two WebP sizes are used on the page.

## Motion

The three decorative layers in `motion/motion.css` start with WebP stills rendered at time zero. The portrait and text stay in the HTML. `motion/motion.js` manages visibility, pointer easing, resolution and the navigation playback control. Reduced motion starts paused. Without WebGL 2 the stills remain visible.

`motion/renderer.js` shares one canvas across the visible sections. Edit the parametric surfaces, lighting and particle field in `motion/scenes.js`. The local `three.module.js` bundle contains the Three.js 0.180.0 exports imported by these two files, built with esbuild 0.25.10 using `--bundle --minify --format=esm`. Keep the accompanying MIT license when updating it.

When editing, check keyboard navigation, the mobile menu, skill disclosures, horizontal previews and reduced motion. Verify external links and project status before publishing.

[GitHub](https://github.com/LethaboCodes) · [LinkedIn](https://www.linkedin.com/in/lethabo07/) · [Email](mailto:simonletsoalo70@gmail.com)
