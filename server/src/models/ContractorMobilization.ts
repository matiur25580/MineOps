import {Schema,model} from "mongoose";
const eventSchema=new Schema({status:{type:String,required:true},note:{type:String,required:true},actorId:{type:Schema.Types.ObjectId,ref:"User",required:true},at:{type:Date,required:true,default:Date.now}},{_id:false});
const schema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 mobilizationCode:{type:String,required:true,uppercase:true,trim:true,immutable:true},
 siteId:{type:Schema.Types.ObjectId,ref:"MineSite",required:true,immutable:true},
 workerId:{type:Schema.Types.ObjectId,ref:"Worker",required:true,immutable:true},
 contractorCompany:{type:String,required:true,trim:true,maxlength:160},
 siteRole:{type:String,required:true,trim:true,maxlength:120},
 inductionCompletedAt:{type:Date,required:true},
 inductionExpiresAt:{type:Date,required:true},
 medicalFitnessExpiresAt:{type:Date,required:true},
 inductionEvidenceReference:{type:String,required:true,trim:true,maxlength:500},
 medicalEvidenceReference:{type:String,required:true,trim:true,maxlength:500},
 requiredCompetencyCodes:{type:[String],required:true},
 status:{type:String,enum:["draft","submitted","approved","rejected"],default:"draft"},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 submittedBy:{type:Schema.Types.ObjectId,ref:"User",default:null},
 submittedAt:{type:Date,default:null},
 reviewedBy:{type:Schema.Types.ObjectId,ref:"User",default:null},
 reviewedAt:{type:Date,default:null},
 reviewDecision:{type:String,enum:["approved","rejected"]},
 reviewNote:{type:String,default:""},
 events:{type:[eventSchema],default:[]}
},{timestamps:true});
schema.index({organizationId:1,mobilizationCode:1},{unique:true});
schema.index({organizationId:1,siteId:1,status:1,updatedAt:-1});
schema.index({organizationId:1,workerId:1,siteId:1});
export const ContractorMobilization=model("ContractorMobilization",schema);
