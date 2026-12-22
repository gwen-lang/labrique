"use client";

// Realistic, rotatable 3D view of placed parts (three.js). Bricks get rounded
// edges, studs and a glossy plastic material; geometry is merged per colour so
// even an XL model draws in a handful of calls. Drag to turn, pinch or scroll
// to zoom; it turns slowly on its own until touched.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FACING, type PlacedBrick } from "@/lib/bricks";

const PLATE = 0.4; // one plate tall, in studs (8 mm pitch, 3.2 mm plate)
const GAP = 0.025; // seam between neighbouring parts
const STUD_R = 0.3;
const STUD_H = 0.2;

const TRANSPARENT = new Set(["47", "43"]);

export default function Bricks3D({
  bricks,
  colours,
  label,
  className,
  visible,
  highlightFrom,
  spin = true,
}: {
  bricks: PlacedBrick[];
  colours: Record<string, string>;
  label?: string;
  className?: string;
  /** Building instructions: show only the first `visible` parts... */
  visible?: number;
  /** ...and draw the parts before this index paler, so the new ones stand out. */
  highlightFrom?: number;
  spin?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<((visible: number, highlightFrom: number) => void) | null>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host || bricks.length === 0) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "none";

    const scene = new THREE.Scene();
    // Framing always uses the whole model, so the camera stays put while
    // the instructions add parts step by step.
    const size = modelSize(bricks);
    let current: ReturnType<typeof buildModel> | null = null;
    const show = (count: number, from: number) => {
      if (current) {
        scene.remove(current.group);
        current.dispose();
      }
      current = buildModel(bricks.slice(0, count), colours, from);
      current.group.position.set(-size.x / 2, 0, -size.z / 2);
      scene.add(current.group);
    };
    show(bricks.length, 0);
    stage.current = show;

    // Soft studio light: sky/ground fill, a key light with shadows, a rim light.
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    const reach = Math.max(size.x, size.z, size.y) * 1.2 + 4;
    key.position.set(reach * 0.6, reach * 1.2, reach * 0.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -reach;
    key.shadow.camera.right = key.shadow.camera.top = reach;
    key.shadow.camera.far = reach * 4;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe6ff, 0.8);
    rim.position.set(-reach, reach * 0.5, -reach);
    scene.add(rim);

    // A floor that only shows the shadow.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(reach * 6, reach * 6), new THREE.ShadowMaterial({ opacity: 0.18 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.001;
    floor.receiveShadow = true;
    scene.add(floor);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 1000);
    const radius = Math.max(size.x, size.z, size.y * 1.4);
    const target = new THREE.Vector3(0, size.y * 0.38, 0);
    camera.position.set(radius * 1.3, radius * 1.05, radius * 1.55);
    camera.lookAt(target);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = radius * 0.6;
    controls.maxDistance = radius * 5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.autoRotate = spin;
    controls.autoRotateSpeed = 0.8;
    const stopSpin = () => (controls.autoRotate = false);
    controls.addEventListener("start", stopSpin);

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    let frame = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.removeEventListener("start", stopSpin);
      controls.dispose();
      stage.current = null;
      current?.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [bricks, colours, spin]);

  useEffect(() => {
    stage.current?.(visible ?? bricks.length, highlightFrom ?? 0);
  }, [visible, highlightFrom, bricks]);

  return <div ref={ref} className={className} role="img" aria-label={label} />;
}

// ---------------------------------------------------------------------------

function modelSize(bricks: PlacedBrick[]) {
  const maxX = Math.max(...bricks.map((b) => b.x + b.w));
  const maxY = Math.max(...bricks.map((b) => b.y + b.l));
  const maxZ = Math.max(...bricks.map((b) => b.z + b.h));
  return new THREE.Vector3(maxX, maxZ * PLATE, maxY);
}

function buildModel(bricks: PlacedBrick[], colours: Record<string, string>, highlightFrom = 0) {
  const cache = new Map<string, THREE.BufferGeometry>();
  const shared = (key: string, make: () => THREE.BufferGeometry) => {
    let g = cache.get(key);
    if (!g) cache.set(key, (g = make()));
    return g;
  };
  // Big kits (thousands of parts) get simpler studs and edges to stay smooth.
  const big = bricks.length > 1500;
  const studGeo = shared("stud", () => {
    const g = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, big ? 10 : 20);
    g.translate(0, STUD_H / 2, 0);
    return g;
  });

  // Which stud positions are covered by a part sitting on top.
  const bottoms = new Set<string>();
  for (const b of bricks)
    for (let dx = 0; dx < b.w; dx++) for (let dy = 0; dy < b.l; dy++) bottoms.add(`${b.x + dx},${b.y + dy},${b.z}`);

  const pieces = new Map<string, THREE.BufferGeometry[]>();
  const add = (colour: string, geo: THREE.BufferGeometry, m: THREE.Matrix4) => {
    let g = geo.clone().applyMatrix4(m);
    // mergeGeometries needs every piece indexed the same way.
    if (g.index) g = g.toNonIndexed();
    const list = pieces.get(colour) ?? [];
    list.push(g);
    pieces.set(colour, list);
  };
  const studAt = (colour: string, x: number, y: number, top: number) => {
    add(colour, studGeo, new THREE.Matrix4().makeTranslation(x + 0.5, top, y + 0.5));
  };

  bricks.forEach((brick, index) => {
    // Parts from earlier steps get their own, paler material.
    const b = { ...brick, colourId: index < highlightFrom ? `${brick.colourId}|old` : brick.colourId };
    const h = b.h * PLATE;
    const y0 = b.z * PLATE;
    const top = y0 + h;
    const covered = (x: number, y: number) => bottoms.has(`${x},${y},${b.z + b.h}`);

    if (b.kind === "round") {
      const geo = shared("round", () => {
        const g = new THREE.CylinderGeometry(0.48, 0.48, 1, 24);
        g.translate(0, 0.5, 0);
        return g;
      });
      add(b.colourId, geo, new THREE.Matrix4().makeTranslation(b.x + 0.5, y0, b.y + 0.5).multiply(new THREE.Matrix4().makeScale(1, h, 1)));
      if (!covered(b.x, b.y)) studAt(b.colourId, b.x, b.y, top);
      return;
    }

    if (b.kind === "slope" && b.facing) {
      // Built facing +z (down towards +y in model coordinates), then turned.
      const [fx, fy] = FACING[b.facing];
      const along = fx !== 0 ? b.w : b.l; // 2
      const across = fx !== 0 ? b.l : b.w;
      const geo = shared(`slope-${across}`, () => slopeGeometry(across));
      const angle = fy > 0 ? 0 : fy < 0 ? Math.PI : fx > 0 ? Math.PI / 2 : -Math.PI / 2;
      const m = new THREE.Matrix4()
        .makeTranslation(b.x + b.w / 2, y0, b.y + b.l / 2)
        .multiply(new THREE.Matrix4().makeRotationY(angle))
        .multiply(new THREE.Matrix4().makeTranslation(-across / 2, 0, -along / 2));
      add(b.colourId, geo, m);
      // Studs on the high back row only.
      for (let dx = 0; dx < b.w; dx++)
        for (let dy = 0; dy < b.l; dy++) {
          const back = fy > 0 ? dy === 0 : fy < 0 ? dy === b.l - 1 : fx > 0 ? dx === 0 : dx === b.w - 1;
          if (back && !covered(b.x + dx, b.y + dy)) studAt(b.colourId, b.x + dx, b.y + dy, top);
        }
      return;
    }

    const geo = shared(`box-${b.w}-${b.l}-${b.h}`, () => {
      const g = big
        ? new THREE.BoxGeometry(b.w - GAP, h - GAP / 2, b.l - GAP)
        : new RoundedBoxGeometry(b.w - GAP, h - GAP / 2, b.l - GAP, 2, 0.035);
      g.translate(0, (h - GAP / 2) / 2, 0);
      return g;
    });
    add(b.colourId, geo, new THREE.Matrix4().makeTranslation(b.x + b.w / 2, y0, b.y + b.l / 2));
    for (let dx = 0; dx < b.w; dx++)
      for (let dy = 0; dy < b.l; dy++) if (!covered(b.x + dx, b.y + dy)) studAt(b.colourId, b.x + dx, b.y + dy, top);
  });

  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const merged: THREE.BufferGeometry[] = [];
  for (const [key, list] of pieces) {
    const geo = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!geo) continue;
    merged.push(geo);
    const [colour, old] = key.split("|");
    const clear = TRANSPARENT.has(colour);
    const color = new THREE.Color(colours[colour] ?? "#999999");
    if (old) color.lerp(new THREE.Color("#ffffff"), 0.55);
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: clear ? 0.05 : 0.32,
      metalness: 0,
      clearcoat: clear ? 0 : 0.35,
      clearcoatRoughness: 0.25,
      transparent: clear,
      opacity: clear ? 0.55 : 1,
    });
    materials.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return {
    group,
    dispose: () => {
      merged.forEach((g) => g.dispose());
      cache.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/** A 45° slope, `across` studs wide and 2 deep, high side at z = 0. */
function slopeGeometry(across: number) {
  const h = 3 * PLATE;
  const shape = new THREE.Shape();
  // Profile in (z, y): back full height for one stud, then down to one plate.
  shape.moveTo(GAP / 2, 0);
  shape.lineTo(2 - GAP / 2, 0);
  shape.lineTo(2 - GAP / 2, PLATE);
  shape.lineTo(1, h - GAP / 2);
  shape.lineTo(GAP / 2, h - GAP / 2);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: across - GAP, bevelEnabled: false });
  // Shape x -> model z, extrusion (shape z) -> model x (mirrored, so the
  // transform keeps faces pointing outwards).
  g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, across - GAP / 2, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  g.computeVertexNormals();
  return g;
}
