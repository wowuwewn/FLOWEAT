"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HallMap, PickupMap } from "@/components/student/HallMap";
import { fastestFirst } from "@/components/student/RouteGlance";
import { Wordmark } from "@/components/brand/Logo";
import { useStudent } from "./StudentProvider";

/** Desktop-only persistent map (left side), synced with the panel selection. */
export function DesktopMapPane() {
  const { world, selected, setSelected, layer, active, brandFocus } = useStudent();
  const router = useRouter();
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 700 });
  // the pickup view needs a store: the one asked for, else the first order being tracked
  const pickupBrand = layer === "pickup" ? (brandFocus ?? active[0]?.order?.brandId ?? null) : null;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="fixed inset-y-0 right-[460px] left-0 hidden bg-[#eef0f3] lg:block" aria-label="식당 지도">
      <div className="absolute top-5 left-6 z-10 flex items-center gap-3">
        <Wordmark size={19} />
        <span className="t-sub font-medium text-ink-2">1947 COMMONS · 혜당관 1층</span>
      </div>
      <div ref={box} className="absolute inset-x-8 top-16 bottom-8 flex items-center justify-center">
        {world && size.w > 0 && (pickupBrand ? (
          <div className="w-full max-w-[640px]">
            <p className="t-sub mb-2 font-semibold text-ink-2">받는 곳</p>
            <PickupMap brandId={pickupBrand} />
          </div>
        ) : (
          <div className="aspect-[390/386] max-h-full w-full max-w-[600px]">
          <HallMap
            fit
            kiosks={world.kiosks}
            zones={world.zones}
            targetId={(selected && world.kiosks.find((k) => k.id === selected)?.id) || fastestFirst(world.kiosks)[0].id}
            onSelect={(id) => {
              setSelected(id);
              if (id && path !== "/app") router.push("/app");
            }}
          />
          </div>
        ))}
      </div>
    </div>
  );
}
