import { startOffice } from "./server.ts";

const host = process.env.HOST, key = process.env.OFFICE_KEY;
if (host && host !== "127.0.0.1" && !key) throw new Error("Set OFFICE_KEY before you open the office to the network.");
const { port } = await startOffice({ folder: process.env.OFFICE_DATA ?? "data", port: Number(process.env.PORT ?? 3010), host, key });
console.log(`The office is open at http://localhost:${port}/`);
