import { Schema, model } from "mongoose";
const schema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 drillNumber:{type:String,required:true,uppercase:true,trim:true},
 planId:{type:Schema.Types.ObjectId,ref:"EmergencyPlan",required:true},
 siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
 scenario:{type:String,required:true,trim:true,maxlength:300},
 scheduledAt:{type:Date,required:true},
 expectedPeople:{type:Number,required:true,min:1,max:100000},
 evacuationTargetMinutes:{type:Number,required:true,min:1,max:1440},
 status:{type:String,enum:["planned","in_progress","completed","cancelled"],default:"planned"},
 startedAt:Date,
 completedAt:Date,
 actualPeopleAccounted:{type:Number,min:0,max:100000},
 evacuationMinutes:{type:Number,min:0,max:1440},
 criticalFindings:{type:Number,min:0,max:1000,default:0},
 findings:{type:String,trim:true,maxlength:3000,default:""},
 result:{type:String,enum:["pass","partial","fail"]},
 evaluatedBy:{type:Schema.Types.ObjectId,ref:"User"},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,drillNumber:1},{unique:true});
schema.index({organizationId:1,siteId:1,status:1,scheduledAt:1});
export const EmergencyDrill=model("EmergencyDrill",schema);
