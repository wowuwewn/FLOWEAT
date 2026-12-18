"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { removeMyOrder } from "@/client/my-orders";
import { IconBell, IconScan } from "@/components/icons";
import { PageHeader } from "@/components/student/Chrome";
import { OrderCard } from "@/components/student/OrderCard";
import { useStudent } from "@/components/student/StudentProvider";

type Perm = "unsupported" | "default" | "granted" | "denied";

export default function MyOrdersPage() {
  const { tracked, refs, backend } = useStudent();
  const [perm, setPerm] = useState<Perm>("default");
  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "unsupported" : (Notification.permission as Perm));
  }, []);

  const results = tracked ?? [];
  const active = results.filter((r) => r.state === "ok" && r.order && (r.order.status === "accepted" || r.order.status === "ready"));
  const ended = results.filter((r) => !active.includes(r) && r.order);
  // ready first, then by acceptance
  active.sort((a, b) => (a.order!.status === "ready" ? -1 : 0) - (b.order!.status === "ready" ? -1 : 0) || a.order!.acceptedAt - b.order!.acceptedAt);

  return (
    <div className="pb-6">
      <PageHeader
        title="내 주문"
        right={
          <Link href="/app/scan" className="flex h-9 items-center gap-1.5 rounded-full bg-floor px-3.5 text-[14px] font-semibold text-ink">
            <IconScan className="size-[18px]" />
            QR 스캔
          </Link>
        }
      />

      <NotifyRow perm={perm} onAsk={async () => setPerm((await Notification.requestPermission()) as Perm)} />

      {tracked === null && refs.length > 0 ? (
        <p className="t-body px-5 py-12 text-center text-ink-3">불러오는 중…</p>
      ) : active.length === 0 && ended.length === 0 ? (
        <div className="px-5 pt-12">
          <p className="text-center text-[20px] leading-7 font-bold tracking-[-0.02em]">아직 연결된 주문이 없어요</p>
          <p className="t-body mt-1 text-center text-ink-2">키오스크 영수증의 QR을 찍으면 여기서 따라가요</p>
          <ol className="mx-auto mt-8 max-w-[300px] space-y-0" aria-label="이렇게 연결돼요">
            {EMPTY_STEPS.map(([title, body], i) => (
              <li key={title} className="relative flex gap-3.5 pb-5 last:pb-0">
                {i < EMPTY_STEPS.length - 1 && <span className="absolute top-8 bottom-1 left-[15px] w-0.5 bg-line" aria-hidden />}
                <span className={`num grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-bold ${i === 2 ? "bg-free-bg text-free" : "bg-ice text-blue-ink"}`}>{i + 1}</span>
                <span className="pt-1">
                  <span className="block text-[15px] leading-5 font-semibold">{title}</span>
                  <span className="t-sub mt-0.5 block text-ink-2">{body}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/app/scan" className="mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-blue text-[16px] font-bold text-white active:bg-blue-ink">
            <IconScan className="size-5" />
            영수증 QR 찍기
          </Link>
        </div>
      ) : (
        <div className="border-t-8 border-floor">
          {active.map((r) => (
            <OrderCard key={r.token} r={r} onClose={() => backend?.close(r.token)} onForget={() => removeMyOrder(r.token)} />
          ))}
          {ended.length > 0 && (
            <details className="border-t-8 border-floor px-5 pt-2">
              <summary className="t-body cursor-pointer px-1 py-2 font-medium text-ink-3">끝난 주문 {ended.length}건</summary>
              <div className="-mx-5 mt-3 pb-2">
                {ended.map((r) => (
                  <OrderCard key={r.token} r={r} onForget={() => removeMyOrder(r.token)} />
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function NotifyRow({ perm, onAsk }: { perm: Perm; onAsk: () => void }) {
  const text: Record<Perm, string> = {
    granted: "다른 탭에 있어도 알려 드려요",
    default: "다른 탭에서도 알림 받기",
    denied: "브라우저 알림 꺼짐 · 이 화면에서 알려 드려요",
    unsupported: "이 화면을 열어 두면 알려 드려요",
  };
  return (
    <div className="mx-5 mb-4 flex min-h-11 items-center gap-2.5 border-b border-line pb-3">
      <IconBell className="size-[18px] shrink-0 text-ink-3" />
      <p className="t-sub flex-1 text-ink-2">{text[perm]}</p>
      {perm === "default" && (
        <button onClick={onAsk} className="h-8 shrink-0 rounded-full bg-ink px-3 text-[13px] font-semibold text-white">
          켜기
        </button>
      )}
    </div>
  );
}

const EMPTY_STEPS = [
  ["영수증 QR 찍기", "키오스크에서 주문하면 영수증에 QR이 있어요"],
  ["만드는 중", "내 번호와 받는 곳이 여기에 떠요"],
  ["준비 완료", "매장이 번호를 부르면 바로 알려 드려요"],
] as const;
