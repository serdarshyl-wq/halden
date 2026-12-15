"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type CSSProperties,
  type FormEvent,
  Fragment,
  useEffect,
  useRef,
  useState,
} from "react";
import { FINISHES } from "@/config/finishes";
import { SPECS } from "@/config/specs";
import finishes from "@/content/finishes.json";
import content from "@/content/specs.json";
import { type FinishName, setFinish, useFinish } from "@/lib/finish-store";
import { useSceneRig } from "@/lib/scene-rig";
import { Button } from "./button";
import { DATA_TEXT } from "./data-text";
import { DOT, roveFinishes } from "./finishes-row";
import { lightPass } from "./light-pass";
import { ReserveLabel } from "./reserve-label";

const EASE = [0.16, 1, 0.3, 1] as const;
const MONO = "font-mono uppercase";
// Time's closing voice, a size down to sit over the block.
const CLOSING =
  "text-[clamp(2rem,2.6vw,3.25rem)] leading-[1.1] font-[300] tracking-[-0.015em]";
// A title block: a thin frame, its rows ruled, the views' lists' voice.
const ROW = `flex min-h-12 items-center justify-between gap-6 border-b border-fg/15 px-5 py-2.5 text-[0.8125rem] leading-[1.4] tracking-[0.14em] ${MONO}`;
const INPUT =
  "h-11 min-w-0 flex-1 rounded-none border-b border-fg/35 bg-transparent font-mono text-[0.875rem] tracking-[0.04em] text-fg transition-[border-color,box-shadow] duration-300 in-data-turning:transition-none outline-none focus-visible:border-fg focus-visible:shadow-[0_1px_0_0_var(--color-fg)] aria-invalid:border-accent-text aria-invalid:shadow-[0_1px_0_0_var(--color-accent-text)] motion-reduce:transition-none";
const DONE =
  "absolute inset-x-5 top-1/2 -translate-y-1/2 text-[1.75rem] leading-[1.15] font-[300] tracking-[-0.01em] outline-none";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// The row the finish is chosen in.
const CHOICE = "FINISH";
const { order } = FINISHES.strips;
const DEFAULT = FINISHES.choice.default;

type Value = string | Record<FinishName, string>;
type Reservation = { email: string; finish: FinishName };

// Demo: nothing leaves the page and nothing is kept; it only waits. A real
// endpoint would take the reservation here.
const send: (reservation: Reservation) => Promise<void> = () =>
  new Promise((resolve) => setTimeout(resolve, SPECS.reserve.pending * 1000));

// A value that changes with the finish: the new one rises in from under
// its mask as the last leaves over the top, as wide as the widest (mono
// characters), so nothing beside it moves. Read whole by assistive tech.
function Rolled({ text, values }: { text: string; values: string[] }) {
  const still = useReducedMotion();
  const chars = Math.max(...values.map((value) => value.length));
  return (
    <span
      style={{ "--chars": chars } as CSSProperties}
      className="relative -my-1 inline-grid min-w-[calc(var(--chars)*(1ch+0.14em))] justify-items-end overflow-clip py-1"
    >
      <span className="sr-only">{text}</span>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          aria-hidden
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          exit={{ y: "-110%" }}
          transition={{ duration: still ? 0 : 0.6, ease: EASE }}
          data-text={text}
          className={`col-start-1 row-start-1 whitespace-nowrap ${DATA_TEXT}`}
        />
      </AnimatePresence>
    </span>
  );
}

// The finishes as dots, a radio group: the chosen one ringed.
function Dots({ chosen }: { chosen: FinishName }) {
  return (
    <div
      role="radiogroup"
      aria-label="Finish"
      onKeyDown={roveFinishes}
      className="-my-1.5 flex"
    >
      {order.map((name, i) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={chosen === name}
          aria-label={finishes.features[i].title}
          tabIndex={chosen === name ? 0 : -1}
          onClick={() => setFinish(name)}
          className="group/dot flex size-7 cursor-pointer items-center justify-center rounded-full focus-visible:outline-1 focus-visible:outline-accent-text"
        >
          <span
            className={`size-2 rounded-full ring-1 ring-transparent ring-offset-3 ring-offset-bg transition-[box-shadow] duration-300 in-data-turning:transition-none group-hover/dot:ring-fg/40 group-aria-checked/dot:ring-fg motion-reduce:transition-none ${DOT[name]}`}
          />
        </button>
      ))}
    </div>
  );
}

// The email and the button; sent, the confirmation over it (the form
// keeps its room, out of reach).
function ReserveForm({
  finish,
  onSent,
}: {
  finish: FinishName;
  onSent: () => void;
}) {
  const [phase, setPhase] = useState<"open" | "pending" | "done">("open");
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const still = useReducedMotion();
  const valid = (value: string) => EMAIL.test(value.trim());

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase !== "open") return;
    const email = input.current!.value.trim();
    if (!valid(email)) {
      setInvalid(true);
      input.current!.focus();
      return;
    }
    setInvalid(false);
    setPhase("pending");
    await send({ email, finish });
    setPhase("done");
    onSent();
  };

  const pending = phase === "pending";
  const done = phase === "done";
  return (
    <div data-entry className="relative border-b border-fg/15 px-5 pt-5 pb-2">
      <motion.form
        noValidate
        onSubmit={submit}
        inert={done}
        animate={{ opacity: done ? 0 : 1 }}
        transition={{ duration: still ? 0 : 0.4 }}
      >
        <label
          htmlFor="reserve-email"
          className={`block text-[0.75rem] tracking-[0.2em] text-fg-muted ${MONO}`}
        >
          {content.reserve.email}
        </label>
        <div className="mt-1 flex items-end gap-5">
          <input
            ref={input}
            id="reserve-email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            readOnly={pending}
            aria-invalid={invalid}
            aria-describedby="reserve-error"
            onChange={(event) => {
              if (invalid && valid(event.target.value)) setInvalid(false);
            }}
            className={INPUT}
          />
          <Button
            type="submit"
            aria-disabled={pending || undefined}
            data-pending={pending || undefined}
          >
            <ReserveLabel
              own={finishes.features[order.indexOf(DEFAULT)].reserve}
            />
          </Button>
        </div>
        <p
          id="reserve-error"
          aria-live="polite"
          className="min-h-9 pt-2 font-mono text-[0.75rem] tracking-[0.08em] text-accent-text"
        >
          {invalid ? content.reserve.error : ""}
        </p>
      </motion.form>
      {done && (
        <p
          ref={(el) => el?.focus({ preventScroll: true })}
          tabIndex={-1}
          className={DONE}
        >
          {content.reserve.done.map((line, i) => (
            <span key={line} className="-my-1 block overflow-clip py-1">
              <motion.span
                initial={{ y: still ? 0 : "110%" }}
                animate={{ y: 0 }}
                transition={{
                  duration: 0.8,
                  delay: 0.25 + i * 0.1,
                  ease: EASE,
                }}
                className="block"
              >
                {line}
              </motion.span>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

// The reservation: the closing over a title block of the reservation's
// rows (the finish chosen in its own), the form under them, a note last.
// Sent, a light passes over the watch.
export function ReserveBlock({
  scene,
  className,
}: {
  scene: boolean;
  className: string;
}) {
  const finish = useFinish() ?? DEFAULT;
  const rig = useSceneRig();
  const pass = useRef<ReturnType<typeof lightPass>>(null);
  useEffect(
    () => () => {
      pass.current?.kill();
      rig?.sweep(0, 0);
    },
    [rig],
  );
  const sweep = () => {
    if (!scene || !rig) return;
    pass.current?.kill();
    pass.current = lightPass(rig, SPECS.reserve.sweep).play();
  };

  return (
    <div data-reserve data-tone={scene || undefined} className={className}>
      <div
        data-beat="reserve"
        className={`text-fg ${scene ? "specs-closing mb-9 opacity-0" : "mb-10"}`}
      >
        <h3 className={CLOSING}>
          {content.reserve.closing.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && " "}
              <span data-lines data-words className="block">
                {line}
              </span>
            </Fragment>
          ))}
        </h3>
      </div>
      <div
        id="reserve"
        data-block
        className={`border border-fg/30 bg-bg ${scene ? "specs-block opacity-0" : ""}`}
      >
        <dl>
          {content.specs.map((row) => {
            const value: Value = row.value;
            return (
              <div key={row.label} data-row className={ROW}>
                <dt className="text-fg-muted">{row.label}</dt>
                <dd className="flex items-center gap-5 text-right text-fg">
                  {row.label === CHOICE && <Dots chosen={finish} />}
                  {typeof value === "string" ? (
                    value
                  ) : (
                    <Rolled
                      text={value[finish]}
                      values={Object.values(value)}
                    />
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        <ReserveForm finish={finish} onSent={sweep} />
        <p
          data-note
          className={`px-5 py-3.5 text-[0.6875rem] leading-[1.5] tracking-[0.14em] text-fg-muted ${MONO}`}
        >
          {content.reserve.note}
        </p>
      </div>
    </div>
  );
}
