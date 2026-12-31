import { Fragment } from "react";
import { LineReveal, Reveal } from "@/components/motion";
import { fitTitle, textOf } from "@/lib/fit-title";
import { cn } from "@/lib/utils";

/**
 * Section heading in the house style: a mono eyebrow, a condensed uppercase
 * headline, and one italic serif phrase that carries the voice. The parts in
 * `lines` share one line; on a phone the size adapts so they still fit. Beside
 * other text, say how much room is left: className="lg:[--title-room:calc(100vw-29rem)]".
 */
export function SectionHeading({
  eyebrow,
  lines,
  intro,
  tone = "light",
  align = "left",
  className,
  as = "h2",
  column = false,
}: {
  eyebrow: string;
  lines: React.ReactNode[];
  intro?: React.ReactNode;
  tone?: "light" | "dark";
  align?: "left" | "center";
  className?: string;
  as?: "h1" | "h2";
  /** In a narrow column: fit the column (its wrapper needs @container), not the screen. */
  column?: boolean;
}) {
  const text = lines.map(textOf).join(" ");
  return (
    <div className={cn(align === "center" && "mx-auto text-center", "max-w-4xl", className)}>
      <Reveal y={12}>
        <p className={cn("eyebrow flex items-center gap-3", align === "center" && "justify-center", tone === "dark" ? "text-glacier" : "text-pine")}>
          {eyebrow}
        </p>
      </Reveal>
      <LineReveal
        as={as}
        lines={[lines.map((line, i) => <Fragment key={i}>{i ? " " : null}{line}</Fragment>)]}
        style={fitTitle(text, "clamp(2.2rem, 4.6vw, 4rem)", { width: column ? "100cqw" : "(var(--title-room, 100vw - 2rem))" })}
        className={cn(
          "font-display mt-4 text-[clamp(2.2rem,4.6vw,4rem)] leading-[1.02]",
          tone === "dark" ? "text-white" : "text-ink",
        )}
      />
      {intro ? (
        <Reveal delay={0.15} y={16}>
          <div className={cn("mt-5 max-w-xl text-lg leading-relaxed", align === "center" && "mx-auto", tone === "dark" ? "text-white/75" : "text-ink-soft")}>{intro}</div>
        </Reveal>
      ) : null}
    </div>
  );
}

/** The italic serif phrase inside a heading. */
export function Accent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("accent-word", className)}>{children}</span>;
}
