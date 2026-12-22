from __future__ import annotations

import asyncio
import os
import sys
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

from lusor_tools import (
    LusorRestClient,
    build_langchain_tools,
    build_mcp_server_config,
    resolve_api_key,
)

SYSTEM_PROMPT = (
    "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
    "Report concise, verified answers."
)


def build_react_graph(model: Any, tools: list[Any]) -> Any:
    model_with_tools = model.bind_tools(tools)

    def call_model(state: MessagesState) -> dict[str, Any]:
        messages = [SystemMessage(content=SYSTEM_PROMPT), *state["messages"]]
        return {"messages": [model_with_tools.invoke(messages)]}

    builder = StateGraph(MessagesState)
    builder.add_node("agent", call_model)
    builder.add_node("tools", ToolNode(tools))
    builder.add_edge(START, "agent")
    builder.add_conditional_edges("agent", tools_condition, {"tools": "tools", END: END})
    builder.add_edge("tools", "agent")
    return builder.compile()


async def main() -> None:
    api_key = resolve_api_key()
    model_name = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    mcp_client = MultiServerMCPClient(build_mcp_server_config(api_key))
    mcp_tools = await mcp_client.get_tools()

    with LusorRestClient(api_key) as client:
        all_tools = [*build_langchain_tools(client, default_device=device_id), *mcp_tools]
        graph = build_react_graph(ChatOpenAI(model=model_name), all_tools)
        result = await graph.ainvoke({"messages": [HumanMessage(content=prompt)]})
        print(result["messages"][-1].content)


if __name__ == "__main__":
    asyncio.run(main())
