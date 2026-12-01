import { Schema, model } from "mongoose";
const schema=new Schema({
  organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
  siteCode:{type:String,required:true,trim:true,uppercase:true},
  name:{type:String,required:true,trim:true,maxlength:160},
  operationType:{type:String,enum:["open_pit","underground","quarry","processing","other"],required:true},
  status:{type:String,enum:["active","standby","restricted","closed"],default:"active"},
  region:{type:String,trim:true,maxlength:120},
  country:{type:String,trim:true,maxlength:100},
  locationDescription:{type:String,trim:true,maxlength:300},
  latitude:{type:Number,min:-90,max:90},
  longitude:{type:Number,min:-180,max:180},
  operatingCapacity:{type:Number,min:0},
  createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
  updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,siteCode:1},{unique:true});
schema.index({organizationId:1,status:1,operationType:1});
export const MineSite=model("MineSite",schema);
