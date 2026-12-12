import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CheckCircle2,
  DoorOpen,
  MessageSquareQuote,
  Navigation,
  ShoppingBag,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { STORE_MAP, type StoreNode } from '../data/oilFactoryData';
import { createBurgerMascot } from '../scene/createBurgerMascot';
import { getVoucherPayable, type QueueSource, type QueueVoucher } from '../engine/queueVoucher';
import {
  createSignTexture,
  createSovietBrickPBR,
  createWoodPlanksPBR,
} from '../scene/textures';

interface ShopItem {
  name: string;
  price: number;
  tag: string;
}

interface ShopInteriorModalProps {
  store: StoreNode;
  voucher?: QueueVoucher;
  onCloseToStreet: () => void;
  onTakeQueueAndWalkToPartner: (hotStoreId: QueueSource) => void;
  queueNotice?: string | null;
  onRedeem: (storeId: string, code: string, itemPrice: number) => void;
  onReturnToSource?: () => void;
}

function getStoreItems(store: StoreNode): {
  keeperTitle: string;
  keeperQuote: string;
  items: ShopItem[];
} {
  if (store.category === '文创手作') {
    return {
      keeperTitle: '非遗/文创主理人 · 林店长（模拟访谈角色）',
      keeperQuote:
        '体验前请比较活动时长和返场窗口。时间紧时可以选择即取伴手礼。',
      items: [
        { name: '中州·光阴手工香皂礼盒（联名款）', price: 58, tag: '销冠伴手礼' },
        { name: '30分钟古法板蓝根扎染方巾体验', price: 72, tag: '等位消磨首选' },
        { name: '1952大烟囱&五谷筒仓金属冰箱贴', price: 36, tag: '原创设计' },
      ],
    };
  }
  if (store.category === '餐饮夜市') {
    return {
      keeperTitle: '夜市烤场店长 · 老陈（模拟访谈角色）',
      keeperQuote:
        '可以从这里取模拟排号，查看对应手作工坊的核销券和往返路线。',
      items: [
        { name: '烟囱炭火鲜切羊肉串双人餐', price: 88, tag: '必点招牌' },
        { name: '老郑州特色炒凉粉 + 冰镇果啤', price: 38, tag: '地道烟火' },
        { name: '秘制炭烤小黄鱼拼盘', price: 62, tag: '夜市爆款' },
      ],
    };
  }
  if (store.category === '酒饮演艺' || store.category === '咖啡轻食') {
    return {
      keeperTitle: '主理人咖啡/调酒师 · 阿泽（模拟访谈角色）',
      keeperQuote:
        '可以体验分时营业、夜间活动和店内商品，观察场景切换时的模拟客流。',
      items: [
        { name: '“1952油脂厂”桂花拿铁手冲特调', price: 36, tag: '园区限定' },
        { name: '双子罐精酿小麦鲜啤品鉴杯组', price: 68, tag: '微醺民谣' },
        { name: '荒荒岛手工巴斯克芝士蛋糕', price: 42, tag: '下午茶精选' },
      ],
    };
  }
  return {
    keeperTitle: '展馆策展/旅拍顾问 · 苏老师（模拟访谈角色）',
    keeperQuote:
      '展陈和旅拍点位串联了园区的工业遗存。可以先看路线，再选一个体验项目。',
    items: [
      { name: '“三块皂半部郑州史”文化纪念册+香皂', price: 48, tag: '馆藏精选' },
      { name: '旧铁轨复古胶片旅拍单人体验（6张精修）', price: 98, tag: '高客单人气' },
      { name: '“见郑1952”工业风帆布托特包', price: 45, tag: '看展周边' },
    ],
  };
}

export const ShopInteriorModal: React.FC<ShopInteriorModalProps> = ({
  store,
  voucher,
  onCloseToStreet,
  onTakeQueueAndWalkToPartner,
  queueNotice,
  onRedeem,
  onReturnToSource,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const info = getStoreItems(store);
  const selectedItem = info.items[selectedIdx];
  const discountedPrice = voucher ? getVoucherPayable(voucher, selectedItem.price) : null;

  // ESC key exits shop back to street
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseToStreet();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCloseToStreet]);

  // Build dedicated interactive 3D Shop Interior Room + WASD Burger Mascot inside!
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 820;
    const h = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#181312');

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 60);
    camera.position.set(0, 4.6, 7.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1.5, -0.5);
    controls.minDistance = 3.5;
    controls.maxDistance = 12.5;
    controls.maxPolarAngle = Math.PI * 0.48;

    // Warm cozy interior lighting
    scene.add(new THREE.AmbientLight('#ffedd5', 0.72));
    const mainPendant = new THREE.PointLight('#ffb74d', 22, 18, 1.4);
    mainPendant.position.set(0, 4.4, 0);
    mainPendant.castShadow = true;
    scene.add(mainPendant);

    const counterSpot = new THREE.PointLight('#fde68a', 14, 14, 1.5);
    counterSpot.position.set(0, 3.8, -2.8);
    scene.add(counterSpot);

    // Room shell (11m wide x 5.2m tall x 10m deep exposed 1952 red-brick & timber plank floor)
    const woodPBR = createWoodPlanksPBR(4, 4);
    const brickPBR = createSovietBrickPBR({
      baseHex: '#9c4330',
      wainscot: true,
      ivy: false,
      repeatX: 3,
      repeatY: 1,
    });

    const floorMat = new THREE.MeshStandardMaterial({
      map: woodPBR.map,
      bumpMap: woodPBR.bumpMap,
      bumpScale: 0.1,
      roughness: 0.75,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: brickPBR.map,
      bumpMap: brickPBR.bumpMap,
      bumpScale: 0.14,
      roughness: 0.86,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#4a2e1d', roughness: 0.8 });
    const lightWoodMat = new THREE.MeshStandardMaterial({ color: '#a47148', roughness: 0.75 });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#22262e',
      metalness: 0.75,
      roughness: 0.4,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 10.5), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.4, 0.3), wallMat);
    backWall.position.set(0, 2.7, -4.8);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 10.5), wallMat);
    leftWall.position.set(-5.6, 2.7, 0.3);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 10.5), wallMat);
    rightWall.position.set(5.6, 2.7, 0.3);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Exposed industrial ceiling steel trusses & 3 warm glowing pendant lamps
    for (const tz of [-2.6, 0.2, 3.0]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.22, 0.22), steelMat);
      beam.position.set(0, 5.1, tz);
      scene.add(beam);
    }
    for (const lx of [-2.8, 0, 2.8]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6), steelMat);
      cord.position.set(lx, 4.6, -0.4);
      scene.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 16), steelMat);
      shade.position.set(lx, 4.05, -0.4);
      scene.add(shade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#ffe8a3' })
      );
      bulb.position.set(lx, 3.9, -0.4);
      scene.add(bulb);
    }

    // Back-wall Glowing Store Name Signboard
    const signTex = createSignTexture(store.name, {
      width: 640,
      height: 128,
      bg: '#3b1d14',
      border: '#f59e0b',
      color: '#fef3c7',
      glow: '#f97316',
      fontSize: 40,
      subtext: store.category + ' · 1952油化厂',
    });
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.2, 0.14),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 0.45,
      })
    );
    signBoard.position.set(0, 3.75, -4.55);
    scene.add(signBoard);

    // Main Service / Bar / Cashier Counter + Friendly Storekeeper NPC behind it!
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.12, 1.1), darkWoodMat);
    counter.position.set(0, 0.56, -2.9);
    counter.castShadow = true;
    counter.receiveShadow = true;
    scene.add(counter);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.1, 1.25), lightWoodMat);
    counterTop.position.set(0, 1.15, -2.9);
    scene.add(counterTop);

    // Storekeeper NPC behind counter
    const npcGroup = new THREE.Group();
    npcGroup.position.set(0, 0, -3.85);
    const npcTorso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.65, 8, 12),
      new THREE.MeshStandardMaterial({
        color: store.zone === 'cold' ? '#0f766e' : '#b91c1c',
        roughness: 0.75,
      })
    );
    npcTorso.position.y = 1.05;
    npcGroup.add(npcTorso);
    const npcApron = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.62, 0.12),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.85 })
    );
    npcApron.position.set(0, 0.98, 0.24);
    npcGroup.add(npcApron);
    const npcHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 14),
      new THREE.MeshStandardMaterial({ color: '#fde2c4', roughness: 0.65 })
    );
    npcHead.position.y = 1.68;
    npcGroup.add(npcHead);
    scene.add(npcGroup);

    // ==================== CATEGORY-SPECIFIC 3D INTERIOR PROPS ====================
    const interiorBoxes: { cx: number; cz: number; hw: number; hd: number }[] = [
      // Main service counter
      { cx: 0, cz: -2.9, hw: 2.5, hd: 0.7 },
    ];

    if (store.category === '文创手作') {
      // Wooden display shelves on left & right + colorful中州肥皂 gift boxes + indigo tie-dye banners + DIY table!
      for (const sx of [-4.7, 4.7]) {
        const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 4.6), darkWoodMat);
        shelfFrame.position.set(sx, 1.6, -0.4);
        shelfFrame.castShadow = true;
        scene.add(shelfFrame);
        interiorBoxes.push({ cx: sx, cz: -0.4, hw: 0.6, hd: 2.4 });

        const boxColors = ['#ef4444', '#38bdf8', '#eab308', '#10b981', '#f97316'];
        for (let tier = 0; tier < 3; tier++) {
          for (let k = 0; k < 4; k++) {
            const gift = new THREE.Mesh(
              new THREE.BoxGeometry(0.42, 0.36, 0.55),
              new THREE.MeshStandardMaterial({
                color: boxColors[(tier + k) % boxColors.length],
                roughness: 0.55,
              })
            );
            gift.position.set(
              sx + (sx < 0 ? 0.28 : -0.28),
              0.75 + tier * 0.95,
              -1.9 + k * 1.05
            );
            scene.add(gift);
          }
        }
      }

      // Hanging indigo tie-dye fabric banners ("非遗扎染")
      for (const bx of [-3.4, 3.4]) {
        const cloth = new THREE.Mesh(
          new THREE.PlaneGeometry(1.3, 2.4),
          new THREE.MeshStandardMaterial({
            color: '#1d4ed8',
            side: THREE.DoubleSide,
            roughness: 0.85,
          })
        );
        cloth.position.set(bx, 3.2, -4.45);
        scene.add(cloth);
      }

      // Central DIY Craft Workbench
      const diyTable = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.82, 1.6), lightWoodMat);
      diyTable.position.set(-2.2, 0.41, 0.6);
      diyTable.castShadow = true;
      scene.add(diyTable);
      interiorBoxes.push({ cx: -2.2, cz: 0.6, hw: 1.45, hd: 0.85 });
    } else if (store.category === '餐饮夜市') {
      // Red lanterns + wooden dining tables + stools + glowing grill hood!
      const lanternMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#ff2e17'),
        emissiveIntensity: 0.9,
      });
      for (const lx of [-3.5, -1.2, 1.2, 3.5]) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lanternMat);
        lan.position.set(lx, 4.1, 0.8);
        scene.add(lan);
      }
      for (const [tx, tz] of [
        [-3.0, 0.5],
        [3.0, 0.5],
        [-3.0, 2.8],
        [3.0, 2.8],
      ]) {
        const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.78, 1.2), lightWoodMat);
        tbl.position.set(tx, 0.39, tz);
        tbl.castShadow = true;
        scene.add(tbl);
        interiorBoxes.push({ cx: tx, cz: tz + 0.25, hw: 0.95, hd: 0.92 });
        for (const ox of [-0.6, 0.6]) {
          const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.46, 10), darkWoodMat);
          stool.position.set(tx + ox, 0.23, tz + 0.85);
          scene.add(stool);
        }
      }
    } else if (store.category === '酒饮演艺' || store.category === '咖啡轻食') {
      // Craft beer / coffee barrels + round bistro tables + mini corner acoustic stage!
      const barrelMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.75 });
      for (const bx of [-3.6, -2.8, 2.8, 3.6]) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.05, 14), barrelMat);
        barrel.position.set(bx, 0.52, -3.7);
        barrel.castShadow = true;
        scene.add(barrel);
      }
      for (const [tx, tz] of [
        [-2.8, 0.8],
        [2.8, 0.8],
        [2.6, 2.8],
      ]) {
        const roundTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 18), lightWoodMat);
        roundTbl.position.set(tx, 0.78, tz);
        roundTbl.castShadow = true;
        scene.add(roundTbl);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.78, 8), steelMat);
        leg.position.set(tx, 0.39, tz);
        scene.add(leg);
        interiorBoxes.push({ cx: tx, cz: tz, hw: 0.82, hd: 0.82 });
      }
    } else {
      // Cultural / Museum Gallery: Vintage 1952 teal soap machine exhibit on pedestal + framed gallery art!
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.6), darkWoodMat);
      ped.position.set(-2.6, 0.3, 0.4);
      ped.castShadow = true;
      scene.add(ped);
      interiorBoxes.push({ cx: -2.6, cz: 0.4, hw: 1.15, hd: 0.85 });
      const machineMat = new THREE.MeshStandardMaterial({
        color: '#0d9488',
        metalness: 0.65,
        roughness: 0.4,
      });
      const roller1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.3, 16), machineMat);
      roller1.rotation.z = Math.PI / 2;
      roller1.position.set(-2.6, 1.15, 0.4);
      roller1.castShadow = true;
      scene.add(roller1);

      // Framed historical photos on side brick walls
      const artColors = ['#fde68a', '#fed7aa', '#bae6fd'];
      for (let i = 0; i < 3; i++) {
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 1.4, 1.8),
          new THREE.MeshStandardMaterial({ color: artColors[i], roughness: 0.6 })
        );
        frame.position.set(5.38, 2.5, -2.2 + i * 2.3);
        scene.add(frame);
      }
    }

    // Glowing "Exit Door Mat" at front (+z = 4.2)
    const matCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.1),
      new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.9 })
    );
    matCarpet.rotation.x = -Math.PI / 2;
    matCarpet.position.set(0, 0.02, 4.1);
    scene.add(matCarpet);

    // ==================== SPAWN CONTROLLABLE BURGER MASCOT INSIDE THE SHOP! ====================
    const mascot = createBurgerMascot();
    mascot.root.position.set(0, 0, 2.2);
    mascot.root.rotation.y = Math.PI; // Face toward storekeeper & counter!
    scene.add(mascot.root);

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 820;
      const nh = container.clientHeight || 560;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // WASD movement inside the room!
      let mx = 0;
      let mz = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

      const moving = mx !== 0 || mz !== 0;
      if (moving) {
        const len = Math.hypot(mx, mz);
        mx /= len;
        mz /= len;
        const speed = 3.4;
        let nx = THREE.MathUtils.clamp(mascot.root.position.x + mx * speed * dt, -4.5, 4.5);
        let nz = THREE.MathUtils.clamp(mascot.root.position.z + mz * speed * dt, -1.65, 4.25);
        const r = 0.66;
        for (const b of interiorBoxes) {
          const dx = nx - b.cx;
          const dz = nz - b.cz;
          const hw = b.hw + r;
          const hd = b.hd + r;
          if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
            const ox = hw - Math.abs(dx);
            const oz = hd - Math.abs(dz);
            if (ox < oz) nx += dx >= 0 ? ox : -ox;
            else nz += dz >= 0 ? oz : -oz;
          }
        }
        nx = THREE.MathUtils.clamp(nx, -4.5, 4.5);
        nz = THREE.MathUtils.clamp(nz, -1.65, 4.25);
        mascot.root.position.set(nx, 0, nz);
        const targetYaw = Math.atan2(mx, mz);
        // Shortest-angle smooth turn
        let diff = targetYaw - mascot.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        mascot.root.rotation.y += diff * 0.22;
      }

      mascot.updateAnimation(elapsed, moving ? 1 : 0);

      // Gentle NPC idle nod
      npcHead.position.y = 1.68 + Math.sin(elapsed * 2.2) * 0.02;

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [store]);

  const partnerStore = store.diversionPartnerId ? STORE_MAP[store.diversionPartnerId] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 backdrop-blur-md sm:p-5">
      <div className="flex h-[min(88vh,740px)] w-[min(1180px,96vw)] flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-950 shadow-2xl md:flex-row">
        {/* Left: Live Interactive 3D Shop Interior Room */}
        <div className="relative min-h-[280px] min-w-0 flex-1 bg-stone-950 md:min-h-0">
          <div ref={mountRef} className="h-full w-full" />

          {/* Top-left interior HUD badge */}
          <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-amber-400/35 bg-slate-950/80 px-3 py-2 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                {store.code} · 3D 室内漫游
              </span>
              <span className="text-xs font-bold text-white">{store.name}</span>
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300">
              按 <kbd className="rounded bg-slate-800 px-1 text-amber-200">W A S D</kbd>{' '}
              控制汉堡萌宠走动 · 鼠标拖动环视
            </div>
          </div>

          {/* Bottom-left Exit to Street Button */}
          <button
            type="button"
            onClick={onCloseToStreet}
            className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-900/90 px-3.5 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md transition hover:border-amber-400 hover:text-amber-200"
          >
            <DoorOpen className="h-4 w-4 text-amber-400" />
            推门回到油化厂街上 (ESC)
          </button>
        </div>

        {/* Right: Storekeeper Dialogue, Menu/Crafts & Closed-Loop Voucher Redemption */}
        {store.isLandmark ? (
          <aside className="w-full overflow-y-auto border-slate-800 bg-slate-900/95 p-4 md:w-[356px] md:border-l">
            <h2 className="text-sm font-semibold text-amber-300">{store.name}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-200">{store.description}</p>
          </aside>
        ) : <div className="flex min-h-0 w-full flex-col justify-between border-t border-slate-800 bg-slate-900/95 p-4 md:w-[356px] md:border-l md:border-t-0">
          <div className="space-y-3 overflow-y-auto pr-0.5">
            <div className="flex items-center justify-between">
              <span className="rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-300">
                模拟经营闭环体验 · 无真实支付
              </span>
              <span className="text-[11px] text-amber-300">{store.tag}</span>
            </div>

            {/* Storekeeper NPC Dialogue */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <MessageSquareQuote className="h-4 w-4" />
                {info.keeperTitle}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">
                {info.keeperQuote}
              </p>
            </div>

            {voucher && (
              <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/45 p-2.5 text-[11px] text-emerald-200">
                <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                  <Ticket className="h-4 w-4" />
                  {voucher.rule.label}（{voucher.code}）
                </div>
                <div className="mt-0.5 text-[10px]">
                  {voucher.redeemed
                    ? '模拟核销成功，可沿返场路线回到原店。'
                    : discountedPrice === null
                      ? '当前商品未达用券门槛，可更换符合条件的体验或商品。'
                      : '仅限本点位使用一次。'}
                </div>
              </div>
            )}

            {/* Store Menu / Craft Items */}
            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-200">
                店内特色体验与商品（点击选择模拟体验）
              </div>
              <div className="space-y-1.5">
                {info.items.map((item, idx) => {
                  const active = selectedIdx === idx;
                  const finalP = (voucher && getVoucherPayable(voucher, item.price)) ?? item.price;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{item.name}</div>
                        <span className="mt-0.5 inline-block rounded bg-slate-800 px-1.5 py-0.2 text-[9px] text-amber-200">
                          {item.tag}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        {finalP < item.price && (
                          <div className="text-[10px] text-slate-500 line-through">
                            ¥{item.price}
                          </div>
                        )}
                        <div className="text-sm font-bold text-emerald-300">¥{finalP}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {actionToast && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-400/50 bg-emerald-950/60 p-2.5 text-[11px] leading-relaxed text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{actionToast}</span>
              </div>
            )}
          </div>

          {/* Bottom Action CTA Buttons */}
          <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
            {store.queueSpilloverSource && queueNotice && (
              <p role="status" className="text-xs text-amber-200">{queueNotice}</p>
            )}
            {onReturnToSource && (
              <button
                type="button"
                onClick={onReturnToSource}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Navigation className="h-4 w-4" /> 沿路线返场
              </button>
            )}
            {store.queueSpilloverSource && partnerStore ? (
              <button
                type="button"
                onClick={() => onTakeQueueAndWalkToPartner(store.id as QueueSource)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
              >
                <Navigation className="h-4 w-4" />
                模拟排队取号 → 出门自动走去【{partnerStore.shortName}】
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                if (voucher && discountedPrice !== null) {
                  setActionToast(null);
                  onRedeem(store.id, voucher.code, selectedItem.price);
                } else {
                  setActionToast(`模拟预约成功！「${selectedItem.name}」（模拟金额 ¥${selectedItem.price}，无真实支付）。`);
                }
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
            >
              {discountedPrice !== null ? (
                <>
                  <Sparkles className="h-4 w-4" />
                  模拟核销（¥{discountedPrice}）
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  模拟预约/体验「{selectedItem.name.slice(0, 9)}…」（¥{selectedItem.price}）
                </>
              )}
            </button>
          </div>
        </div>}
      </div>
    </div>
  );
};
