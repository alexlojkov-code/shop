"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { Html, OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import { materialOf, wallLength, type Opening, type Room, type Surface } from "@/lib/room";
import { patternFor } from "./texture";
import { targetSurfaces, useRoom } from "./store";
import type { VisProduct } from "./types";

const DEFAULTS: Record<"floor" | "wall" | "ceiling", string> = { floor: "#b9b6b0", wall: "#ecebe7", ceiling: "#f7f7f5" };
const texCache = new Map<number, THREE.CanvasTexture>();

function textureFor(p: VisProduct) {
  let t = texCache.get(p.id);
  if (!t) {
    const pat = patternFor(p);
    t = new THREE.CanvasTexture(pat.canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // UV поверхностей — в метрах, поэтому повтор = 1000 мм / размер раппорта.
    t.repeat.set(1000 / pat.unitW, 1000 / pat.unitH);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texCache.set(p.id, t);
  }
  return t;
}

/** Положение стены: локальная X — слева направо, если стоять в комнате лицом к стене; +Z — внутрь комнаты. */
function wallFrame(r: Room, wall: number): { position: [number, number, number]; rotY: number } {
  const { w, l } = r;
  return [
    { position: [-w / 2, 0, -l / 2] as [number, number, number], rotY: 0 },
    { position: [w / 2, 0, -l / 2] as [number, number, number], rotY: -Math.PI / 2 },
    { position: [w / 2, 0, l / 2] as [number, number, number], rotY: Math.PI },
    { position: [-w / 2, 0, l / 2] as [number, number, number], rotY: Math.PI / 2 },
  ][wall];
}

function SurfaceMaterial({ product, kind, active }: { product?: VisProduct; kind: "floor" | "wall" | "ceiling"; active: boolean }) {
  const map = product ? textureFor(product) : null;
  const rough = product ? 1 - Math.min(0.85, product.gloss) * 0.75 : 0.9;
  return (
    <meshStandardMaterial
      key={product?.id ?? "none"}
      map={map}
      color={map ? "#ffffff" : DEFAULTS[kind]}
      roughness={rough}
      metalness={0}
      emissive={active ? "#f2c230" : "#000000"}
      emissiveIntensity={active ? 0.08 : 0}
      side={THREE.FrontSide}
    />
  );
}

function Wall({ room, wall, product, active, onPick }: { room: Room; wall: number; product?: VisProduct; active: boolean; onPick: () => void }) {
  const len = wallLength(room, wall);
  const holes = room.openings.filter((o) => o.wall === wall);
  const holesKey = JSON.stringify(holes);
  const geom = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, room.h); s.lineTo(0, room.h); s.closePath();
    for (const o of holes) {
      const p = new THREE.Path();
      p.moveTo(o.offset, o.sill); p.lineTo(o.offset + o.width, o.sill); p.lineTo(o.offset + o.width, o.sill + o.height); p.lineTo(o.offset, o.sill + o.height); p.closePath();
      s.holes.push(p);
    }
    return new THREE.ShapeGeometry(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [len, room.h, holesKey]);
  const f = wallFrame(room, wall);
  return (
    <group position={f.position} rotation={[0, f.rotY, 0]}>
      <mesh geometry={geom} onClick={(e) => { e.stopPropagation(); onPick(); }} receiveShadow>
        <SurfaceMaterial product={product} kind="wall" active={active} />
      </mesh>
      {holes.map((o) => <OpeningFill key={o.id} o={o} />)}
    </group>
  );
}

function OpeningFill({ o }: { o: Opening }) {
  const cx = o.offset + o.width / 2, cy = o.sill + o.height / 2;
  if (o.kind === "door") {
    return (
      <mesh position={[cx, cy, -0.03]}>
        <planeGeometry args={[o.width, o.height]} />
        <meshStandardMaterial color="#8b6c50" roughness={0.6} />
      </mesh>
    );
  }
  const t = 0.05;
  return (
    <group position={[cx, cy, -0.04]}>
      <mesh>
        <planeGeometry args={[o.width, o.height]} />
        <meshStandardMaterial color="#cfe2ec" emissive="#dfeef6" emissiveIntensity={0.5} roughness={0.1} />
      </mesh>
      {[[0, o.height / 2 - t / 2, o.width, t], [0, -o.height / 2 + t / 2, o.width, t], [-o.width / 2 + t / 2, 0, t, o.height], [o.width / 2 - t / 2, 0, t, o.height], [0, 0, t * 0.6, o.height]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.02]}><boxGeometry args={[w, h, 0.04]} /><meshStandardMaterial color="#f4f4f2" /></mesh>
      ))}
    </group>
  );
}

function Plane({ room, kind, product, active, onPick }: { room: Room; kind: "floor" | "ceiling"; product?: VisProduct; active: boolean; onPick: () => void }) {
  const geom = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-room.w / 2, -room.l / 2); s.lineTo(room.w / 2, -room.l / 2); s.lineTo(room.w / 2, room.l / 2); s.lineTo(-room.w / 2, room.l / 2); s.closePath();
    return new THREE.ShapeGeometry(s);
  }, [room.w, room.l]);
  return (
    <mesh geometry={geom} rotation={[kind === "floor" ? -Math.PI / 2 : Math.PI / 2, 0, 0]} position={[0, kind === "floor" ? 0 : room.h, 0]}
      onClick={(e) => { e.stopPropagation(); onPick(); }} receiveShadow>
      <SurfaceMaterial product={product} kind={kind} active={active} />
    </mesh>
  );
}

/** Вид сверху: стены толщиной 12 см, проёмы и номера стен. */
function PlanOverlay({ room }: { room: Room }) {
  const t = 0.12, { w, l, h } = room;
  const walls: [number, number, number, number][] = [
    [0, -l / 2 - t / 2, w + 2 * t, t], [w / 2 + t / 2, 0, t, l], [0, l / 2 + t / 2, w + 2 * t, t], [-w / 2 - t / 2, 0, t, l],
  ];
  return (
    <group>
      {walls.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, h / 2, z]}><boxGeometry args={[sx, h, sz]} /><meshBasicMaterial color="#2a302e" /></mesh>
      ))}
      {room.openings.map((o) => {
        const f = wallFrame(room, o.wall);
        const local = new THREE.Vector3(o.offset + o.width / 2, 0, -t / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), f.rotY);
        return (
          <mesh key={o.id} position={[f.position[0] + local.x, h + 0.01, f.position[2] + local.z]} rotation={[0, f.rotY, 0]}>
            <boxGeometry args={[o.width, 0.02, t + 0.01]} />
            <meshBasicMaterial color={o.kind === "window" ? "#9cc7dc" : "#c9a27e"} />
          </mesh>
        );
      })}
      {[0, 1, 2, 3].map((i) => {
        const pos: [number, number, number] = [[0, h, -l / 2 - 0.45], [w / 2 + 0.45, h, 0], [0, h, l / 2 + 0.45], [-w / 2 - 0.45, h, 0]][i] as [number, number, number];
        return (
          <Html key={i} position={pos} center zIndexRange={[10, 0]}>
            <span className="pointer-events-none flex size-6 items-center justify-center rounded-full bg-ink text-xs font-semibold text-paper">{i + 1}</span>
          </Html>
        );
      })}
    </group>
  );
}

function TopCamera({ room }: { room: Room }) {
  const size = useThree((s) => s.size);
  const zoom = Math.min(size.width / (room.w + 1.6), size.height / (room.l + 1.6));
  return <OrthographicCamera makeDefault position={[0, 30, 0]} zoom={zoom} near={0.1} far={100} onUpdate={(c) => c.lookAt(0, 0, 0)} />;
}

/** На узком (портретном) экране камера отходит дальше, чтобы комната помещалась по ширине. */
function PerspCamera({ room }: { room: Room }) {
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  const k = Math.max(1, 1.25 / aspect);
  const dist = Math.max(room.w, room.l) * k;
  return <PerspectiveCamera makeDefault fov={45} position={[dist * 0.95, room.h + dist * 0.95, dist * 1.35]} />;
}

export function RoomScene({ products, mode }: { products: Map<number, VisProduct>; mode: "3d" | "top" }) {
  const room = useRoom((s) => s.room);
  const target = useRoom((s) => s.target);
  const setTarget = useRoom((s) => s.setTarget);
  const active = new Set<Surface>(targetSurfaces(target));
  const prod = (s: Surface) => { const id = materialOf(room, s); return id ? products.get(id) : undefined; };

  return (
    <Canvas frameloop="demand" dpr={[1, 2]} gl={{ antialias: true }} className="touch-none">
      <color attach="background" args={["#dfe3e1"]} />
      <hemisphereLight args={["#ffffff", "#b7b2a8", 1.1]} />
      <directionalLight position={[room.w, room.h * 3, room.l * 1.5]} intensity={1.6} />
      <ambientLight intensity={0.35} />

      {mode === "3d" ? (
        <>
          <PerspCamera room={room} />
          <OrbitControls key="po" target={[0, room.h * 0.35, 0]} maxPolarAngle={Math.PI / 2.05} minDistance={1.2} maxDistance={30} enableDamping={false} />
        </>
      ) : (
        <>
          <TopCamera room={room} />
          <OrbitControls key="to" enableRotate={false} target={[0, 0, 0]} enableDamping={false} screenSpacePanning />
        </>
      )}

      <Plane room={room} kind="floor" product={prod("floor")} active={active.has("floor")} onPick={() => setTarget("floor")} />
      {mode === "3d" && <Plane room={room} kind="ceiling" product={prod("ceiling")} active={active.has("ceiling")} onPick={() => setTarget("ceiling")} />}
      {[0, 1, 2, 3].map((i) => (
        <Wall key={i} room={room} wall={i} product={prod(`wall${i}` as Surface)} active={active.has(`wall${i}` as Surface)}
          onPick={() => setTarget(`wall${i}` as Surface)} />
      ))}
      {mode === "top" && <PlanOverlay room={room} />}
    </Canvas>
  );
}

export default RoomScene;
