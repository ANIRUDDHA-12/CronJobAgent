// tools.ts
import { z } from "zod";

// 1. The Select Tool
export const SelectToolSchema = z.object({
    tool: z.literal("select"),
    id:z.string(),
    fields:z.array(z.string())
});

// 2. The Where Tool
export const WhereToolSchema = z.object({
    tool: z.literal("where"),
    query:z.record(z.string(),z.unknown())
    // YOUR CODE HERE: Add 'query' (A record/object where keys are strings and values are unknown)
});

// 3. The Insert Tool
export const InsertToolSchema = z.object({
    tool: z.literal("insert"),
    payload:z.record(z.string(),z.unknown())
    // YOUR CODE HERE: Add 'payload' (A record/object of string keys to unknown values)
});


// export type AgentAction = 
//    | z.infer< typeof SelectToolSchema>
//     | z.infer<typeof WhereToolSchema>
//     | z.infer<typeof InsertToolSchema>
// // 4. The Agent Action Type
// // YOUR CODE HERE: Export a TypeScript type called `AgentAction` that mathematically 
// // combines the inferred types of all three schemas above.

// tools.ts (Add to the bottom)
export const AgentActionSchema = z.discriminatedUnion("tool", [
    SelectToolSchema,
    WhereToolSchema,
    InsertToolSchema
]);

// Update your type to infer directly from the aggregated schema
export type AgentAction = z.infer<typeof AgentActionSchema>;