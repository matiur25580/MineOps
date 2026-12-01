import { Schema, model } from "mongoose";
const schema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 planCode:{type:String,required:true,uppercase:true,trim:true},
 version:{type:Number,required:true,min:1},
 siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 scenarioTypes:{type:[String],enum:["fire","explosion","ground_failure","flood","toxic_release","vehicle_incident","medical","power_loss","other"],default:[]},
 assemblyPoints:[{name:{type:String,required:true,maxlength:120},location:{type:String,required:true,maxlength:240},capacity:{type:Number,min:1}}],
 responseRoles:[{role:{type:String,required:true,maxlength:100},responsibility:{type:String,required:true,maxlength:500}}],
 evacuationSteps:{type:[String],default:[]},
 emergencyContactReferences:[{label:{type:String,required:true,maxlength:120},reference:{type:String,required:true,maxlength:300}}],
 reviewDueAt:{type:Date,required:true},
 status:{type:String,enum:["draft","active","under_review","retired"],default:"draft"},
 publishedAt:Date,
 publishedBy:{type:Schema.Types.ObjectId,ref:"User"},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,planCode:1,version:1},{unique:true});
schema.index({organizationId:1,siteId:1,status:1});
export const EmergencyPlan=model("EmergencyPlan",schema);
