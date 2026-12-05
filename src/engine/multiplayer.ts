import type { GameAction, GameState } from "./types";
import { reducer } from "./game";

export const MULTIPLAYER_PROTOCOL_VERSION = 1;

export interface RoomMember {
  playerId: string;
  connectionId: string;
  connected: boolean;
  lastSeenAt: number;
}

export interface RoomSnapshot {
  protocolVersion: number;
  roomId: string;
  revision: number;
  hostPlayerId: string;
  state: GameState;
  members: RoomMember[];
}

export interface PlayerCommand {
  commandId: string;
  playerId: string;
  expectedRevision: number;
  action: GameAction;
}

export type CommandResult =
  | { accepted:true; snapshot:RoomSnapshot }
  | { accepted:false; snapshot:RoomSnapshot; reason:"protocol-mismatch"|"stale-revision"|"not-a-room-member"|"not-your-turn"|"duplicate-command"|"invalid-command" };

export function createRoomSnapshot(roomId:string,hostPlayerId:string,state:GameState,now=Date.now()):RoomSnapshot {
  if(!roomId.trim()||!state.players.some(p=>p.id===hostPlayerId)) throw new Error("Room requires a valid ID and host player.");
  return {protocolVersion:MULTIPLAYER_PROTOCOL_VERSION,roomId,revision:0,hostPlayerId,state,members:state.players.map(p=>({playerId:p.id,connectionId:"",connected:false,lastSeenAt:now}))};
}

/** Pure authoritative command gate. A network host/server owns this snapshot and broadcasts accepted revisions. */
export function applyRoomCommand(snapshot:RoomSnapshot,command:PlayerCommand,seenCommandIds:ReadonlySet<string>):CommandResult {
  const reject=(reason:CommandResult extends infer _ ? "protocol-mismatch"|"stale-revision"|"not-a-room-member"|"not-your-turn"|"duplicate-command"|"invalid-command" : never):CommandResult=>({accepted:false,snapshot,reason});
  if(snapshot.protocolVersion!==MULTIPLAYER_PROTOCOL_VERSION)return reject("protocol-mismatch");
  if(!command.commandId.trim()||seenCommandIds.has(command.commandId))return reject("duplicate-command");
  if(command.expectedRevision!==snapshot.revision)return reject("stale-revision");
  if(!snapshot.members.some(member=>member.playerId===command.playerId))return reject("not-a-room-member");
  const active=snapshot.state.players[snapshot.state.turnIndex];
  if((command.action.type==="NEW_GAME"||command.action.type==="RESET")&&command.playerId!==snapshot.hostPlayerId)return reject("not-your-turn");
  if(command.action.type!=="NEW_GAME"&&command.action.type!=="RESET"&&active?.id!==command.playerId)return reject("not-your-turn");
  try{
    const nextState=reducer(snapshot.state,command.action);
    if(nextState===snapshot.state)return reject("invalid-command");
    return {accepted:true,snapshot:{...snapshot,revision:snapshot.revision+1,state:nextState}};
  }catch{return reject("invalid-command");}
}

export function setMemberConnection(snapshot:RoomSnapshot,playerId:string,connectionId:string,connected:boolean,now=Date.now()):RoomSnapshot {
  if(!snapshot.members.some(member=>member.playerId===playerId))return snapshot;
  return {...snapshot,members:snapshot.members.map(member=>member.playerId===playerId?{...member,connectionId:connected?connectionId:"",connected,lastSeenAt:now}:member)};
}

export function reconnectSnapshot(snapshot:RoomSnapshot,playerId:string,connectionId:string,now=Date.now()):RoomSnapshot {
  return setMemberConnection(snapshot,playerId,connectionId,true,now);
}

export interface RoomTransport {
  send(command:PlayerCommand):void;
  subscribe(listener:(snapshot:RoomSnapshot)=>void):()=>void;
  close():void;
}

/** Transport-neutral client adapter. The server remains authoritative; clients only submit commands and consume snapshots. */
export class RoomClient {
  private unsubscribe: (()=>void)|null=null;
  private snapshot: RoomSnapshot|null=null;
  constructor(private readonly transport:RoomTransport,private readonly onSnapshot:(snapshot:RoomSnapshot)=>void) {}
  connect():void {
    if(this.unsubscribe)return;
    this.unsubscribe=this.transport.subscribe(snapshot=>{
      if(snapshot.protocolVersion!==MULTIPLAYER_PROTOCOL_VERSION)return;
      if(this.snapshot&&snapshot.revision<this.snapshot.revision)return;
      this.snapshot=snapshot;
      this.onSnapshot(snapshot);
    });
  }
  submit(command:PlayerCommand):boolean {
    if(!this.snapshot||command.expectedRevision!==this.snapshot.revision)return false;
    this.transport.send(command);
    return true;
  }
  currentSnapshot():RoomSnapshot|null { return this.snapshot; }
  disconnect():void {
    this.unsubscribe?.();
    this.unsubscribe=null;
    this.transport.close();
  }
}
