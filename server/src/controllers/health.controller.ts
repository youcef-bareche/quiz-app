import type { Request, Response } from "express";
import { HealthExample } from "../validators/health.validator.js";

export const getHealth = (_req: Request, res: Response) => {
    res.json({ status: "ok" });
}

export const getHello = (_req: Request, res: Response) => {
    res.json({ message: "Hello from Quiz App!" });
}

export const postHello = (req: Request<{}, {}, HealthExample>, res: Response) => {
    const { name, age } = req.body;
    res.json({ message: `Hello ${name}, you are ${age} years old!` });
}