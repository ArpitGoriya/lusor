from __future__ import annotations

import asyncio
import os
import sys

from llama_index.core.agent.workflow import FunctionAgent
from llama_index.llms.openai import OpenAI

from lusor_tools import (
    LusorRestClient,
    LusorToolSpec,
    create_lusor_mcp_tool_spec,
    resolve_api_key,
)


async def main() -> None:
    api_key = resolve_api_key()
    model_name = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    mcp_spec = create_lusor_mcp_tool_spec(api_key)
    mcp_tools = await mcp_spec.to_tool_list_async()

    with LusorRestClient(api_key) as client:
        direct_tools = LusorToolSpec(client, default_device=device_id).to_function_tools()
        agent = FunctionAgent(
            tools=[*direct_tools, *mcp_tools],
            llm=OpenAI(model=model_name),
            system_prompt=(
                "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
                "Report concise, verified answers."
            ),
        )
        response = await agent.run(prompt)
        print(response)


if __name__ == "__main__":
    asyncio.run(main())
