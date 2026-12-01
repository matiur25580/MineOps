import { Schema, model } from "mongoose";
const schema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 standardCode:{type:String,required:true,uppercase:true,trim:true},
 siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
 metricType:{type:String,enum:["dust_pm10","dust_pm2_5","noise","water_ph","water_turbidity","groundwater_level","vibration"],required:true},
 unit:{type:String,required:true,trim:true,maxlength:24},
 minimum:{type:Number},
 maximum:{type:Number},
 effectiveFrom:{type:Date,required:true},
 version:{type:Number,required:true,min:1},
 active:{type:Boolean,default:true,index:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,standardCode:1},{unique:true});
schema.index({organizationId:1,siteId:1,metricType:1,active:1,effectiveFrom:-1});
export const EnvironmentalStandard=model("EnvironmentalStandard",schema);
