// MCP integration is commented out to allow local dev without the private package.
// import { auth, defineMcp } from "@lovable.dev/mcp-js";
// import listDocumentsTool from "./tools/list-documents";
// import searchKnowledgeBaseTool from "./tools/search-knowledge-base";
// import askBtuTool from "./tools/ask-btu";
// import listChatsTool from "./tools/list-chats";

// Export a stub so frontend imports of the MCP module do not fail during dev.
const _mcp_stub: any = {};
export default _mcp_stub;
