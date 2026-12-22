export interface Game { id:string; name:string; install_path:string; status:string; version:string; image_path:string; added_at:string; platform:string }
export interface ModFile { relative_path:string; source_path:string; destination_path:string; backup_path:string; checksum:string; installed_checksum:string; skipped?:boolean; installed_mtime_ms?:number; planned_destination?:string }
export interface Mod { id:string; name:string; game_id:string; source_archive:string; version:string; enabled:boolean; files:ModFile[]; added_at:string; description:string; image_path:string; install_directory:string; preferences:Record<string,boolean>; author?:string; category?:string; website?:string; notes?:string; status?:ModStatus; size_bytes?:number; issue?:string }
export type ModStatus = 'installed'|'uninstalled'|'missing'|'problem';
export interface FileLayer { mod_id:string; destination:string; backup_path:string; backup_checksum:string; installed_checksum:string }
export interface HistoryEntry { mod_id?:string; id:string; action:string; game_name:string; mod_name:string; result:string; created_at:string; files:Record<string,string>[] }
export interface Settings { language?:import('./i18n').Locale; backup_directory:string; music_muted?:boolean; volume?:number; steamgriddb_api_key?:string; igdb_secret?:string; save_directory?:string; mod_sort?:ModSort }
export interface AppNotification { id:string; kind:'install'|'reinstall'|'uninstall'|'backup'|'error'; message:string; mod_name:string; created_at:string; read:boolean }
export type ModSort = 'name-asc'|'name-desc'|'newest'|'oldest'|'category'|'size-desc'|'size-asc';
export interface Catalog { games:Game[]; mods:Mod[]; history:HistoryEntry[]; settings:Settings; dataDir:string; categories?:string[]; notifications?:AppNotification[]; archivedMods?:Mod[]; ownership?:Record<string,FileLayer[]> }
export interface Plan { source:string; destination:string; collision:boolean; ownerId?:string; ownerName?:string; decision?:'replace'|'skip' }
export interface UpdateState { phase:'idle'|'checking'|'current'|'available'|'downloading'|'ready'|'installing'|'error'|'unavailable'; version?:string; percent?:number; message?:string }
export interface RoseAPI { onUpdate(fn:(v:UpdateState)=>void):()=>void; call<T=unknown>(action:string,data?:unknown):Promise<T>; onCover(fn:(v:{name:string,path:string})=>void):()=>void }
declare global { interface Window { rose:RoseAPI } }