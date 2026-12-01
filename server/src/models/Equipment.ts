import { Schema, model } from "mongoose";
const schema=new Schema({
  organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
  siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
  equipmentCode:{type:String,required:true,trim:true,uppercase:true},
  name:{type:String,required:true,trim:true,maxlength:160},
  category:{type:String,enum:["excavator","haul_truck","drill_rig","loader","crusher","conveyor","ventilation","pumping","other"],required:true},
  status:{type:String,enum:["available","operating","maintenance","out_of_service"],default:"available"},
  criticality:{type:String,enum:["low","medium","high","critical"],default:"medium"},
  manufacturer:{type:String,trim:true,maxlength:120},
  model:{type:String,trim:true,maxlength:120},
  serialNumber:{type:String,trim:true,maxlength:120},
  commissionedAt:{type:Date},
  nextMaintenanceAt:{type:Date},
  operatingHours:{type:Number,min:0,default:0},
  createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
  updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,equipmentCode:1},{unique:true});
schema.index({organizationId:1,siteId:1,status:1});
export const Equipment=model("Equipment",schema);
