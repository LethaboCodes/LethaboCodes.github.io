import { WebGLRenderer, Scene, OrthographicCamera, Vector2 } from './three.module.js';
import { createArtwork } from './scenes.js?v=8';

export function studio(low) {
    const renderer = new WebGLRenderer({
        alpha: false, antialias: !low, powerPreference: 'low-power'
    });
    const canvas = renderer.domElement;
    const camera = new OrthographicCamera();
    const scene = new Scene();
    const uniforms = {
        t: { value: 0 }, tilt: { value: new Vector2() },
        pixel: { value: 1 }, compact: { value: 0 }, frameScale: { value: 1 }
    };
    // Allocate on first view and reuse compiled materials on return trips.
    const artworks = new Map();
    let art;

    function configure(name, width, height, ratio, compact, frameScale = 1) {
        if (art?.name !== name) {
            if (art) scene.remove(art);
            art = artworks.get(name);
            if (!art) {
                art = createArtwork(name, low, uniforms);
                art.name = name;
                artworks.set(name, art);
            }
            scene.add(art);
            renderer.setClearColor(name === 'hero' ? 0xf0f0f0 : 0x000000);
        }
        renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false);
        uniforms.pixel.value = ratio * Math.min(1.2, width / (low ? 360 : 490));
        uniforms.compact.value = compact ? 1 : 0;
        uniforms.frameScale.value = frameScale;
    }

    function draw(time, x, y) {
        uniforms.t.value = time;
        uniforms.tilt.value.set(x, y);
        renderer.render(scene, camera);
    }

    function dispose() {
        for (const object of artworks.values()) {
            object.geometry.dispose();
            object.material.dispose();
        }
        artworks.clear();
        scene.clear();
        renderer.dispose();
        canvas.remove();
    }
    return { canvas, configure, draw, dispose };
}
