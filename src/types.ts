export interface Game { id:string; name:string; install_path:string; status:string; version:string; image_path:string; added_at:string; platform:string }
export interface ModFile { relative_path:string; source_path:string; destination_path:string; backup_path:string; checksum:string; installed_checksum:string }
export interface Mod { id:string; name:string; game_id:string; source_archive:string; version:string; enabled:boolean; files:ModFile[]; added_at:string; description:string; image_path:string; install_directory:string; preferences:Record<string,boolean> }
export interface HistoryEntry { id:string; action:string; game_name:string; mod_name:string; result:string; created_at:string; files:Record<string,string>[] }
export interface Settings { language?:import('./i18n').Locale; backup_directory:string; music_muted?:boolean; volume?:number; steamgriddb_api_key?:string; igdb_secret?:string; save_directory?:string }
export interface Catalog { games:Game[]; mods:Mod[]; history:HistoryEntry[]; settings:Settings; dataDir:string }
export interface Plan { source:string; destination:string; collision:boolean }
export interface UpdateState { phase:'idle'|'checking'|'current'|'available'|'downloading'|'ready'|'installing'|'error'|'unavailable'; version?:string; percent?:number; message?:string }
export interface RoseAPI { onUpdate(fn:(v:UpdateState)=>void):()=>void; call<T=unknown>(action:string,data?:unknown):Promise<T>; onCover(fn:(v:{name:string,path:string})=>void):()=>void }
declare global { interface Window { rose:RoseAPI } }