import { Schema, model } from "mongoose";
const schema=new Schema({
  name:{type:String,required:true,trim:true,maxlength:120},
  slug:{type:String,required:true,lowercase:true,trim:true,unique:true},
  active:{type:Boolean,default:true}
},{timestamps:true});
export const Organization=model("Organization",schema);
