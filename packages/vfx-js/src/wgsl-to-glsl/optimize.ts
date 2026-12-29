/**
 * Rewrites of naga's GLSL that drivers compile into faster code.
 * Runs only in `scripts/gen-glsl.mjs`; it never ships.
 */

// naga writes `for (var i = 0; i < 4; i++) { ... }` as:
//
//     bool loop_init = true;
//     while(true) {
//         if (!loop_init) {
//             int _e1 = i;
//             i = (_e1 + 1);
//         }
//         loop_init = false;
//         int _e2 = i;
//         if ((_e2 < 4)) {
//         } else {
//             break;
//         }
//         ...
//     }
//
// ANGLE can't tell that this loop ends, so it adds a volatile store to each
// iteration, and the driver no longer unrolls it or keeps the arrays it
// indexes in registers.
const NAGA_FOR =
    /^( *)bool (loop_init\w*) = true;\n\1while\(true\) \{\n\1 {4}if \(!\2\) \{\n\1 {8}(int|uint) (_e\d+) = (\w+);\n\1 {8}\5 = \(\4 ([+-]) (\d+)u?\);\n\1 {4}\}\n\1 {4}\2 = false;\n\1 {4}(?:int|uint) (_e\d+) = \5;\n\1 {4}if \(\(\8 (<|<=|>|>=) (-?\d+u?|[A-Z][A-Z0-9_]*)\)\) \{\n\1 {4}\} else \{\n\1 {8}break;\n\1 {4}\}\n/gm;

const FUNCTION = /^\w+ (\w+)\([^)\n]*\) \{\n[\s\S]*?^\}\n/gm;

/**
 * Turn naga's loops with a constant count and no function calls back into
 * `for (int i = a; i < N; i++)`, which drivers unroll.
 * Loops that call functions stay as naga wrote them: unrolled, they make large
 * shaders slower.
 */
export function forLoops(glsl: string): string {
    const functions = new Set([...glsl.matchAll(FUNCTION)].map((m) => m[1]));
    return glsl.replace(FUNCTION, (fn) => {
        let out = fn;
        // Each rewrite moves text, so match again after it.
        for (let done = false; !done; ) {
            done = true;
            for (const m of [...out.matchAll(NAGA_FOR)].reverse()) {
                const next = forLoop(out, m, functions);
                if (next) {
                    out = next;
                    done = false;
                    break;
                }
            }
        }
        return out;
    });
}

function forLoop(
    fn: string,
    m: RegExpMatchArray,
    functions: Set<string>,
): string | null {
    const [head, ind, , type, , name, op, by, temp, compare, bound] = m;
    const at = m.index ?? 0;
    const bodyStart = at + head.length;
    const end = fn.indexOf(`\n${ind}}\n`, bodyStart - 1) + ind.length + 3;
    const body = fn.slice(bodyStart, end);
    if (new RegExp(`\\b${temp}\\b`).test(body)) {
        return null;
    }
    for (const [, callee] of body.matchAll(/\b(\w+)\s*\(/g)) {
        if (functions.has(callee)) {
            return null;
        }
    }
    // naga declares the variable at the top of the function and, for a loop
    // that runs more than once, stores its first value right before it.
    const decl = new RegExp(`^ *${type} ${name} = ([^;\\n]+);\\n`, "m").exec(
        fn,
    );
    if (!decl || decl.index >= at) {
        return null;
    }
    const store = new RegExp(`\\n(${ind}${name} = ([^;\\n]+);\\n)$`).exec(
        fn.slice(0, at),
    );
    const start = store ? at - store[1].length : at;
    // Anything else that touches the variable keeps naga's form.
    const rest =
        fn.slice(0, decl.index) +
        fn.slice(decl.index + decl[0].length, start) +
        fn.slice(end);
    if (new RegExp(`(?<!\\.)\\b${name}\\b`).test(rest)) {
        return null;
    }
    const init = store ? store[2] : decl[1];
    const step =
        by === "1"
            ? `${name}${op}${op}`
            : `${name} ${op}= ${by}${type === "uint" ? "u" : ""}`;
    return (
        fn.slice(0, decl.index) +
        fn.slice(decl.index + decl[0].length, start) +
        `${ind}for (${type} ${name} = ${init}; ${name} ${compare} ${bound}; ${step}) {\n` +
        fn.slice(bodyStart)
    );
}

/**
 * Drop functions that `main` doesn't call.
 * naga writes every function of the module into each stage.
 */
export function pruneFunctions(glsl: string): string {
    const fns = new Map<string, string>();
    for (const m of glsl.matchAll(FUNCTION)) {
        fns.set(m[1], m[0]);
    }
    const main = fns.get("main");
    if (!main) {
        return glsl;
    }
    const live = new Set(["main"]);
    const visit = (text: string) => {
        for (const [, name] of text.matchAll(/\b(\w+)\s*\(/g)) {
            const callee = fns.get(name);
            if (callee !== undefined && !live.has(name)) {
                live.add(name);
                visit(callee);
            }
        }
    };
    visit(main);
    return glsl.replace(
        new RegExp(`${FUNCTION.source}\\n?`, "gm"),
        (fn, name) => (live.has(name) ? fn : ""),
    );
}
