import * as z from "zod";

const healthExampleValidator = z.object({
  name: z.string().min(2),
  age: z.number().int().positive().min(18)
});

export type HealthExample = z.infer<typeof healthExampleValidator>;

export default healthExampleValidator;