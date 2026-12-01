import { describe,expect,it } from "vitest";
import { canTransitionHazard,hazardResponseTargetHours } from "./hazardLifecycle.js";
describe("hazard lifecycle",()=>{
 it("allows controlled hazard triage and mitigation transitions",()=>{
  expect(canTransitionHazard("open","triaged")).toBe(true);
  expect(canTransitionHazard("triaged","mitigating")).toBe(true);
  expect(canTransitionHazard("closed","open")).toBe(false);
  expect(canTransitionHazard("open","closed")).toBe(false);
 });
 it("sets faster response targets for higher-risk hazards",()=>{
  expect(hazardResponseTargetHours("critical")).toBe(1);
  expect(hazardResponseTargetHours("low")).toBe(72);
 });
});
