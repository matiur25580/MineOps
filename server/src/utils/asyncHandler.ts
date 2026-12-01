import type { Request,Response,NextFunction,RequestHandler } from "express";
type Controller=(request:Request,response:Response,next:NextFunction)=>Promise<unknown>;
export const asyncHandler=(controller:Controller):RequestHandler=>(request,response,next)=>{void controller(request,response,next).catch(next);};
