import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

const FOV_FACTOR = 2 * Math.tan(Math.PI / 8);

export function createCSS3DLayer(overlayEl) {
  const renderer = new CSS3DRenderer({ element: overlayEl });
  overlayEl.style.overflow = 'clip';
  overlayEl.style.pointerEvents = 'none';

  const scene = new THREE.Scene();

  const cardEl = document.createElement('div');
  cardEl.className = 'stage-css3d-content';
  cardEl.style.pointerEvents = 'none';

  const leadEl = document.createElement('p');
  leadEl.className = 'stage-lead';
  const proseEl = document.createElement('p');
  proseEl.className = 'stage-prose';
  const chipsEl = document.createElement('div');
  chipsEl.className = 'stage-chips';

  cardEl.append(leadEl, proseEl, chipsEl);

  const object = new CSS3DObject(cardEl);
  object.element.style.pointerEvents = 'none';
  object.element.style.userSelect = 'text';
  scene.add(object);

  const distance = 5.15;

  return {
    get proseEl() { return proseEl; },
    get leadEl() { return leadEl; },
    get cardEl() { return cardEl; },
    setContent({ lead = '', prose = '', body = '', chips = [], useCustomColors = false, leadColor = '', bodyColor = '' }) {
      const bodyText = body || prose || '';
      leadEl.textContent = lead || '';
      leadEl.hidden = !lead;
      proseEl.textContent = bodyText;
      proseEl.hidden = !bodyText;

      if (useCustomColors && leadColor) cardEl.style.setProperty('--stage-lead-color', leadColor);
      else cardEl.style.removeProperty('--stage-lead-color');
      if (useCustomColors && bodyColor) cardEl.style.setProperty('--stage-body-color', bodyColor);
      else cardEl.style.removeProperty('--stage-body-color');

      chipsEl.innerHTML = '';
      if (Array.isArray(chips) && chips.length) {
        chips.forEach((label) => {
          const pill = document.createElement('span');
          pill.className = 'stage-chip';
          pill.textContent = label;
          chipsEl.append(pill);
        });
        chipsEl.hidden = false;
      } else {
        chipsEl.hidden = true;
      }
    },
    resize(width, height) {
      renderer.setSize(width, height);
      const scale = (FOV_FACTOR * distance) / Math.max(1, height);
      object.scale.setScalar(scale);
    },
    frame(camera, { opacity = 1, pointer, time, titleX = 0, hasArtifact = false }) {
      const worldH = FOV_FACTOR * distance;
      const yPos = hasArtifact ? -worldH * 0.258 : -worldH * 0.135;
      object.position.set(titleX * 0.35, yPos, 0.85);
      object.rotation.set(
        -0.025 + pointer.y * 0.022,
        -pointer.x * 0.038,
        0.004 * Math.sin(time * 0.43)
      );
      cardEl.style.opacity = String(Math.max(0, Math.min(1, opacity)));
      cardEl.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
      renderer.render(scene, camera);
    },
    dispose() {
      scene.remove(object);
      cardEl.remove();
    },
  };
}
