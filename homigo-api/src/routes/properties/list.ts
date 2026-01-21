import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const router = Router();

const listSchema = z.object({
  q: z.string().optional(),
  categoryId: z.string().optional(),
  city: z.string().optional(),
  sort: z.enum(["name", "price", "city"]).optional().default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(12),
  minPrice: z.coerce
    .number()
    .optional()
    .transform((val) => (val === 0 ? undefined : val)),
  maxPrice: z.coerce
    .number()
    .optional()
    .transform((val) => (val === 0 ? undefined : val)),
  facilityIds: z.string().optional(),
  facilityNames: z.string().optional(),
});

router.get("/", async (req, res, next) => {
  try {
    const p = listSchema.parse(req.query);

    const where: any = {};
    if (p.q) where.name = { contains: p.q, mode: "insensitive" };
    if (p.categoryId) where.categoryId = p.categoryId;
    if (p.city) where.city = { contains: p.city, mode: "insensitive" };

    let facilityIds = p.facilityIds?.split(",").filter(Boolean) || [];
    if (!facilityIds.length && p.facilityNames) {
      const names = p.facilityNames.split(",").filter(Boolean);
      if (names.length) {
        const fac = await prisma.facility.findMany({
          where: { name: { in: names } },
          select: { id: true },
        });
        facilityIds = fac.map((f) => f.id);
      }
    }
    if (facilityIds.length) {
      where.facilities = { some: { id: { in: facilityIds } } };
    }

    // Optimization: If sorting by price or filtering by price, we must fetch all to calc price in JS.
    // Otherwise, we can use DB pagination for speed.
    const isPriceFilter =
      p.minPrice !== undefined ||
      p.maxPrice !== undefined ||
      p.sort === "price";

    const select = {
      id: true,
      name: true,
      slug: true,
      city: true,
      address: true,
      createdAt: true,
      category: { select: { id: true, name: true } },
      facilities: { select: { id: true, name: true } },
      images: { take: 5, orderBy: { createdAt: "asc" }, select: { url: true } },
      rooms: {
        select: { basePrice: true },
      },
    } as const;

    let paged: any[] = [];
    let total = 0;

    if (isPriceFilter) {
      // 🐢 Slow path: Fetch all, filter in JS
      const allProperties = await prisma.property.findMany({
        where,
        select,
        orderBy:
          p.sort === "name"
            ? { name: p.order }
            : p.sort === "city"
            ? { city: p.order }
            : { createdAt: "desc" },
      });

      let propertiesWithPrice = allProperties.map((prop) => {
        const prices = prop.rooms.map((r) => Number(r.basePrice));
        const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
        return { ...prop, minPrice };
      });

      if (p.minPrice !== undefined) {
        propertiesWithPrice = propertiesWithPrice.filter(
          (item) => item.minPrice >= p.minPrice!
        );
      }

      if (p.maxPrice !== undefined) {
        propertiesWithPrice = propertiesWithPrice.filter(
          (item) => item.minPrice <= p.maxPrice!
        );
      }

      if (p.sort === "price") {
        propertiesWithPrice.sort((a, b) =>
          p.order === "asc" ? a.minPrice - b.minPrice : b.minPrice - a.minPrice
        );
      }

      total = propertiesWithPrice.length;
      const start = (p.page - 1) * p.pageSize;
      const end = start + p.pageSize;
      paged = propertiesWithPrice.slice(start, end);
    } else {
      // 🚀 Fast path: DB Pagination
      const [data, count] = await Promise.all([
        prisma.property.findMany({
          where,
          select,
          orderBy:
            p.sort === "name"
              ? { name: p.order }
              : p.sort === "city"
              ? { city: p.order }
              : { createdAt: "desc" },
          skip: (p.page - 1) * p.pageSize,
          take: p.pageSize,
        }),
        prisma.property.count({ where }),
      ]);

      paged = data.map((prop) => {
        const prices = prop.rooms.map((r) => Number(r.basePrice));
        const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
        return { ...prop, minPrice };
      });
      total = count;
    }

    console.log(
      `✅ [BACKEND] Returning ${paged.length} items (Total: ${total}, Page: ${p.page})`
    );

    return res.json({
      items: paged,
      total,
      page: p.page,
      pageSize: p.pageSize,
    });
  } catch (error) {
    console.error("❌ [BACKEND] Error fetching properties:", error);
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = req.params.id;
    const prop = await prisma.property.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        images: true,
        rooms: {
          include: {
            images: true,
            availabilities: true,
            seasonRates: true,
          },
        },
        seasonRates: true,
        facilities: true,
        category: true,
      },
    });

    if (!prop) {
      return res.status(404).json({ message: "Property not found" });
    }

    return res.json(prop);
  } catch (error) {
    console.error("❌ Error fetching property:", error);
    next(error);
  }
});



export default router;
