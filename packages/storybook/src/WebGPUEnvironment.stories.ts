import type { Meta, StoryObj } from "@storybook/html-vite";
import "./preset.css";

// Shows what WebGPU the browser gives, so a snapshot tells
// whether the capture machines can run the WebGPU stories.
export default {
    title: "WebGPU/Environment",
    parameters: { layout: "fullscreen" },
} satisfies Meta;

type Report = Record<string, unknown>;

const TRIANGLE = `
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
    let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
    return vec4f(p, 0.0, 1.0);
}
@fragment fn fragment() -> @location(0) vec4f {
    return vec4f(0.0, 0.6, 0.3, 1.0);
}`;

async function probe(canvas: HTMLCanvasElement): Promise<Report> {
    const report: Report = {
        secureContext: isSecureContext,
        navigatorGpu: !!navigator.gpu,
    };
    if (!navigator.gpu) {
        return report;
    }
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
        report.adapter = null;
        return report;
    }
    report.adapter = {
        vendor: adapter.info.vendor,
        architecture: adapter.info.architecture,
        fallback: adapter.info.isFallbackAdapter,
    };
    const device = await adapter.requestDevice();
    const context = canvas.getContext("webgpu") as GPUCanvasContext | null;
    if (!context) {
        report.canvasContext = null;
        return report;
    }
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format });
    const module = device.createShaderModule({ code: TRIANGLE });
    const pipeline = await device.createRenderPipelineAsync({
        layout: "auto",
        vertex: { module },
        fragment: { module, targets: [{ format }] },
    });
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
        colorAttachments: [
            {
                view: context.getCurrentTexture().createView(),
                loadOp: "clear",
                storeOp: "store",
            },
        ],
    });
    pass.setPipeline(pipeline);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    report.drew = true;
    return report;
}

export const Probe: StoryObj = {
    render: () => {
        const root = document.createElement("div");
        root.style.cssText =
            "padding: 16px; color: #fff; font: 14px/1.5 monospace;";
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 60;
        canvas.style.cssText = "border: 1px solid #888; background: #400;";
        const text = document.createElement("pre");
        text.textContent = "probing…";
        root.append(canvas, text);
        probe(canvas)
            .catch((error: unknown): Report => ({ error: String(error) }))
            .then((report) => {
                text.textContent = JSON.stringify(report, null, 2);
            });
        return root;
    },
};
