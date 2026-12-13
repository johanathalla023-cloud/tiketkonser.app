import { existsSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";

const envPath = [resolve(process.cwd(), ".env"), resolve(process.cwd(), "..", ".env")].find(existsSync);
dotenv.config(envPath ? { path: envPath } : undefined);
