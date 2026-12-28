export type TaskStatus = "Unassigned" | "Assigned" | "In progress" | "Completed" | "Disputed";
export type Task = { id:string; customer:string; hero:string; category:string; route:string; amount:number; status:TaskStatus; payment:"Paid"|"Authorized"|"Refunded"; age:string };
export type Hero = { id:string; name:string; area:string; status:"Available"|"Assigned"|"Working"|"Offline"; rating:number; earnings:number; kyc:"Approved"|"Pending"|"Expired" };
export type BusinessCategory = { id:string; name:string; fields:string[]; basePrice:number; fee:string; status:"Live"|"Draft" };
export type BusinessProfile = { id:string; owner:string; business:string; category:string; area:string; rating:number; status:"Live"|"Review"|"Rejected"; lastSeen:string };
