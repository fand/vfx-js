import type { Meta, StoryObj } from "@storybook/html-vite";
import { SaberEffect, type SaberPresetName } from "@vfx-js/effects";
import JellyfishMp4 from "./assets/jellyfish.mp4";
import Jellyfish from "./assets/jellyfish.webp";
import Logo from "./assets/logo-640w-20p.svg";
import "./preset.css";
import { attachSaberPane, disposeAllPanes, initVFX } from "./utils";

const SOURCES = ["logo", "text", "photo", "video", "webcam"] as const;
type Source = (typeof SOURCES)[number];

export default {
    title: "Effect/Saber",
    parameters: { layout: "fullscreen", controls: { disable: true } },
    render: () => {
        const root = document.createElement("section");
        root.style.cssText =
            "width:100%;height:100%;display:grid;place-items:center";
        const stage = document.createElement("div");
        stage.dataset.saberStage = "";
        stage.style.cssText =
            "display:grid;place-items:center;width:100%;height:100%;min-height:0";
        const status = document.createElement("p");
        status.setAttribute("role", "status");
        status.style.cssText =
            "position:fixed;bottom:16px;left:24px;max-width:70vw;z-index:10000;color:white;font:14px system-ui;pointer-events:none";
        root.append(stage, status);
        return root;
    },
} satisfies Meta;

function stopTracks(video: HTMLVideoElement): void {
    const stream = video.srcObject;
    if (stream instanceof MediaStream) {
        for (const track of stream.getTracks()) {
            track.stop();
        }
    }
}

function release(element: HTMLElement | undefined): void {
    if (element instanceof HTMLVideoElement) {
        element.pause();
        stopTracks(element);
        element.srcObject = null;
        element.removeAttribute("src");
        element.load();
    }
    element?.remove();
}

function readyVideo(
    video: HTMLVideoElement,
    signal: AbortSignal,
): Promise<void> {
    if (video.readyState >= 3) {
        return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
        const finish = (error?: Error) => {
            clearTimeout(timeout);
            video.removeEventListener("canplay", ready);
            video.removeEventListener("error", failed);
            signal.removeEventListener("abort", aborted);
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        };
        const ready = () => finish();
        const failed = () => finish(new Error("Video could not be loaded."));
        const aborted = () =>
            finish(new DOMException("Source changed", "AbortError"));
        const timeout = window.setTimeout(
            () => finish(new Error("Video did not become ready.")),
            15000,
        );
        video.addEventListener("canplay", ready);
        video.addEventListener("error", failed);
        signal.addEventListener("abort", aborted, { once: true });
        if (signal.aborted) {
            aborted();
        }
    });
}

async function createSource(
    source: Source,
    signal: AbortSignal,
): Promise<HTMLElement> {
    if (source === "text") {
        await document.fonts.ready;
        signal.throwIfAborted();
        const text = document.createElement("h1");
        text.textContent = "Saber";
        text.style.cssText =
            "margin:0;color:white;font:900 clamp(72px,16vw,200px)/1 system-ui,sans-serif";
        return text;
    }
    if (source === "logo" || source === "photo") {
        const image = new Image();
        image.src = source === "logo" ? Logo : Jellyfish;
        image.alt = source === "logo" ? "VFX-JS logo" : "Jellyfish";
        image.style.cssText =
            "width:min(70vw,800px);max-height:70vh;object-fit:contain";
        await image.decode();
        signal.throwIfAborted();
        return image;
    }
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.style.cssText =
        "width:min(70vw,800px);max-height:70vh;object-fit:contain";
    try {
        if (source === "webcam") {
            // Only requested by an explicit source selection, never on initial load.
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 640 }, height: { ideal: 360 } },
                audio: false,
            });
            video.srcObject = stream;
            signal.throwIfAborted();
        } else {
            video.src = JellyfishMp4;
        }
        const ready = readyVideo(video, signal);
        await Promise.all([ready, video.play()]);
        signal.throwIfAborted();
        return video;
    } catch (error) {
        release(video);
        throw error;
    }
}

type RevealLoop = (effect: SaberEffect, time: number) => void;

async function mount(root: HTMLElement, loop?: RevealLoop): Promise<void> {
    const reveal = loop !== undefined;
    const stage = root.querySelector<HTMLElement>("[data-saber-stage]");
    const status = root.querySelector<HTMLElement>('[role="status"]');
    if (!stage || !status) {
        return;
    }
    const vfx = initVFX();
    let effect = new SaberEffect({ source: !reveal, pad: 320 });
    let preset: SaberPresetName = "neon";
    let source: Source = "logo";
    let element: HTMLElement | undefined;
    let request = new AbortController();
    let adding: Promise<void> = Promise.resolve();
    let disposed = false;
    let frame = 0;
    const current = () =>
        !disposed &&
        stage.isConnected &&
        (window as { vfx?: unknown }).vfx === vfx;
    const dispose = () => {
        if (disposed) {
            return;
        }
        disposed = true;
        request.abort();
        cancelAnimationFrame(frame);
        window.removeEventListener("pagehide", dispose);
        release(element);
        // The Storybook decorator and initVFX() dispose the pane.
        vfx.destroy();
    };
    window.addEventListener("pagehide", dispose, { once: true });
    const showPane = () => {
        disposeAllPanes();
        attachSaberPane("Saber", effect, {
            preset,
            onPresetChange: (value) => {
                preset = value;
            },
            source: reveal
                ? undefined
                : {
                      keys: SOURCES,
                      value: source,
                      onChange: (value) => {
                          void switchSource(value as Source);
                      },
                  },
        });
    };
    const switchSource = async (nextSource: Source) => {
        request.abort();
        const pending = new AbortController();
        request = pending;
        // Stop camera capture as soon as the user switches away, even while loading.
        if (source === "webcam" && element instanceof HTMLVideoElement) {
            stopTracks(element);
        }
        status.textContent = `Loading ${nextSource}…`;
        let next: HTMLElement | undefined;
        try {
            next = await createSource(nextSource, pending.signal);
            // A source load may finish before the preceding asynchronous VFX.add.
            await adding.catch(() => {});
            pending.signal.throwIfAborted();
            if (!current()) {
                release(next);
                return;
            }
            const params = structuredClone(effect.params);
            if (element) {
                vfx.remove(element);
            }
            release(element);
            element = next;
            source = nextSource;
            stage.replaceChildren(next);
            const raster =
                nextSource === "photo" ||
                nextSource === "video" ||
                nextSource === "webcam";
            effect = new SaberEffect({
                ...params,
                edge: raster ? "luminance" : "alpha",
                edgeThreshold: raster ? 0.35 : 0.5,
                dynamic: nextSource === "video" || nextSource === "webcam",
            });
            loop?.(effect, vfx.time);
            adding = vfx.add(next, { effect });
            await adding;
            if (!current()) {
                release(next);
                return;
            }
            if (pending.signal.aborted) {
                return;
            }
            stage.dataset.source = source;
            status.textContent = "";
            showPane();
        } catch (error) {
            if (next !== element) {
                release(next);
            }
            if (!current() || pending.signal.aborted) {
                return;
            }
            status.textContent = `Unable to open ${nextSource}: ${error instanceof Error ? error.message : String(error)}`;
            showPane();
        }
    };
    const tick = () => {
        if (!current()) {
            dispose();
            return;
        }
        loop?.(effect, vfx.time);
        frame = requestAnimationFrame(tick);
    };
    tick();
    await switchSource("logo");
}

const easeInOut = (x: number) => x * x * (3 - 2 * x);
function revealLoop(effect: SaberEffect, time: number): void {
    const t = time % 6;
    effect.params.end = easeInOut(Math.min(t / 2, 1));
    effect.params.start = easeInOut(Math.min(Math.max((t - 3.8) / 1.6, 0), 1));
}

// Show the whole outline, then restart the reveal from nothing.
function revealFromFullLoop(effect: SaberEffect, time: number): void {
    const t = time % 5;
    effect.params.start = 0;
    effect.params.end = t < 2 ? 1 : easeInOut(Math.min((t - 2) / 2, 1));
}

export const presets: StoryObj = {
    play: ({ canvasElement }) => mount(canvasElement),
};

export const reveal: StoryObj = {
    play: ({ canvasElement }) => mount(canvasElement, revealLoop),
};

export const revealFromFull: StoryObj = {
    play: ({ canvasElement }) => mount(canvasElement, revealFromFullLoop),
};
