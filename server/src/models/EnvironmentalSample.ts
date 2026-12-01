import { Schema, model } from "mongoose";
const schema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 sampleNumber:{type:String,required:true,uppercase:true,trim:true},
 siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true},
 standardId:{type:Schema.Types.ObjectId,ref:"EnvironmentalStandard"},
 metricType:{type:String,enum:["dust_pm10","dust_pm2_5","noise","water_ph","water_turbidity","groundwater_level","vibration"],required:true},
 value:{type:Number,required:true},
 unit:{type:String,required:true,trim:true,maxlength:24},
 sampledAt:{type:Date,required:true},
 samplingPoint:{type:String,trim:true,maxlength:180},
 coordinates:{latitude:{type:Number,min:-90,max:90},longitude:{type:Number,min:-180,max:180}},
 method:{type:String,trim:true,maxlength:180},
 laboratoryReference:{type:String,trim:true,maxlength:160},
 evidenceReference:{type:String,trim:true,maxlength:500},
 assessment:{type:String,enum:["within_limit","above_maximum","below_minimum","unclassified"],required:true},
 standardVersion:{type:Number},
 recordedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
schema.index({organizationId:1,sampleNumber:1},{unique:true});
schema.index({organizationId:1,siteId:1,metricType:1,sampledAt:-1});
schema.index({organizationId:1,assessment:1,sampledAt:-1});
export const EnvironmentalSample=model("EnvironmentalSample",schema);
