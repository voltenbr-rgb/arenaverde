import * as THREE from "three";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";

const MODEL_URL = "/models/merkava_mk4.glb";
const SPRITE_SIZE = 256;
const SPRITE_WORLD_SIZE = 64;

export async function createMerkavaCanvasRenderer() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE_SIZE;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(1);
  renderer.setSize(SPRITE_SIZE, SPRITE_SIZE, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-SPRITE_WORLD_SIZE/2, SPRITE_WORLD_SIZE/2, SPRITE_WORLD_SIZE/2, -SPRITE_WORLD_SIZE/2, .1, 180);
  camera.position.set(0, 29, 42);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xe4edda, 0x30382b, 2.0));
  const key = new THREE.DirectionalLight(0xfff1d5, 2.8);
  key.position.set(-18, 35, 22);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9db7d0, 1.0);
  fill.position.set(20, 16, -18);
  scene.add(fill);

  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  const source = gltf.scene;
  source.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = false;
      node.receiveShadow = false;
      if (node.material) {
        node.material = node.material.clone();
        node.material.roughness = Math.max(.48, node.material.roughness ?? .7);
      }
    }
  });

  // O arquivo GLB usa X como comprimento, Y como largura e Z como altura.
  // Converte para Y vertical e Z longitudinal, compatível com Three.js.
  const axis = new THREE.Group();
  axis.rotation.set(0, 0, 0);
  const basis = new THREE.Matrix4().set(
    0, 1, 0, 0,
    0, 0, 1, 0,
    1, 0, 0, 0,
    0, 0, 0, 1
  );
  axis.quaternion.setFromRotationMatrix(basis);
  axis.add(source);
  axis.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(axis);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.z) || size.z < .01) throw new Error("Dimensões inválidas no GLB do Merkava.");
  const modelScale = 40 / size.z;
  axis.scale.setScalar(modelScale);
  axis.position.y = -bounds.min.y * modelScale;
  axis.updateMatrixWorld(true);

  const turretNodes = [];
  const barrelNodes = [];
  source.traverse((node) => {
    if (!node.isMesh) return;
    const name = (node.name || "").toLowerCase();
    const mg = /(machine|(^|[_ -])mg([_ -]|$))/.test(name);
    if (!mg && /(barrel|muzzle|gun_tube|cannon_tube)/.test(name)) barrelNodes.push(node);
    if (/(turret|mantlet|cannon|muzzle|barrel|machine|(^|[_ -])mg([_ -]|$)|hatch|periscope|antenna|sensor|smoke|cupola|rcws)/.test(name)) turretNodes.push(node);
  });
  const turretBounds = new THREE.Box3().makeEmpty();
  const barrelBounds = new THREE.Box3().makeEmpty();
  for (const node of turretNodes) {
    if (barrelNodes.includes(node)) continue;
    node.updateWorldMatrix(true, false);
    turretBounds.union(new THREE.Box3().setFromObject(node));
  }
  for (const node of barrelNodes) {
    node.updateWorldMatrix(true, false);
    barrelBounds.union(new THREE.Box3().setFromObject(node));
  }
  if (turretBounds.isEmpty()) throw new Error("Não foi possível localizar a torre no GLB.");
  const modelRoot = new THREE.Group();
  modelRoot.rotation.y = Math.PI / 2;
  modelRoot.add(axis);
  scene.add(modelRoot);

  const center = turretBounds.getCenter(new THREE.Vector3());
  const pivot = new THREE.Group();
  pivot.position.copy(center);
  scene.add(pivot);
  let barrelPivot = null;
  if (!barrelBounds.isEmpty()) {
    const bc = barrelBounds.getCenter(new THREE.Vector3());
    barrelPivot = new THREE.Group();
    barrelPivot.position.copy(bc);
    pivot.add(barrelPivot);
  }
  scene.updateMatrixWorld(true);
  for (const node of turretNodes) {
    if (barrelPivot && barrelNodes.includes(node)) barrelPivot.attach(node);
    else pivot.attach(node);
  }
  const originalModelRoot = new THREE.Group();
  // Keep the static hull separate from the rotating turret.
  originalModelRoot.add(modelRoot);
  scene.add(originalModelRoot);
  pivot.rotation.y = 0;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(22, 40),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .015;
  scene.add(shadow);

  const damageTint = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0, wireframe: true })
  );
  scene.add(damageTint);

  let disposed = false;
  return {
    draw(ctx, M, hk, tank, cfg, fl = 0) {
      if (disposed) return false;
      // O casco permanece apontado para a frente do espaço local; a câmera 2D
      // gira o sprite pelo ângulo de movimento. A torre acompanha a mira real.
      pivot.rotation.y = -(tank.tur - tank.ang);
      if (barrelPivot) barrelPivot.position.z = barrelBounds.getCenter(new THREE.Vector3()).z + Math.max(0, tank.rec || 0) * 1.2;
      shadow.material.opacity = .26 + Math.min(.18, Math.abs(tank.speed || 0) / 250);
      renderer.render(scene, camera);
      ctx.save();
      ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
      ctx.translate(tank.x, tank.y);
      ctx.rotate(tank.ang);
      ctx.drawImage(canvas, -SPRITE_WORLD_SIZE/2, -SPRITE_WORLD_SIZE/2, SPRITE_WORLD_SIZE, SPRITE_WORLD_SIZE);
      if (fl > 0) {
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = `rgba(255,55,35,${Math.min(.22, fl * .12)})`;
        ctx.fillRect(-SPRITE_WORLD_SIZE/2, -SPRITE_WORLD_SIZE/2, SPRITE_WORLD_SIZE, SPRITE_WORLD_SIZE);
      }
      ctx.restore();
      return true;
    },
    dispose() { disposed = true; renderer.dispose(); }
  };
}
