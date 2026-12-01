import { Schema, model } from "mongoose";
const schema=new Schema({
  organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
  siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
  employeeNumber:{type:String,required:true,trim:true,uppercase:true},
  name:{type:String,required:true,trim:true,maxlength:140},
  jobTitle:{type:String,required:true,trim:true,maxlength:120},
  team:{type:String,trim:true,maxlength:100},
  shift:{type:String,enum:["day","night","rotating"],default:"day"},
  certifications:[{type:String,trim:true,maxlength:100}],
  status:{type:String,enum:["active","on_leave","suspended","inactive"],default:"active"},
  createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
  updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,employeeNumber:1},{unique:true});
schema.index({organizationId:1,siteId:1,status:1});
export const Worker=model("Worker",schema);
