// agent.ts
import { BaseMessage } from "@langchain/core/messages";
import { StateGraph,START,END } from "@langchain/langgraph";
import {any, z} from 'zod'
import { ChatGroq } from "@langchain/groq";
import { SelectToolSchema,WhereToolSchema,InsertToolSchema } from "./tools";
import { AgentAction } from "./tools";
import { Table } from "./database";
import {HumanMessage,SystemMessage } from "@langchain/core/messages";
import { AgentActionSchema } from "./tools";

export interface AgentState {
    messages: BaseMessage[];
    nextAction?: AgentAction;
    toolOutput?: unknown;
}

const model = new ChatGroq({
    apiKey:process.env.GROQ_API_KEY,
    model:'llama-3.1-8b-instant',
    temperature:0
})

// const userSchema = {parse:(data:any)=>data}
// Fix: Replace the plain object with a real Zod schema
const userSchema = z.object({
    id: z.string(),
    name: z.string(),
    role: z.string()
});
const newTable = new Table("users",userSchema)

async function callModel(state:AgentState){
    const systemPrompt = new SystemMessage(
        `You are an Autonomous DB Administrator. 
        - To find records by traits (like role), use the 'where' tool.
        - To fetch specific columns of a KNOWN record, use the 'select' tool. The 'id' must be a specific record ID, not a table name.
        
        Tools available:
        1. { "tool": "select", "id": "RECORD_ID", "fields": ["name"] }
        2. { "tool": "where", "query": { "role": "admin" } }
        3. { "tool": "insert", "payload": { ... } }
        
        You MUST respond ONLY with a raw JSON object.`
    )

    const response = await model.invoke([systemPrompt,...state.messages])

    try{
        const rawJson= JSON.parse(response.content as string)
        const validation = AgentActionSchema.safeParse(rawJson);

        if(!validation.success){
            const errorMessage= new HumanMessage(`Schema Validation Failed: ${validation.error.message}. Fix your JSON and try again.`)
            return{
                messages:[response,errorMessage],
                nextAction:undefined
            }
        }

        return{
            messages:[response],
            nextAction:validation.data
        }
    }catch(e){
        return{
            messages:[response],
            nextAction:undefined
        }
    }
}

async function executeTool(state:AgentState){
    const action = state.nextAction
    if(!action) return {}

    let result:any

    switch(action.tool){
        case "select":
            result = newTable.select(action.id,action.fields as any)
            break;

        case "where":
            result = newTable.where(action.query)
            break;
        case "insert":
            const recordId = (action.payload as any).id || "gen-id"
            result= newTable.insert({...action.payload,recordId}as any)
        default:
            result=`Error in tool Initiation`
    }
    const trackingMessage = new HumanMessage(`Tool Execution Result: ${JSON.stringify(result)}`)

    return{
        messages:[trackingMessage],
        toolOutput:result,
        nextAction:undefined
    }
}

function shouldContinue(state: AgentState) {
    // If the brain filled out a 'nextAction', route the graph to the tool executor node
    if (state.nextAction) {
        return "execute";
    }
    // Otherwise, break out of the loop and hand the final answer back to the developer
    return "end";
}

const workflow = new StateGraph<AgentState>({
    channels: {
        messages: { value: (x, y) => x.concat(y), default: () => [] },
        nextAction: { value: (x, y) => y ?? x, default: () => undefined },
        toolOutput: { value: (x, y) => y ?? x, default: () => undefined }
    }
})
    .addNode("agent",callModel)
    .addNode("execute",executeTool)
    .addEdge(START,"agent")

    .addConditionalEdges("agent",shouldContinue,{
        execute:"execute",
        end:END
    })
    .addEdge("execute","agent")

    export const app = workflow.compile()

    // --- IGNITION SCRIPT ---
async function runSystem() {
    console.log("1. Seeding Database...");
    newTable.insert({ id: "usr_001", name: "Aniruddha", role: "admin" });

    console.log("2. Invoking AI Agent...\n");
    const initialState = {
        messages: [new HumanMessage("Find the user with the role 'admin' and tell me their name.")],
    };

    // stream() lets us watch the agent loop through its reasoning and tool execution
    const stream = await app.stream(initialState);

    for await (const step of stream) {
        if (step.agent) {
            console.log("🧠 BRAIN NODE:");
            console.log(`Planned Action: ${JSON.stringify(step.agent.nextAction, null, 2)}\n`);
        } else if (step.execute) {
            console.log("⚙️ DATABASE EXECUTOR NODE:");
            console.log(`Tool Output: ${JSON.stringify(step.execute.toolOutput, null, 2)}\n`);
        }
    }
    
    console.log("✅ SYSTEM IDLE.");
}

// Run the script
runSystem();

