import { z } from 'zod';

const optionalText = z.string().trim().min(1).max(80).optional();
const numberFromQuery = (minimum: number, maximum: number) =>
  z.preprocess(
    (value) => (value === undefined ? undefined : Number(value)),
    z.number().finite().min(minimum).max(maximum).optional(),
  );

export const catalogQuerySchema = z
  .object({
    q: optionalText,
    category: optionalText,
    fabric: optionalText,
    color: optionalText,
    supplier: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
    minPrice: numberFromQuery(0, 10_000_000),
    maxPrice: numberFromQuery(0, 10_000_000),
    page: numberFromQuery(1, 100_000).default(1),
    limit: numberFromQuery(1, 48).default(12),
    sort: z
      .enum(['featured', 'newest', 'price-asc', 'price-desc', 'name'])
      .default('featured'),
  })
  .strict()
  .refine(
    ({ minPrice, maxPrice }) =>
      minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice,
    {
      path: ['minPrice'],
      message: 'Minimum price cannot exceed maximum price',
    },
  );

export const featuredQuerySchema = z.object({
  limit: numberFromQuery(1, 12).default(6),
});
