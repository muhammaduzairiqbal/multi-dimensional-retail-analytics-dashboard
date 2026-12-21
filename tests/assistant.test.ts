import { describe, it, expect } from "vitest";
import { parseAssistantCommand } from "../shared/assistant.js";
describe("assistant parser",()=>{
  it("answers core questions",()=>{
    expect(parseAssistantCommand("Which branch is best?")).toEqual({type:"top",what:"branch"});
    expect(parseAssistantCommand("Top product by profit")).toEqual({type:"top",what:"product"});
    expect(parseAssistantCommand("What are the busiest hours?")).toEqual({type:"busy"});
    expect(parseAssistantCommand("How much profit did we make?")).toEqual({type:"profit"});
    expect(parseAssistantCommand("Show slow movers")).toEqual({type:"slow"});
    expect(parseAssistantCommand("Customer segments")).toEqual({type:"segments"});});
  it("filters, drill, compare, save, export",()=>{
    expect(parseAssistantCommand("Show Beverages only")).toEqual({type:"filter-category",category:"Beverages"});
    expect(parseAssistantCommand("Filter Lahore")).toEqual({type:"filter-branch",branch:"Lahore Gulberg"});
    expect(parseAssistantCommand("Show March 2026")).toEqual({type:"filter-month",month:"2026-03"});
    expect(parseAssistantCommand("Show July")).toEqual({type:"filter-month",month:"2025-07"});
    expect(parseAssistantCommand("Drill into Karachi")).toEqual({type:"drill",branch:"Karachi Clifton"});
    expect(parseAssistantCommand("Compare June and July")).toEqual({type:"compare",a:"2026-06",b:"2025-07"});
    expect(parseAssistantCommand("Compare February 2026 and March 2026")).toEqual({type:"compare",a:"2026-02",b:"2026-03"});
    expect(parseAssistantCommand("Save view as March check")).toEqual({type:"save-view",name:"march check"});
    expect(parseAssistantCommand("Export Excel")).toEqual({type:"export",format:"xlsx"});
    expect(parseAssistantCommand("Clear filters")).toEqual({type:"clear-filters"});
    expect(parseAssistantCommand("Open time patterns")).toEqual({type:"navigate",screen:"time"});});
  it("confirmation, help, off-topic refusal",()=>{
    expect(parseAssistantCommand("yes")).toEqual({type:"confirm-yes"});
    expect(parseAssistantCommand("no")).toEqual({type:"confirm-no"});
    expect(parseAssistantCommand("help")).toEqual({type:"help"});
    expect(parseAssistantCommand("Tell me a joke")).toEqual({type:"off-topic"});
    expect(parseAssistantCommand("What is the weather?")).toEqual({type:"off-topic"});
    expect(parseAssistantCommand("asdf qwer")).toEqual({type:"off-topic"});});
});
