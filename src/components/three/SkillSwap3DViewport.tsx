import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type SceneVariant =
  | 'marketplace-prism'
  | 'sessions-bridge'
  | 'wallet-cosmos'
  | 'mentor-studio';

interface SkillSwap3DViewportProps {
  variant: SceneVariant;
  className?: string;
  accentValue?: number;
  label?: string;
  sublabel?: string;
  interactiveHint?: string;
  animate?: boolean;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

export function SkillSwap3DViewport({
  variant,
  className = '',
  accentValue = 0,
  label,
  sublabel,
  interactiveHint = 'Drag to orbit 3D · Scroll to zoom',
  animate = true,
}: SkillSwap3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const accentRef = useRef(accentValue);
  accentRef.current = accentValue;
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [boostSpin, setBoostSpin] = useState(false);
  const boostRef = useRef(false);
  boostRef.current = boostSpin;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      !animate ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(180, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    if (variant === 'sessions-bridge') {
      camera.position.set(0, 1.35, 6.4);
    } else if (variant === 'wallet-cosmos') {
      camera.position.set(0, 0.65, 5.4);
    } else if (variant === 'mentor-studio') {
      camera.position.set(2.4, 1.8, 4.9);
    } else {
      camera.position.set(2.2, 1.6, 4.4);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = animate && !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.minPolarAngle = Math.PI * 0.18;

    // 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.2);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
    rimLight.position.set(-4.5, 2.5, -4.5);
    scene.add(rimLight);

    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const createdTextures: THREE.Texture[] = [];
    let animTargets: {
      ring1?: THREE.Object3D;
      ring2?: THREE.Object3D;
      core?: THREE.Object3D;
      satellites?: THREE.Object3D[];
      cards?: THREE.Object3D[];
      particles?: THREE.Points;
    } = {};

    if (variant === 'marketplace-prism') {
      // Tactile 3D Skill Crystal + Brushed Obsidian & Neon Lime Gimbal
      const coreGeo = new THREE.IcosahedronGeometry(0.95, 0);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0xd4fa52,
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      heroGroup.add(coreMesh);

      const cageGeo = new THREE.IcosahedronGeometry(1.16, 0);
      const cageMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        wireframe: true,
        roughness: 0.35,
        metalness: 0.8,
      });
      const cageMesh = new THREE.Mesh(cageGeo, cageMat);
      heroGroup.add(cageMesh);

      const ring1Geo = new THREE.TorusGeometry(1.52, 0.045, 20, 72);
      const ring1Mat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        metalness: 0.9,
        roughness: 0.2,
      });
      const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
      ring1.rotation.x = Math.PI * 0.36;
      heroGroup.add(ring1);

      const ring2Geo = new THREE.TorusGeometry(1.78, 0.028, 16, 72);
      const ring2Mat = new THREE.MeshStandardMaterial({
        color: 0xfa4e2a,
        metalness: 0.65,
        roughness: 0.25,
        emissive: 0xfa4e2a,
        emissiveIntensity: 0.25,
      });
      const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
      ring2.rotation.y = Math.PI * 0.28;
      heroGroup.add(ring2);

      const satellites: THREE.Object3D[] = [];
      const satColors = [0x38bdf8, 0xfa4e2a, 0xa855f7, 0x10b981, 0xd4fa52, 0xf59e0b];
      satColors.forEach((col, i) => {
        const angle = (i / satColors.length) * Math.PI * 2;
        const satGeo = new THREE.OctahedronGeometry(0.16, 0);
        const satMat = new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.2,
          metalness: 0.6,
        });
        const sat = new THREE.Mesh(satGeo, satMat);
        sat.position.set(
          Math.cos(angle) * 1.9,
          Math.sin(angle * 2) * 0.45,
          Math.sin(angle) * 1.9
        );
        sat.userData.baseAngle = angle;
        heroGroup.add(sat);
        satellites.push(sat);
      });

      animTargets = { core: coreMesh, ring1, ring2, satellites };
    } else if (variant === 'sessions-bridge') {
      // Yuj-inspired 3D Luminous Peer Exchange Bridge (Left Skill Panel <-> Right Session Panel + Glowing Curved Arc)
      const panelGeo = new THREE.BoxGeometry(1.75, 1.25, 0.14);
      const leftPanelMat = new THREE.MeshPhysicalMaterial({
        color: 0x4f46e5,
        roughness: 0.22,
        metalness: 0.55,
        clearcoat: 0.9,
        emissive: 0x312e81,
        emissiveIntensity: 0.35,
      });
      const leftPanel = new THREE.Group();
      leftPanel.position.set(-1.95, 0.15, 0);
      leftPanel.rotation.y = 0.35;
      leftPanel.add(new THREE.Mesh(panelGeo, leftPanelMat));

      const leftTrim = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.22, 0.18),
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          roughness: 0.25,
          metalness: 0.7,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.4,
        })
      );
      leftTrim.position.set(0, 0.28, 0.04);
      leftPanel.add(leftTrim);
      heroGroup.add(leftPanel);

      const rightPanelMat = new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        roughness: 0.2,
        metalness: 0.5,
        clearcoat: 0.9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
      });
      const rightPanel = new THREE.Group();
      rightPanel.position.set(1.95, 0.15, 0);
      rightPanel.rotation.y = -0.35;
      rightPanel.add(new THREE.Mesh(panelGeo, rightPanelMat));

      const rightCore = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.08, 16, 36),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          roughness: 0.2,
          metalness: 0.8,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.55,
        })
      );
      rightCore.position.set(0, 0, 0.09);
      rightPanel.add(rightCore);
      heroGroup.add(rightPanel);

      // Glowing 3D bridge arc connecting mentor and learner cards
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.35, 0.15, 0.2),
        new THREE.Vector3(-0.45, 0.95, 0.65),
        new THREE.Vector3(0.45, -0.35, 0.55),
        new THREE.Vector3(1.35, 0.15, 0.2),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 48, 0.055, 16, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x6366f1,
        emissiveIntensity: 0.75,
        roughness: 0.15,
        metalness: 0.85,
      });
      heroGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

      // Center swap jewel
      const jewel = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshPhysicalMaterial({
          color: 0xf43f5e,
          emissive: 0xbe123c,
          emissiveIntensity: 0.35,
          roughness: 0.12,
          metalness: 0.4,
          clearcoat: 1.0,
        })
      );
      jewel.position.set(0, 0.28, 0.55);
      heroGroup.add(jewel);

      // Orbiting credit packets along bridge
      const satellites: THREE.Object3D[] = [];
      for (let i = 0; i < 4; i++) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 16, 16),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x22d3ee : 0xc084fc,
            emissive: i % 2 === 0 ? 0x06b6d4 : 0xa855f7,
            emissiveIntensity: 0.8,
          })
        );
        orb.userData.curve = curve;
        orb.userData.offset = i * 0.25;
        heroGroup.add(orb);
        satellites.push(orb);
      }

      // Base grid ring
      const baseRing = new THREE.Mesh(
        new THREE.RingGeometry(2.1, 2.22, 64),
        new THREE.MeshBasicMaterial({
          color: 0x6366f1,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.35,
        })
      );
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.position.y = -0.95;
      heroGroup.add(baseRing);

      animTargets = { core: jewel, cards: [leftPanel, rightPanel], satellites };
    } else if (variant === 'wallet-cosmos') {
      // Orbix Assessor-inspired Cosmic Magenta/Violet 3D Particle Sphere & Orbiting Credit Nodes
      const particleCount = 1100;
      const positions = new Float32Array(particleCount * 3);
      const colors = new Float32Array(particleCount * 3);
      const cA = new THREE.Color(0xf43f5e); // crimson rose
      const cB = new THREE.Color(0xa855f7); // violet
      const cC = new THREE.Color(0x38bdf8); // sky cyan
      const tmp = new THREE.Color();

      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < particleCount; i++) {
        const y = 1 - (i / (particleCount - 1)) * 2;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        const r = 1.62 + (i % 5) * 0.025;
        positions[i * 3] = Math.cos(theta) * radius * r;
        positions[i * 3 + 1] = y * r;
        positions[i * 3 + 2] = Math.sin(theta) * radius * r;

        const t = (y + 1) * 0.5;
        if (t < 0.5) {
          tmp.copy(cA).lerp(cB, t * 2);
        } else {
          tmp.copy(cB).lerp(cC, (t - 0.5) * 2);
        }
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }

      const ptGeo = new THREE.BufferGeometry();
      ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      ptGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const spriteTex = createSoftParticleTexture();
      createdTextures.push(spriteTex);

      const ptMat = new THREE.PointsMaterial({
        size: 0.11,
        map: spriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particles = new THREE.Points(ptGeo, ptMat);
      heroGroup.add(particles);

      // Inner luminous solid core
      const innerCore = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.68, 1),
        new THREE.MeshPhysicalMaterial({
          color: 0x3b0764,
          emissive: 0x9333ea,
          emissiveIntensity: 0.45,
          roughness: 0.18,
          metalness: 0.82,
          clearcoat: 1.0,
        })
      );
      heroGroup.add(innerCore);

      // Tilted glowing orbital rings
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.022, 16, 96),
        new THREE.MeshStandardMaterial({
          color: 0xe879f9,
          emissive: 0xc026d3,
          emissiveIntensity: 0.6,
          metalness: 0.9,
          roughness: 0.2,
        })
      );
      ring1.rotation.set(Math.PI * 0.35, 0.3, 0);
      heroGroup.add(ring1);

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.26, 0.018, 16, 96),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.5,
          metalness: 0.9,
          roughness: 0.2,
        })
      );
      ring2.rotation.set(-Math.PI * 0.25, -0.4, 0.2);
      heroGroup.add(ring2);

      // Orbiting credit coin nodes
      const satellites: THREE.Object3D[] = [];
      const coinColors = [0xf43f5e, 0x38bdf8, 0xa855f7, 0x10b981];
      coinColors.forEach((col, i) => {
        const ang = (i / coinColors.length) * Math.PI * 2;
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.18, 0.06, 24),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.35,
            metalness: 0.85,
            roughness: 0.18,
          })
        );
        coin.rotation.x = Math.PI / 2;
        coin.position.set(Math.cos(ang) * 2.15, Math.sin(ang) * 0.75, Math.sin(ang) * 2.15);
        coin.userData.baseAngle = ang;
        heroGroup.add(coin);
        satellites.push(coin);
      });

      animTargets = { particles, core: innerCore, ring1, ring2, satellites };
    } else {
      // 'mentor-studio' (Tubik Studio Deep Plum Frosted Glass Kinetic Sculpture)
      const knotGeo = new THREE.TorusKnotGeometry(0.85, 0.26, 128, 24, 2, 3);
      const knotMat = new THREE.MeshPhysicalMaterial({
        color: 0xa855f7,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.35,
        metalness: 0.72,
        roughness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const knot = new THREE.Mesh(knotGeo, knotMat);
      heroGroup.add(knot);

      // Outer precision glass rings
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.032, 20, 80),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.2,
        })
      );
      ring1.rotation.x = Math.PI * 0.42;
      heroGroup.add(ring1);

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.024, 16, 80),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.35,
          metalness: 0.8,
          roughness: 0.25,
        })
      );
      ring2.rotation.y = Math.PI * 0.33;
      heroGroup.add(ring2);

      // Orbiting 3D pillar bars (mirrors Tubik analytics bars in 3D!)
      const satellites: THREE.Object3D[] = [];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const barH = 0.35 + ((i * 3) % 5) * 0.16;
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.065, barH, 16),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xc084fc : 0x38bdf8,
            metalness: 0.6,
            roughness: 0.25,
          })
        );
        bar.position.set(Math.cos(ang) * 1.9, -0.5 + barH / 2, Math.sin(ang) * 1.9);
        bar.userData.baseAngle = ang;
        heroGroup.add(bar);
        satellites.push(bar);
      }

      animTargets = { core: knot, ring1, ring2, satellites };
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTime = performance.now();
    let renderBusy = false;
    let renderDirty = false;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateSceneAnimation(dt: number) {
      const speedMult = boostRef.current ? 2.4 : 1.0;
      elapsed += dt * speedMult;

      if (animTargets.core) {
        animTargets.core.rotation.y += dt * 0.48 * speedMult;
        animTargets.core.rotation.x += dt * 0.22 * speedMult;
      }
      if (animTargets.ring1) {
        animTargets.ring1.rotation.z += dt * 0.35 * speedMult;
      }
      if (animTargets.ring2) {
        animTargets.ring2.rotation.x -= dt * 0.28 * speedMult;
      }
      if (animTargets.particles) {
        animTargets.particles.rotation.y += dt * 0.16 * speedMult;
        animTargets.particles.rotation.x = Math.sin(elapsed * 0.35) * 0.12;
      }
      if (animTargets.cards) {
        animTargets.cards.forEach((card, idx) => {
          card.position.y = 0.15 + Math.sin(elapsed * 1.4 + idx * 1.8) * 0.12;
        });
      }
      if (animTargets.satellites) {
        animTargets.satellites.forEach((sat, idx) => {
          if (sat.userData.curve) {
            const curve = sat.userData.curve as THREE.CatmullRomCurve3;
            const t = (elapsed * 0.22 + (sat.userData.offset as number)) % 1;
            const pt = curve.getPointAt(t);
            sat.position.copy(pt);
          } else {
            const base = (sat.userData.baseAngle as number) ?? idx;
            const ang = base + elapsed * 0.45;
            const rad = variant === 'wallet-cosmos' ? 2.15 : 1.9;
            sat.position.x = Math.cos(ang) * rad;
            sat.position.z = Math.sin(ang) * rad;
            if (variant !== 'mentor-studio') {
              sat.position.y = Math.sin(ang * 2 + elapsed) * 0.42;
            }
            sat.rotation.y += dt * 1.1;
          }
        });
      }
      // Subtle float on hero group
      heroGroup.position.y = Math.sin(elapsed * 1.1) * 0.08;
    }

    function requestOnDemandRender() {
      if (disposed || renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestOnDemandRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.1, (nowMs - lastTime) / 1000);
      lastTime = nowMs;

      updateSceneAnimation(dt);
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (prefersReducedMotion) {
      controls.addEventListener('change', requestOnDemandRender);
      requestOnDemandRender();
    } else {
      tick();
    }

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(180, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (prefersReducedMotion) requestOnDemandRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposeObject3D(scene);
      createdTextures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [variant, animate]);

  if (webglUnavailable) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 p-6 text-center text-white ${className}`}
      >
        <div>
          <p className="font-display text-base font-bold">{label ?? 'SkillSwap 3D'}</p>
          <p className="mt-1 text-xs text-slate-300">{sublabel ?? 'Interactive 3D view'}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      onMouseEnter={animate ? () => setBoostSpin(true) : undefined}
      onMouseLeave={animate ? () => setBoostSpin(false) : undefined}
      className={`relative overflow-hidden ${className}`}
    >
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      {(label || sublabel) && (
        <div className="pointer-events-none absolute left-3.5 top-3.5 z-10 rounded-lg border border-white/15 bg-black/55 px-3 py-1.5 text-white">
          {label && (
            <p className="font-display text-xs font-semibold tracking-tight">
              {label}
            </p>
          )}
          {sublabel && (
            <p className="text-[11px] text-slate-300">{sublabel}</p>
          )}
        </div>
      )}
      <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 rounded-md bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white/80">
        {interactiveHint}
      </div>
    </div>
  );
}
