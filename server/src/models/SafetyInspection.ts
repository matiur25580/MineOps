import { Schema, model } from "mongoose";
const checklistItem=new Schema({label:{type:String,required:true,trim:true,maxlength:180},result:{type:String,enum:["pass","fail","not_applicable"],required:true},note:{type:String,trim:true,maxlength:500}},{_id:false});
const schema=new Schema({
  organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
  inspectionNumber:{type:String,required:true,uppercase:true,trim:true},
  siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
  equipmentId:{type:Schema.Types.ObjectId,ref:"Equipment"},
  inspectorId:{type:Schema.Types.ObjectId,ref:"User",required:true},
  status:{type:String,enum:["scheduled","in_progress","completed","cancelled"],default:"scheduled"},
  checklist: [checklistItem],
  findings:{type:String,trim:true,maxlength:3000},
  correctiveActions:{type:String,trim:true,maxlength:3000},
  inspectedAt:{type:Date},
  createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,inspectionNumber:1},{unique:true});
schema.index({organizationId:1,siteId:1,status:1,createdAt:-1});
export const SafetyInspection=model("SafetyInspection",schema);
