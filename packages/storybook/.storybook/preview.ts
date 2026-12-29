import type { Preview } from "@storybook/html-vite";
import { setGlobalBackend } from "../src/utils";

const preview: Preview = {
    globalTypes: {
        backend: {
            description: "Backend for stories that don't pick one",
            toolbar: {
                title: "Backend",
                items: ["default", "webgl", "webgpu"],
                dynamicTitle: true,
            },
        },
    },
    initialGlobals: { backend: "default" },
    parameters: {
        controls: {
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i,
            },
        },
        viewport: {
            viewports: {
                small: {
                    name: "small",
                    styles: {
                        width: "600px",
                        height: "600px",
                    },
                },
            },
        },
    },
};

export default preview;

export const decorators = [
    (story, context) => {
        const backend = context.globals.backend;
        setGlobalBackend(
            backend === "webgl" || backend === "webgpu" ? backend : undefined,
        );
        // biome-ignore lint/suspicious/noExplicitAny: use global VFX
        const w = window as any;
        w.vfx?.destroy();
        w.timer?.dispose();
        // biome-ignore lint/suspicious/noExplicitAny: tweakpane Pane
        for (const p of (w.__vfxPanes ?? []) as any[]) {
            p.dispose?.();
        }
        w.__vfxPanes = [];
        for (const el of document.querySelectorAll(
            ".vfx-tweakpane-container",
        )) {
            el.remove();
        }

        // Reset storybook-root styles (may be modified by wrapper stories)
        const root = document.getElementById("storybook-root");
        if (root) {
            root.style.height = "";
            root.style.display = "";
        }

        return story();
    },
];
