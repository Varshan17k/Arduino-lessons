import { Router } from "express";
import { all, get, parseJson } from "../db";
import { ApiError, asyncHandler, paginate } from "../utils";

const router = Router();

function summarize(c: any) {
  const d = parseJson<any>(c.data, {});
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    category: c.category,
    partNumber: c.part_number,
    description: c.description,
    datasheetUrl: c.datasheet_url,
    kind: d.kind ?? "component",
    interface: d.interface ?? "",
    voltage: d.voltage ?? "",
    tags: d.tags ?? [c.name, c.part_number, c.category],
  };
}

// GET /api/components?search=&category=&page=&limit=
router.get(
  "/components",
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = paginate(req.query, 24, 100);
    const search = String(req.query.search ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const where: string[] = ["published = 1"];
    const params: any[] = [];
    if (search) {
      where.push("(name LIKE ? OR part_number LIKE ? OR category LIKE ? OR description LIKE ? OR data LIKE ?)");
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }
    if (category) {
      where.push("category = ?");
      params.push(category);
    }
    const total = get<{ n: number }>(`SELECT COUNT(*) AS n FROM components WHERE ${where.join(" AND ")}`, ...params)!.n;
    const rows = all<any>(`SELECT * FROM components WHERE ${where.join(" AND ")} ORDER BY name LIMIT ? OFFSET ?`, ...params, limit, offset);
    const categories = all<{ category: string }>("SELECT DISTINCT category FROM components WHERE published = 1 ORDER BY category").map((r) => r.category);
    res.json({ items: rows.map(summarize), page, limit, total, pages: Math.ceil(total / limit), categories });
  }),
);

// GET /api/components/categories
router.get(
  "/components/categories",
  asyncHandler(async (_req, res) => {
    const rows = all<{ category: string; n: number }>("SELECT category, COUNT(*) AS n FROM components WHERE published = 1 GROUP BY category ORDER BY category");
    res.json({ categories: rows.map((r) => ({ name: r.category, count: r.n })) });
  }),
);

// GET /api/components/:id  (id or slug)
router.get(
  "/components/:id",
  asyncHandler(async (req, res) => {
    const n = Number(req.params.id);
    const c = Number.isInteger(n) && n > 0 ? get<any>("SELECT * FROM components WHERE id = ?", n) : get<any>("SELECT * FROM components WHERE slug = ?", req.params.id);
    if (!c || !c.published) throw new ApiError(404, "Component not found");
    const data = parseJson<any>(c.data, {});
    // Quiz answers are stored with the component record for authoring only — never send them to the client.
    delete data.quiz;
    res.json({ component: { ...summarize(c), data } });
  }),
);

export default router;
