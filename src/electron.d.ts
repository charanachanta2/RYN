export {};
declare global {
  interface Window {
    ide: {
      openWorkspace(): Promise<{path:string,name:string}|null>;
      listDir(root:string,rel?:string): Promise<{name:string,rel:string,type:"file"|"folder"}[]>;
      readFile(root:string,rel:string): Promise<string>;
      writeFile(root:string,rel:string,content:string): Promise<boolean>;
      create(root:string,rel:string,kind:"file"|"folder"): Promise<boolean>;
      delete(root:string,rel:string): Promise<boolean>;
      rename(root:string,rel:string,name:string): Promise<string>;
      startTerminal(cwd:string): Promise<string>;
      writeTerminal(id:string,data:string): void;
      stopTerminal(id:string): Promise<void>;
      onTerminalData(cb:(id:string,data:string)=>void): void;
      onTerminalExit(cb:(id:string,code:number)=>void): void;
    }
  }
}