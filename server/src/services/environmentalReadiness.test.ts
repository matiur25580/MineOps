import {describe,it,expect} from "vitest";
import {assessEnvironmentalSample,evaluateEmergencyDrill} from "./environmentalReadiness.js";
describe("environmental compliance assessment",()=>{
 it("classifies values against a matching active standard",()=>{expect(assessEnvironmentalSample({value:42,unit:"ug/m3",standard:{unit:"ug/m3",minimum:0,maximum:50}})).toBe("within_limit");expect(assessEnvironmentalSample({value:51,unit:"ug/m3",standard:{unit:"ug/m3",maximum:50}})).toBe("above_maximum");expect(assessEnvironmentalSample({value:5,unit:"pH",standard:{unit:"pH",minimum:6,maximum:9}})).toBe("below_minimum");});
 it("requires comparable units and marks missing standards unclassified",()=>{expect(()=>assessEnvironmentalSample({value:1,unit:"mg/L",standard:{unit:"ppm",maximum:2}})).toThrow();expect(assessEnvironmentalSample({value:1,unit:"mg/L"})).toBe("unclassified");});
});
describe("emergency drill evaluation",()=>{
 it("passes only when muster is complete and time target met without critical findings",()=>{expect(evaluateEmergencyDrill({expectedPeople:100,actualPeopleAccounted:100,targetMinutes:8,evacuationMinutes:7,criticalFindings:0})).toBe("pass");});
 it("marks near-complete evacuation as partial and unsafe drills as failed",()=>{expect(evaluateEmergencyDrill({expectedPeople:100,actualPeopleAccounted:95,targetMinutes:8,evacuationMinutes:9,criticalFindings:0})).toBe("partial");expect(evaluateEmergencyDrill({expectedPeople:100,actualPeopleAccounted:80,targetMinutes:8,evacuationMinutes:12,criticalFindings:1})).toBe("fail");});
});
