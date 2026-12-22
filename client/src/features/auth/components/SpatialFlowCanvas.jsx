import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '@/utils/motion';
import { StaticFlowIllustration } from './StaticFlowIllustration';

function createRoundedPlate(width, height, depth, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geometry.center();
  return geometry;
}

function canUseWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (prefersReducedMotion()) return false;
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

export default function SpatialFlowCanvas() {
  const hostRef = useRef(null);
  const [supported, setSupported] = useState(canUseWebGL);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !supported) return undefined;

    let renderer;
    const disposables = [];
    const register = (resource) => {
      disposables.push(resource);
      return resource;
    };

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setSupported(false);
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(host.clientWidth || 520, host.clientHeight || 400);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'spatial-canvas-el';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (host.clientWidth || 520) / (host.clientHeight || 400),
      0.1,
      100,
    );
    camera.position.set(0.3, 0.35, 7.6);

    // Studio 3-point lighting
    const ambient = new THREE.AmbientLight(0xd1fae5, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(4, 6, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x34d399, 1.25);
    rimLight.position.set(-5, -2, 3);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xfbbf24, 0.35, 22);
    warmFill.position.set(4.5, -2.5, 6);
    scene.add(warmFill);

    const cluster = new THREE.Group();
    cluster.rotation.set(0.18, -0.32, 0.04);
    scene.add(cluster);

    // Three column rails (subtle translucent glass slabs)
    const railGeo = register(createRoundedPlate(1.48, 3.2, 0.08, 0.1));
    const railMat = register(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f2b24,
        metalness: 0.12,
        roughness: 0.32,
        transparent: true,
        opacity: 0.62,
        clearcoat: 0.6,
        clearcoatRoughness: 0.25,
      }),
    );
    const railEdgeMat = register(
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.26 }),
    );
    const railEdgesGeo = register(new THREE.EdgesGeometry(railGeo, 25));

    const columnConfigs = [
      { x: -1.72, z: -0.25, y: -0.08 },
      { x: 0, z: 0.18, y: 0.06 },
      { x: 1.72, z: -0.18, y: -0.04 },
    ];

    columnConfigs.forEach((col) => {
      const mesh = new THREE.Mesh(railGeo, railMat);
      mesh.position.set(col.x, col.y, col.z);
      const wire = new THREE.LineSegments(railEdgesGeo, railEdgeMat);
      mesh.add(wire);
      cluster.add(mesh);
    });

    // Floating Kanban task cards
    const cardGeo = register(createRoundedPlate(1.22, 0.72, 0.09, 0.07));
    const cardEdgesGeo = register(new THREE.EdgesGeometry(cardGeo, 25));
    const cardMat = register(
      new THREE.MeshPhysicalMaterial({
        color: 0x16382f,
        metalness: 0.08,
        roughness: 0.24,
        clearcoat: 0.8,
        clearcoatRoughness: 0.18,
      }),
    );
    const highlightCardMat = register(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f766e,
        metalness: 0.14,
        roughness: 0.2,
        clearcoat: 0.9,
        clearcoatRoughness: 0.14,
      }),
    );
    const cardEdgeMat = register(
      new THREE.LineBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.4 }),
    );

    const badgeGeo = register(createRoundedPlate(0.28, 0.08, 0.03, 0.02));
    const badgeMaterials = {
      emerald: register(new THREE.MeshBasicMaterial({ color: 0x34d399 })),
      amber: register(new THREE.MeshBasicMaterial({ color: 0xfbbf24 })),
      coral: register(new THREE.MeshBasicMaterial({ color: 0xfb7185 })),
      slate: register(new THREE.MeshBasicMaterial({ color: 0x94a3b8 })),
    };

    const barGeo = register(new THREE.BoxGeometry(0.76, 0.055, 0.02));
    const barMat = register(
      new THREE.MeshBasicMaterial({ color: 0xd1fae5, transparent: true, opacity: 0.55 }),
    );

    const cardsData = [
      { x: -1.72, y: 0.88, z: -0.02, tone: 'slate', phase: 0.2 },
      { x: -1.72, y: -0.02, z: 0.02, tone: 'amber', phase: 1.4 },
      { x: -1.72, y: -0.92, z: -0.02, tone: 'emerald', phase: 2.3 },
      { x: 0, y: 0.92, z: 0.44, tone: 'coral', phase: 0.8, highlight: true },
      { x: 0, y: -0.02, z: 0.42, tone: 'emerald', phase: 1.9 },
      { x: 1.72, y: 0.88, z: 0.05, tone: 'emerald', phase: 1.1 },
      { x: 1.72, y: -0.02, z: 0.04, tone: 'amber', phase: 2.8 },
    ];

    const animatedCards = cardsData.map((cfg) => {
      const card = new THREE.Group();
      const body = new THREE.Mesh(cardGeo, cfg.highlight ? highlightCardMat : cardMat);
      const outline = new THREE.LineSegments(cardEdgesGeo, cardEdgeMat);
      body.add(outline);
      card.add(body);

      const pill = new THREE.Mesh(badgeGeo, badgeMaterials[cfg.tone]);
      pill.position.set(-0.34, 0.16, 0.068);
      card.add(pill);

      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(-0.1, -0.06, 0.066);
      card.add(bar);

      card.position.set(cfg.x, cfg.y, cfg.z);
      cluster.add(card);
      return { card, baseY: cfg.y, baseZ: cfg.z, phase: cfg.phase };
    });

    // Subtle flow arc connecting columns
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.72, 1.35, -0.05),
      new THREE.Vector3(0, 1.65, 0.45),
      new THREE.Vector3(1.72, 1.3, 0.02),
    ]);
    const arcGeo = register(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)));
    const arcMat = register(
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.32 }),
    );
    cluster.add(new THREE.Line(arcGeo, arcMat));

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
    };

    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    let isVisible = true;
    let isInViewport = true;
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isInViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(host);

    const onVisibilityChange = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible || !isInViewport) return;

      const t = (now - startTime) * 0.001;
      const targetRotY = -0.32 + pointerX * 0.16 + Math.sin(t * 0.35) * 0.04;
      const targetRotX = 0.18 - pointerY * 0.1 + Math.cos(t * 0.28) * 0.03;
      cluster.rotation.y += (targetRotY - cluster.rotation.y) * 0.06;
      cluster.rotation.x += (targetRotX - cluster.rotation.x) * 0.06;

      for (const item of animatedCards) {
        item.card.position.y = item.baseY + Math.sin(t * 1.15 + item.phase) * 0.045;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      for (const resource of disposables) {
        resource.dispose?.();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [supported]);

  return (
    <div ref={hostRef} className="spatial-canvas-wrap">
      {!supported && <StaticFlowIllustration />}
    </div>
  );
}
