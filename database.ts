import { z} from 'zod'
import {v4 as uuidv4} from 'uuid'


export class Table<Schema extends z.ZodTypeAny>{
    public tableName:string
    public schema:Schema

    constructor(tableName:string,schema:Schema){
        this.tableName=tableName,
        this.schema=schema
    }

    private records = new Map<string,z.infer<Schema>>()

    public insert(payload:unknown){
        const parsedData= this.schema.parse(payload)

        const id = uuidv4()

        this.records.set(id,parsedData)

        return id
    }

    public select<K extends keyof z.infer<Schema>>(id:string,fields:K[]):Pick<z.infer<Schema>,K> | undefined{
        const records = this.records.get(id)

        if(!records){
            return undefined
        }

        const results = {} as Pick<z.infer<Schema>,K>
        for(const field of fields){
            results[field]=records[field]
        }
        return results
    }


    public where(query:Partial<z.infer<Schema>>){
        const results:Array<z.infer<Schema>> = []

        for (const record of this.records.values()){
             let isMatch =true;
             for(const key in query){
            if(Object.prototype.hasOwnProperty.call(query,key)){
                const safeKey = key as keyof z.infer<Schema>
                if(record[safeKey]!=query[safeKey]){
                    isMatch=false
                    break
                }
            }
            }
            if(isMatch){
                results.push(record)
            }
        }
        return results
       
    }

    public findMany<K extends keyof z.infer<Schema>>(args:{
        where:Partial<z.infer<Schema>>
        select:K[]

    }):Array<Pick<z.infer<Schema>,K>>{

      const dataRecords = this.where(args.where)

      const results:Array<Pick<z.infer<Schema>,K>> = []

      for(const record of dataRecords){
        const pickedRecord = {} as Pick<z.infer<Schema>,K>
        for(const field of args.select){
            pickedRecord[field]= record[field]
        }
        results.push(pickedRecord)
      }
      return results
    }
    public get(id:string):z.infer<Schema> | undefined{
        return this.records.get(id)
    }
}