import { useEffect, useRef } from "react";

const EYES = [
    {
        iris: "left-[29.33%] top-[41.7%] h-[17.94%] w-[7.4%]",
        irisSrc: "/figma/mona-eye-white-left.svg",
        pupil: "left-[31.15%] top-[41.7%] w-[3.49%]",
    },
    {
        iris: "left-[65.78%] top-[38.12%] h-[21.08%] w-[7.54%]",
        irisSrc: "/figma/mona-eye-white-right.svg",
        pupil: "left-[67.74%] top-[39.46%] w-[3.49%]",
    },
] as const;

const MAX_TRAVEL = 0.35;

export function MonaLisaEyes({ className }: { className?: string }) {
    const pupils = useRef<(HTMLImageElement | null)[]>([]);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        let frame = 0;
        const follow = (event: PointerEvent) => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                for (const pupil of pupils.current) {
                    if (!pupil) continue;
                    const box = pupil.getBoundingClientRect();
                    const dx = event.clientX - (box.left + box.width / 2);
                    const dy = event.clientY - (box.top + box.height / 2);
                    const distance = Math.hypot(dx, dy) || 1;
                    const reach =
                        Math.min(distance, box.width * 4) / (box.width * 4);
                    const travel = box.width * MAX_TRAVEL * reach;
                    pupil.style.translate = `${(dx / distance) * travel}px ${(dy / distance) * travel}px`;
                }
            });
        };
        window.addEventListener("pointermove", follow);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("pointermove", follow);
        };
    }, []);

    return (
        <div className={className}>
            <div className="relative aspect-716/223 overflow-hidden rounded-frame border-3 border-ink shadow-card-soft">
                <img
                    src="/figma/mona-lisa-eyes.webp"
                    alt="Mona Lisas øyne"
                    width={716}
                    height={223}
                    loading="lazy"
                    className="size-full object-cover"
                />
                {EYES.map((eye, index) => (
                    <div key={eye.irisSrc}>
                        <img
                            src={eye.irisSrc}
                            alt=""
                            className={`absolute ${eye.iris}`}
                        />
                        <img
                            ref={(node) => {
                                pupils.current[index] = node;
                            }}
                            src="/figma/mona-pupil.svg"
                            alt=""
                            className={`absolute aspect-square transition-transform duration-150 ease-out ${eye.pupil}`}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
