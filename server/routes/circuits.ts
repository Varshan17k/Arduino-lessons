import { Router } from "express";
import { z } from "zod";
import { all, get, run } from "../db";
import { ApiError, asyncHandler, intParam, parseBody } from "../utils";
import { requireAuth } from "../auth";
import { addXpAndStreak, awardAchievement, evaluateAchievements } from "../progress";
import { COMPONENT_DEFS, DEF_BY_TYPE, validateCircuit, type CircuitData } from "../../shared/circuit";

const router = Router();

const circuitSchema = z.object({
  components: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        type: z.string().max(40),
        x: z.number().finite(),
        y: z.number().finite(),
        rotation: z.number().finite().optional().default(0),
        label: z.string().max(60).optional(),
        props: z.record(z.string().max(200)).optional(),
      }),
    )
    .max(80),
  wires: z
    .array(
      z.object({
        id: z.string().max(64),
        from: z.object({ comp: z.string().max(64), pin: z.string().max(32) }),
        to: z.object({ comp: z.string().max(64), pin: z.string().max(32) }),
        color: z.string().max(20),
      }),
    )
    .max(250),
});

/** Checks the circuit structurally, then runs the shared electrical validation. */
function inspectCircuit(input: CircuitData) {
  const ids = new Set<string>();
  for (const c of input.components) {
    if (!DEF_BY_TYPE[c.type]) throw new ApiError(400, `Unknown component type: ${c.type}`);
    if (ids.has(c.id)) throw new ApiError(400, "Duplicate component id");
    ids.add(c.id);
  }
  const valid = new Set(input.components.flatMap((c) => DEF_BY_TYPE[c.type].pins.map((p) => `${c.id}:${p.id}`)));
  for (const w of input.wires) {
    if (!valid.has(`${w.from.comp}:${w.from.pin}`) || !valid.has(`${w.to.comp}:${w.to.pin}`)) throw new ApiError(400, "A wire refers to a pin that does not exist");
    if (w.from.comp === w.to.comp && w.from.pin === w.to.pin) throw new ApiError(400, "A wire cannot connect a pin to itself");
  }
  const issues = validateCircuit(input);
  return { issues, errors: issues.filter((i) => i.level === "error").length, warnings: issues.filter((i) => i.level === "warning").length };
}

/** POST /api/circuits/validate  — public: validate a circuit without saving it */
router.post(
  "/circuits/validate",
  asyncHandler(async (req, res) => {
    const input = parseBody(circuitSchema, req.body?.circuit_data ?? req.body) as CircuitData;
    const { issues, errors, warnings } = inspectCircuit(input);
    res.json({ valid: errors === 0, errors, warnings, issues });
  }),
);

// GET /api/circuits/mine
router.get(
  "/circuits/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = all<any>("SELECT id, title, circuit_data, created_at, updated_at FROM circuits WHERE user_id = ? ORDER BY updated_at DESC", req.user!.id);
    res.json({
      items: rows.map((r) => {
        const d = JSON.parse(r.circuit_data || "{}");
        return { id: r.id, title: r.title, componentCount: d.components?.length ?? 0, wireCount: d.wires?.length ?? 0, createdAt: r.created_at, updatedAt: r.updated_at };
      }),
    });
  }),
);

// POST /api/circuits
router.post(
  "/circuits",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = parseBody(z.object({ title: z.string().trim().min(1, "Title is required").max(80), circuit_data: circuitSchema }), req.body);
    const input = body.circuit_data as CircuitData;
    const { issues, errors } = inspectCircuit(input);
    const id = run("INSERT INTO circuits (user_id, title, circuit_data) VALUES (?,?,?)", req.user!.id, body.title, JSON.stringify(input)).lastInsertRowid;
    const newAchievements: any[] = [];
    const a1 = awardAchievement(req.user!.id, "circuit-first");
    if (a1) newAchievements.push(a1);
    // "Certified Wiring": a valid circuit with an LED and a resistor and no errors.
    const hasLedResistor = input.components.some((c) => c.type === "led") && input.components.some((c) => c.type === "resistor");
    if (errors === 0 && hasLedResistor) {
      const a2 = awardAchievement(req.user!.id, "circuit-valid");
      if (a2) newAchievements.push(a2);
    }
    addXpAndStreak(req.user!.id, 5, 30);
    newAchievements.push(...evaluateAchievements(req.user!.id));
    res.status(201).json({ ok: true, id, issues, valid: errors === 0, newAchievements });
  }),
);

// GET /api/circuits/:id
router.get(
  "/circuits/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const c = get<any>("SELECT * FROM circuits WHERE id = ?", id);
    if (!c) throw new ApiError(404, "Circuit not found");
    if (c.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to view this circuit");
    res.json({ id: c.id, title: c.title, circuit_data: JSON.parse(c.circuit_data || "{}"), createdAt: c.created_at, updatedAt: c.updated_at });
  }),
);

// PUT /api/circuits/:id
router.put(
  "/circuits/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const c = get<any>("SELECT * FROM circuits WHERE id = ?", id);
    if (!c) throw new ApiError(404, "Circuit not found");
    if (c.user_id !== req.user!.id) throw new ApiError(403, "You do not have permission to edit this circuit");
    const body = parseBody(z.object({ title: z.string().trim().min(1).max(80).optional(), circuit_data: circuitSchema }), req.body);
    const input = body.circuit_data as CircuitData;
    const { issues, errors } = inspectCircuit(input);
    run("UPDATE circuits SET title = ?, circuit_data = ?, updated_at = unixepoch() WHERE id = ?", body.title ?? c.title, JSON.stringify(input), id);
    const newAchievements = evaluateAchievements(req.user!.id);
    res.json({ ok: true, id, issues, valid: errors === 0, newAchievements });
  }),
);

// DELETE /api/circuits/:id
router.delete(
  "/circuits/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const c = get<any>("SELECT * FROM circuits WHERE id = ?", id);
    if (!c) throw new ApiError(404, "Circuit not found");
    if (c.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to delete this circuit");
    run("DELETE FROM circuits WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// ---------------- Code projects ----------------
const codeProjectSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(80),
  board_type: z.string().max(40).default("arduino:avr:uno"),
  source_code: z.string().max(60000).default(""),
});

router.get(
  "/code-projects/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = all<any>("SELECT id, title, board_type, source_code, created_at, updated_at FROM code_projects WHERE user_id = ? ORDER BY updated_at DESC", req.user!.id);
    res.json({ items: rows.map((r) => ({ id: r.id, title: r.title, boardType: r.board_type, sourceCode: r.source_code, createdAt: r.created_at, updatedAt: r.updated_at })) });
  }),
);

router.post(
  "/code-projects",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = parseBody(codeProjectSchema, req.body);
    const count = get<{ n: number }>("SELECT COUNT(*) AS n FROM code_projects WHERE user_id = ?", req.user!.id)!.n;
    if (count >= 100) throw new ApiError(400, "You have reached the limit of 100 saved code projects. Delete one first.");
    const id = run("INSERT INTO code_projects (user_id, title, board_type, source_code) VALUES (?,?,?,?)", req.user!.id, body.title, body.board_type, body.source_code).lastInsertRowid;
    const newAchievements = evaluateAchievements(req.user!.id);
    res.status(201).json({ ok: true, id, newAchievements });
  }),
);

router.get(
  "/code-projects/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const p = get<any>("SELECT * FROM code_projects WHERE id = ?", id);
    if (!p) throw new ApiError(404, "Code project not found");
    if (p.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to view this code project");
    res.json({ id: p.id, title: p.title, boardType: p.board_type, sourceCode: p.source_code, createdAt: p.created_at, updatedAt: p.updated_at });
  }),
);

router.put(
  "/code-projects/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const p = get<any>("SELECT * FROM code_projects WHERE id = ?", id);
    if (!p) throw new ApiError(404, "Code project not found");
    if (p.user_id !== req.user!.id) throw new ApiError(403, "You do not have permission to edit this code project");
    const body = parseBody(codeProjectSchema.partial(), req.body);
    run("UPDATE code_projects SET title = ?, board_type = ?, source_code = ?, updated_at = unixepoch() WHERE id = ?", body.title ?? p.title, body.board_type ?? p.board_type, body.source_code ?? p.source_code, id);
    res.json({ ok: true, id });
  }),
);

router.delete(
  "/code-projects/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = intParam(req.params.id);
    const p = get<any>("SELECT * FROM code_projects WHERE id = ?", id);
    if (!p) throw new ApiError(404, "Code project not found");
    if (p.user_id !== req.user!.id && req.user!.role !== "admin") throw new ApiError(403, "You do not have permission to delete this code project");
    run("DELETE FROM code_projects WHERE id = ?", id);
    res.json({ ok: true });
  }),
);

// GET /api/circuit-components — the lab component library with simulation support labels
router.get(
  "/circuit-components",
  asyncHandler(async (_req, res) => {
    res.json({
      components: COMPONENT_DEFS.map((d) => ({
        type: d.type,
        name: d.name,
        category: d.category,
        description: d.description,
        width: d.width,
        height: d.height,
        pins: d.pins.map((p) => ({ id: p.id, label: p.label, kind: p.kind, desc: p.desc, required: !!p.required })),
        props: d.props ?? [],
        simulate: d.simulate,
        voltageNote: d.voltageNote,
      })),
      simulationSupport: {
        supported: "LED, resistor, push button, Arduino UNO / ESP32 digital pins (HIGH/LOW/PWM), 5V / 3.3V / GND, breadboard rails, buzzer (on/off)",
        validationOnly: "Capacitor, diode, potentiometer, LDR, DHT11, HC-SR04, PIR, servo, LCD, OLED, relay — wiring and electrical rules are checked, but their behaviour is not simulated.",
      },
    });
  }),
);

export default router;
