import type { Request } from "express";
export type UserRole="owner"|"admin"|"supervisor"|"safety_officer"|"operator"|"viewer";
export interface AuthContext{userId:string;organizationId:string;role:UserRole}
declare global{namespace Express{interface Request{auth?:AuthContext}}}
