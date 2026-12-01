import { Schema, model } from "mongoose";
const schema=new Schema({
  organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
  hazardNumber:{type:String,required:true,uppercase:true,trim:true},
  siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
  equipmentId:{type:Schema.Types.ObjectId,ref:"Equipment"},
  category:{type:String,enum:["ground_control","mobile_equipment","fall","electrical","ventilation","explosive","chemical","environmental","other"],required:true},
  severity:{type:String,enum:["low","medium","high","critical"],required:true},
  status:{type:String,enum:["open","triaged","mitigating","resolved","closed"],default:"open"},
  title:{type:String,required:true,trim:true,maxlength:180},
  description:{type:String,required:true,trim:true,maxlength:4000},
  immediateAction:{type:String,trim:true,maxlength:1500},
  assignedTo:{type:Schema.Types.ObjectId,ref:"User"},
  reportedBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
  dueAt:{type:Date},
  resolvedAt:{type:Date}
},{timestamps:true});
schema.index({organizationId:1,hazardNumber:1},{unique:true});
schema.index({organizationId:1,status:1,severity:1,createdAt:-1});
export const HazardReport=model("HazardReport",schema);
