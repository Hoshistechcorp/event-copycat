/** Browser preview only. The engine must enforce membership, moderation, consent and timing. */
export type Seat={id:string,eventId:string,status:string,tier:string,name:string}
export type Person={listed?:boolean,left?:boolean,circle?:boolean,vote?:number,rating?:number,review?:string,share?:boolean,blocked?:string[],muted?:boolean,removed?:boolean}
export type Note={id:string,at:number,from:string,text:string,likes?:string[],hidden?:boolean}
export type Thread=Note & {ticket:string,read?:boolean}
export type Update={id:string,at:number,body:string,target:string,via:string[],marketing?:boolean,posted?:number,contacts?:string[],ack?:string[]}
export type Report={id:string,about:string,by:string,reason:string,reviewed?:boolean}
export type Room={
 updates:Update[], people:Record<string,Person>, messages:Note[], threads:Thread[], reports:Report[],
 log:string[],locked?:boolean,slow?:boolean,filter?:string,pin?:string, choices?:string[], next?:string
}
export const blank=():Room=>({updates:[],people:{},messages:[],threads:[],reports:[],log:[]})
export const defaults=()=>({event:['Inbox','Email'], marketing:[] as string[],room:'Mentions only'})
export const access=(seats:Seat[],eventId:string)=>seats.filter(t=>t.eventId===eventId&&['valid','used'].includes(t.status))
export const stage=(end:number,now:number)=>now>=end+30*86400000?'Archived':now>=end+7*86400000?'Read only':'Open'
export function recipients(seats:Seat[],selector:string,people:Room['people'],marketing:boolean){
 return seats.filter(t=>{
   switch(selector){
    case 'All guests':return true
    case 'Checked in':return t.status==='used'
    case 'Not checked in':return t.status==='valid'
    case 'Circle members':return marketing&&!!people[t.id]?.circle&&t.status==='used'
    default:return selector==='Tier · '+t.tier
   }
 }).map(t=>t.id)
}
// Scheduled previews become local inbox records when the event is open. Re-evaluate the
// audience at that time. Never manufacture a delivery receipt for a provider.
export function due(room:Room,seats:Seat[],now:number,marketing:boolean){
 let dirty=false
 const updates=room.updates.map(m=>{
   if(m.posted!==undefined||m.at>now)return m
   dirty=true
   return {...m,posted:now,contacts:recipients(seats,m.target,room.people,marketing)}
 })
 return dirty?{...room,updates}:room
}
export function rejected(messages:Note[],sender:string,now:number,text:string,filter:string,slow:boolean){
 const words=filter.toLowerCase().split(',').map(s=>s.trim()).filter(Boolean)
 if(words.some(w=>text.toLowerCase().includes(w)))return 'Please rephrase this message to respect the room rules.'
 if(/https?:\/\/|www\.|\+?\d[\d\s()-]{6,}\d|\S+@\S+\.\S+/i.test(text))return 'Leave out contact details and links.'
 const recent=messages.filter(m=>m.from===sender&&now-m.at<60000)
 if(recent.length>=5)return 'Five posts in a minute. Take a short break.'
 if(slow&&recent.some(m=>now-m.at<30000))return 'Slow mode is on. Wait 30 seconds between posts.'
 return ''
}
