import { afterAll,describe,expect,it } from "vitest";
import { app } from "./app.js";
import { createServer } from "node:http";
describe("MineOps API foundation and tenant access",()=>{
 const server=createServer(app),address="http://127.0.0.1:4180";
 afterAll(()=>server.close());
 it("exposes a versioned health endpoint",async()=>{
  await new Promise<void>(resolve=>server.listen(4180,resolve));
  const response=await fetch(`${address}/api/v1/health`);
  expect(response.status).toBe(200);
  const body=await response.json() as {status:string;service:string};
  expect(body.status).toBe("ok");expect(body.service).toBe("mineops-api");
 });
 it("rejects mine-site access without authentication",async()=>{
  const response=await fetch(`${address}/api/v1/sites`);
  expect(response.status).toBe(401);
  const body=await response.json() as {error:{code:string}};
  expect(body.error.code).toBe("UNAUTHENTICATED");
 });
 it("rejects shift handover register and supervisor lookup without authentication",async()=>{
  const [register,supervisors]=await Promise.all([
   fetch(`${address}/api/v1/shift-handovers`),
   fetch(`${address}/api/v1/shift-handovers/supervisors`)
  ]);
  expect(register.status).toBe(401);expect(supervisors.status).toBe(401);
  const body=await register.json() as {error:{code:string}};
  expect(body.error.code).toBe("UNAUTHENTICATED");
 });
});
