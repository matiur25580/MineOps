import { Router } from "express";
import { Types } from "mongoose";
import { MineSite } from "../models/MineSite.js";
import { Equipment } from "../models/Equipment.js";
import { Worker } from "../models/Worker.js";
import { HazardReport } from "../models/HazardReport.js";
import { SafetyInspection } from "../models/SafetyInspection.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
export const dashboardRouter=Router();dashboardRouter.use(authenticate);
dashboardRouter.get("/summary",asyncHandler(async(request,response)=>{
 const organizationId=request.auth!.organizationId,tenantId=new Types.ObjectId(organizationId),now=new Date();
 const [sites,equipment,outOfService,activeWorkers,openHazards,criticalHazards,overdueHazards,scheduledInspections,hazardsBySeverity,equipmentByStatus]=await Promise.all([
  MineSite.countDocuments({organizationId}),Equipment.countDocuments({organizationId}),Equipment.countDocuments({organizationId,status:"out_of_service"}),
  Worker.countDocuments({organizationId,status:"active"}),HazardReport.countDocuments({organizationId,status:{$in:["open","triaged","mitigating"]}}),
  HazardReport.countDocuments({organizationId,severity:"critical",status:{$nin:["resolved","closed"]}}),
  HazardReport.countDocuments({organizationId,dueAt:{$lt:now},status:{$nin:["resolved","closed"]}}),
  SafetyInspection.countDocuments({organizationId,status:"scheduled"}),
  HazardReport.aggregate([{$match:{organizationId:tenantId,status:{$nin:["resolved","closed"]}}},{$group:{_id:"$severity",count:{$sum:1}}}]),
  Equipment.aggregate([{$match:{organizationId:tenantId}},{$group:{_id:"$status",count:{$sum:1}}}])
 ]);
 response.json({metrics:{sites,equipment,outOfService,activeWorkers,openHazards,criticalHazards,overdueHazards,scheduledInspections},hazardsBySeverity,equipmentByStatus});
}));
