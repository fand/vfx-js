import { describe, expect, test } from "vitest";
import { forLoops, pruneFunctions } from "./optimize.js";

// naga 30.0.2 output for `for (var i = 0; i < 4; i++) { acc += f(i); }`.
const LOOP = `float sum() {
    float acc = 0.0;
    int i = 0;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e9 = i;
            i = (_e9 + 1);
        }
        loop_init = false;
        int _e3 = i;
        if ((_e3 < 4)) {
        } else {
            break;
        }
        {
            int _e6 = i;
            float _e7 = acc;
            acc = (_e7 + BODY);
        }
    }
    float _e11 = acc;
    return _e11;
}
`;

const loop = (body: string) => LOOP.replace("BODY", body);

describe("forLoops", () => {
    test("turns a loop with a constant count into a for loop", () => {
        expect(forLoops(loop("float(_e6)"))).toBe(`float sum() {
    float acc = 0.0;
    for (int i = 0; i < 4; i++) {
        {
            int _e6 = i;
            float _e7 = acc;
            acc = (_e7 + float(_e6));
        }
    }
    float _e11 = acc;
    return _e11;
}
`);
    });

    test("keeps loops that call functions of the module", () => {
        const src = `float f(int x) {\n    return float(x);\n}\n\n${loop("f(_e6)")}`;
        expect(forLoops(src)).toBe(src);
    });

    test("keeps loops with a bound that is not constant", () => {
        const src = loop("1.0").replace("(_e3 < 4)", "(_e3 < n)");
        expect(forLoops(src)).toBe(src);
    });

    test("keeps loops whose variable is used after the loop", () => {
        const src = loop("1.0").replace(
            "return _e11;",
            "return _e11 + float(i);",
        );
        expect(forLoops(src)).toBe(src);
    });

    test("takes the first value from the store before a nested loop", () => {
        const src = `void main() {
    int j = 0;
    j = 2;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e5 = j;
            j = (_e5 + 2);
        }
        loop_init = false;
        int _e2 = j;
        if ((_e2 <= MAX_N)) {
        } else {
            break;
        }
        {
        }
    }
    return;
}
`;
        expect(forLoops(src)).toBe(`void main() {
    for (int j = 2; j <= MAX_N; j += 2) {
        {
        }
    }
    return;
}
`);
    });
});

describe("pruneFunctions", () => {
    test("drops functions main doesn't reach", () => {
        const src = `float a() {
    return 1.0;
}

float b() {
    return a();
}

float unused() {
    return 2.0;
}

void main() {
    float x = b();
    return;
}
`;
        expect(pruneFunctions(src)).toBe(`float a() {
    return 1.0;
}

float b() {
    return a();
}

void main() {
    float x = b();
    return;
}
`);
    });
});
